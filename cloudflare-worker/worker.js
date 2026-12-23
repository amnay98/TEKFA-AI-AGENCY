/**
 * TEKFA Research API — Cloudflare Worker
 * Routes:
 *   GET  /health
 *   POST /search  { city, country, sector }
 *
 * Uses public OpenStreetMap Nominatim + Overpass data.
 * No lead data is invented; email/phone/website are returned only when
 * present in OpenStreetMap tags.
 */

const DEFAULT_ORIGIN = "https://amnay98.github.io";
const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.nchc.org.tw/api/interpreter",
  "https://lz4.overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter"
];

function corsHeaders(request, env) {
  const requestOrigin = request.headers.get("Origin") || "";
  const configured = env.ALLOWED_ORIGIN || DEFAULT_ORIGIN;
  const allowed = configured.split(",").map(v => v.trim()).filter(Boolean);
  const origin = allowed.includes(requestOrigin) ? requestOrigin : allowed[0] || DEFAULT_ORIGIN;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers }
  });
}

function sectorFilter(sector) {
  const s = String(sector || "").toLowerCase();
  if (/restaurant|restaurants|restauration|food|café|cafe|bar|hotel|hôtel/.test(s)) {
    return '["amenity"~"restaurant|cafe|fast_food|bar|pub|food_court"]';
  }
  if (/beauty|beauté|coiff|salon|barber/.test(s)) {
    return '["shop"~"hairdresser|beauty|cosmetics"]';
  }
  if (/shop|commerce|store|boutique|retail/.test(s)) {
    return '["shop"]';
  }
  if (/dent|médec|medical|clinic|clinique|santé|health/.test(s)) {
    return '["amenity"~"doctors|dentist|clinic|pharmacy"]';
  }
  if (/auto|car|garage|mécanique/.test(s)) {
    return '["shop"~"car_repair|car"]';
  }
  return '["name"]';
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function geocode(city, country) {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", [city, country].filter(Boolean).join(", "));
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "1");
  const response = await fetchWithTimeout(url.toString(), {
    headers: { "Accept": "application/json", "User-Agent": "TEKFA-Research-API/1.0 (business discovery)" }
  }, 10000);
  console.log("[TEKFA] Nominatim geocoding status:", response.status);
  if (!response.ok) throw new Error("Le service de localisation est temporairement indisponible (HTTP " + response.status + ").");
  const results = await response.json();
  if (!Array.isArray(results) || !results.length) throw new Error("Ville introuvable. Vérifie le nom de la ville et du pays.");
  return { lat: Number(results[0].lat), lon: Number(results[0].lon) };
}

async function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function queryOverpass(lat, lon, sector) {
  const filter = sectorFilter(sector);
  // Keep the query deliberately small: broad 4 km requests frequently time out on public mirrors.
  const query = '[out:json][timeout:8];(nwr(around:2500,' + lat + ',' + lon + ')' + filter + ';);out center tags 60;';
  async function tryEndpoint(endpoint, index) {
    if (index) await wait(index * 250);
    let lastError;
    try {
      let response = await fetchWithTimeout(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          "Accept": "application/json",
          "User-Agent": "TEKFA-Research-API/1.4"
        },
        body: "data=" + encodeURIComponent(query)
      }, 14000);
      console.log("[TEKFA] Overpass POST", endpoint, "status:", response.status);
      if (response.ok) {
        const payload = await response.json().catch(() => null);
        if (payload && Array.isArray(payload.elements)) return payload.elements;
        lastError = new Error("Réponse JSON cartographique invalide.");
      } else {
        lastError = new Error("HTTP " + response.status);
      }
    } catch (error) {
      lastError = error;
    }
    try {
      const getUrl = endpoint + "?data=" + encodeURIComponent(query);
      const response = await fetchWithTimeout(getUrl, {
        headers: { "Accept": "application/json", "User-Agent": "TEKFA-Research-API/1.4" }
      }, 9000);
      console.log("[TEKFA] Overpass GET", endpoint, "status:", response.status);
      if (!response.ok) throw new Error("HTTP " + response.status);
      const payload = await response.json().catch(() => null);
      if (!payload || !Array.isArray(payload.elements)) throw new Error("Réponse JSON cartographique invalide.");
      return payload.elements;
    } catch (error) {
      console.log("[TEKFA] Overpass mirror failed", endpoint, String(error && error.message || error));
      throw new Error("Miroir cartographique indisponible (" + String(error && error.message || lastError && lastError.message || "erreur réseau") + ").");
    }
  }
  try {
    // Ask mirrors in parallel: one overloaded provider must not block the whole search.
    return await Promise.any(OVERPASS_ENDPOINTS.map((endpoint, index) => tryEndpoint(endpoint, index)));
  } catch (error) {
    const reasons = error && error.errors ? error.errors : [];
    const detail = reasons.length
      ? reasons.slice(0, 3).map(item => item && item.message).filter(Boolean).join(" | ")
      : "Aucun fournisseur cartographique ne répond.";
    throw new Error("Recherche cartographique momentanément indisponible. " + detail);
  }
}

async function searchSireneNearby(point, sector, kind, city) {
  // The public API's geo endpoint may return establishments without coordinates.
  // Use the official text/department search as a resilient fallback, then retain
  // address-level records instead of silently dropping every result for missing GPS.
  const url = new URL("https://recherche-entreprises.api.gouv.fr/search");
  const normalizedCity = String(city || "").toLocaleLowerCase("fr");
  if (/paris/.test(normalizedCity)) url.searchParams.set("departement", "75");
  else url.searchParams.set("q", [sector, city].filter(Boolean).join(" "));
  url.searchParams.set("section_activite_principale", "I");
  url.searchParams.set("per_page", "50");
  url.searchParams.set("page", "1");
  url.searchParams.set("minimal", "true");
  url.searchParams.set("include", "matching_etablissements,siege");
  const response = await fetchWithTimeout(url.toString(), {
    headers: { "Accept": "application/json", "User-Agent": "TEKFA-Research-API/2.1 (public business discovery)" }
  }, 14000);
  if (!response.ok) throw new Error("Annuaire public SIRENE indisponible (HTTP " + response.status + ").");
  const payload = await response.json();
  const results = Array.isArray(payload.results) ? payload.results : [];
  const restaurantSearch = /restaurant|restauration|food|café|cafe|bar|fast.?food/i.test(sector);
  const independentRequested = /indépend|independen|independent/i.test(kind);
  const seen = new Set();
  const businesses = [];

  for (const company of results) {
    if (!company || company.etat_administratif !== "A" || company.opposition_diffusion_commerciale === true) continue;
    const establishments = Array.isArray(company.matching_etablissements) && company.matching_etablissements.length
      ? company.matching_etablissements
      : (company.siege ? [company.siege] : []);
    const count = Number(company.nombre_etablissements_ouverts || company.nombre_etablissements || 0);
    const large = company.categorie_entreprise === "GE" || company.categorie_entreprise === "ETI" || count > 5;
    if (independentRequested && large) continue;

    for (const establishment of establishments) {
      if (!establishment || establishment.etat_administratif === "F") continue;
      const activity = String(establishment.activite_principale || company.activite_principale || "");
      if (restaurantSearch && !activity.startsWith("56")) continue;
      const postal = String(establishment.code_postal || "");
      const town = String(establishment.libelle_commune || "").toLocaleLowerCase("fr");
      if (/paris/.test(normalizedCity) && postal && !postal.startsWith("75")) continue;
      if (/paris/.test(normalizedCity) && town && !town.includes("paris")) continue;
      const name = establishment.nom_commercial ||
        (Array.isArray(establishment.liste_enseignes) && establishment.liste_enseignes[0]) ||
        company.nom_complet || company.nom_raison_sociale;
      if (!name) continue;
      const key = String(establishment.siret || company.siren || name);
      if (seen.has(key)) continue;
      seen.add(key);
      const address = establishment.adresse || [
        establishment.numero_voie, establishment.type_voie, establishment.libelle_voie,
        establishment.code_postal, establishment.libelle_commune
      ].filter(Boolean).join(" ");
      businesses.push({
        name, email: "", phone: "", website: "", address,
        latitude: Number.isFinite(Number(establishment.latitude)) ? Number(establishment.latitude) : null,
        longitude: Number.isFinite(Number(establishment.longitude)) ? Number(establishment.longitude) : null,
        category: activity, brand: "", operator: "", branch: "",
        source: "Annuaire officiel des entreprises (SIRENE)",
        siren: company.siren || "", siret: establishment.siret || "",
        legalName: company.nom_complet || company.nom_raison_sociale || "",
        companyCategory: company.categorie_entreprise || "",
        establishmentCount: count,
        sireneStatus: "active_official_record",
        qualification: independentRequested
          ? "Entreprise active de petite taille selon les données disponibles — indépendance à confirmer"
          : "Établissement actif déclaré dans les données publiques SIRENE",
        sireneUrl: company.siren ? "https://annuaire-entreprises.data.gouv.fr/entreprise/" + company.siren : "",
        contactCompleteness: 0
      });
    }
  }
  return businesses.slice(0, 60);
}

function toBusiness(element) {
  const tags = element.tags || {};
  const center = element.center || {};
  const lat = element.lat ?? center.lat ?? null;
  const lon = element.lon ?? center.lon ?? null;
  const street = [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" ");
  const address = [street, tags["addr:city"], tags["addr:postcode"]].filter(Boolean).join(", ");
  return {
    name: tags.name || tags.brand || "Établissement sans nom",
    email: tags.email || tags["contact:email"] || "",
    phone: tags.phone || tags["contact:phone"] || "",
    website: tags.website || tags["contact:website"] || "",
    address: address || tags["addr:full"] || "",
    latitude: lat,
    longitude: lon,
    category: tags.amenity || tags.shop || tags.tourism || "",
    brand: tags.brand || "",
    operator: tags.operator || "",
    branch: tags.branch || "",
    source: "OpenStreetMap"
  };
}


function normalizeCompanyName(value) {
  return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

function companyNameScore(a, b) {
  const left = normalizeCompanyName(a);
  const right = normalizeCompanyName(b);
  if (!left || !right) return 0;
  if (left === right) return 1;

  // Avoid permissive substring matches (e.g. a short name inside a chain name).
  const stop = new Set(["le","la","les","de","du","des","d","l","et","the","restaurant","cafe"]);
  const aa = [...new Set(left.split(" ").filter(x => x.length > 2 && !stop.has(x)))];
  const bb = [...new Set(right.split(" ").filter(x => x.length > 2 && !stop.has(x)))];
  if (!aa.length || !bb.length) return 0;
  const overlap = aa.filter(x => bb.includes(x)).length;
  return (2 * overlap) / (aa.length + bb.length);
}

async function verifySirene(item, city, country) {
  try {
    const url = new URL("https://recherche-entreprises.api.gouv.fr/search");
    url.searchParams.set("q", item.name + " " + city);
    url.searchParams.set("per_page", "10");
    url.searchParams.set("include", "siege,matching_etablissements");
    const response = await fetchWithTimeout(url.toString(), {
      headers: {
        "Accept": "application/json",
        "User-Agent": "TEKFA-Research-API/1.3 (business qualification)"
      }
    }, 15000);
    if (!response.ok) {
      return { ...item, sireneStatus: "unavailable", qualification: "À vérifier — SIRENE temporairement indisponible" };
    }

    const payload = await response.json();
    const results = Array.isArray(payload.results) ? payload.results : [];
    const matches = results
      .map(result => ({
        result,
        score: companyNameScore(item.name, result.nom_complet || result.nom_raison_sociale)
      }))
      .filter(entry => entry.score >= 0.80)
      .sort((a, b) => b.score - a.score);

    if (!matches.length) {
      return { ...item, sireneStatus: "not_confirmed", qualification: "Aucune correspondance officielle suffisamment proche — non qualifié" };
    }

    const company = matches[0].result;
    const establishments = Number(company.nombre_etablissements || 0);
    const active = company.etat_administratif === "A";
    const large = company.categorie_entreprise === "GE" ||
      company.categorie_entreprise === "ETI" || establishments > 5;
    const siren = String(company.siren || "");
    const matching = Array.isArray(company.matching_etablissements) ? company.matching_etablissements : [];
    const siret = (matching.find(x => x && x.siret) || {}).siret ||
      (company.siege && company.siege.siret) || "";

    if (!active) {
      return { ...item, siren, sireneStatus: "closed", qualification: "Exclu — entreprise non active selon SIRENE" };
    }
    if (large || !establishments || !siren) {
      return {
        ...item, siren, siret,
        sireneStatus: "not_small_or_incomplete",
        qualification: "Non qualifié — taille ou données SIRENE insuffisantes"
      };
    }

    return {
      ...item,
      siren,
      siret,
      legalName: company.nom_complet || company.nom_raison_sociale || "",
      companyCategory: company.categorie_entreprise || "",
      establishmentCount: establishments,
      sireneStatus: "small_active_match",
      qualification: "Entreprise active et structure de petite taille confirmées dans SIRENE — indépendance à confirmer",
      sireneUrl: "https://annuaire-entreprises.data.gouv.fr/entreprise/" + siren
    };
  } catch (error) {
    return { ...item, sireneStatus: "unavailable", qualification: "À vérifier — SIRENE temporairement indisponible" };
  }
}

async function qualifyWithSirene(items, city, country) {
  const output = items.slice();
  let cursor = 0;
  const workers = Array.from({ length: Math.min(6, output.length) }, async () => {
    while (cursor < output.length) {
      const index = cursor++;
      output[index] = await verifySirene(output[index], city, country);
    }
  });
  await Promise.all(workers);
  return output;
}

export default {
  async fetch(request, env) {
    const headers = corsHeaders(request, env);
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json({ service: "API de recherche TEKFA", status: "en cours d'exécution" }, 200, headers);
    }

    if (url.pathname !== "/search" || request.method !== "POST") {
      return json({ success: false, error: "Route inconnue" }, 404, headers);
    }

    try {
      let body;
      try {
        body = await request.json();
      } catch {
        return json({ success: false, error: "Corps JSON invalide." }, 400, headers);
      }

      const city = String(body.city || "").trim().slice(0, 100);
      const country = String(body.country || "").trim().slice(0, 100);
      const sector = String(body.sector || "").trim().slice(0, 100);
      const kind = String(body.kind || "").trim().slice(0, 100);
      if (!city || !sector) {
        return json({ success: false, error: "La ville et le secteur sont obligatoires." }, 400, headers);
      }

      const point = await geocode(city, country);
      const independentRequested = /indépend|independen|independent/i.test(kind);
      let elements = [];
      let mapFallbackBusinesses = null;
      let mapSourceError = "";
      try {
        elements = await queryOverpass(point.lat, point.lon, sector);
      } catch (mapError) {
        mapSourceError = mapError && mapError.message ? mapError.message : "Service cartographique indisponible.";
       if (/france/i.test(country)) {
  console.log("[TEKFA] Overpass unavailable; switching to official SIRENE nearby search.");
  try {
    mapFallbackBusinesses = await searchSireneNearby(point, sector, kind, city);
  } catch (sireneError) {
    console.log("[TEKFA] SIRENE fallback unavailable:", String(sireneError && sireneError.message || sireneError));
    mapFallbackBusinesses = [];
  }
} else {
  console.log("[TEKFA] No fallback source available:", mapSourceError);
  mapFallbackBusinesses = [];
}
      }
if (
  !mapFallbackBusinesses &&
  !elements.some(item => item.tags && item.tags.name) &&
  /france/i.test(country)
) {
  console.log("[TEKFA] Overpass returned no named businesses; switching to SIRENE.");

  try {
    mapFallbackBusinesses = await searchSireneNearby(point, sector, kind, city);
  } catch (sireneError) {
    console.log("[TEKFA] SIRENE fallback unavailable:", String(sireneError && sireneError.message || sireneError));
    mapFallbackBusinesses = [];
  }
}
      const seen = new Set();
      const candidates = mapFallbackBusinesses
        ? mapFallbackBusinesses.slice(0, 60)
        : elements
            .filter(item => item.tags && item.tags.name)
            .map(toBusiness)
            .filter(item => {
              const key = (item.name + "|" + item.address).toLocaleLowerCase();
              if (seen.has(key)) return false;
              seen.add(key);
              // Explicit OSM brand/operator/branch tags are excluded from an independent-business search.
              if (independentRequested && (item.brand || item.operator || item.branch)) return false;
              return true;
            })
            .map(item => ({
              ...item,
              qualification: independentRequested
                ? "Candidat local — vérification SIRENE en cours"
                : "Fiche OpenStreetMap — entreprise et coordonnées à vérifier",
              contactCompleteness: [item.phone, item.email, item.website].filter(Boolean).length
            }))
            .sort((a, b) => b.contactCompleteness - a.contactCompleteness)
            .slice(0, 60);

      // For an independent-business search in France, return only records with
      // a strong SIRENE name match, active legal status and a small establishment count.
      // A small legal structure is not proof of independent ownership.
      let businesses = candidates;
      let sireneStats = mapFallbackBusinesses ? {
        source: "SIRENE officiel (repli cartographique)",
        mapSourceError,
        qualified: candidates.length,
        note: "Les résultats proviennent des établissements actifs géolocalisés ; l'indépendance reste à confirmer."
      } : null;
      if (!mapFallbackBusinesses && independentRequested && /france/i.test(country)) {
        // SIRENE is a qualification source, not a hard gate for returning real OSM listings.
        // Previously, every OSM candidate without an exact SIRENE name match disappeared,
        // which often produced a misleading zero-result search for restaurants and shops.
        const checked = await qualifyWithSirene(candidates.slice(0, 12), city, country);
        const rejectedStatuses = new Set(["closed", "not_small_or_incomplete"]);
        businesses = [
  ...checked.filter(item => !rejectedStatuses.has(item.sireneStatus)),
  ...candidates.slice(12).map(item => ({
    ...item,
    sireneStatus: "not_checked",
    qualification: "À vérifier — contrôle SIRENE non effectué"
  }))
];
        sireneStats = {
          checked: checked.length,
          qualified: checked.filter(item => item.sireneStatus === "small_active_match").length,
          unverified: businesses.filter(item => item.sireneStatus !== "small_active_match").length,
          notConfirmed: checked.filter(item => item.sireneStatus === "not_confirmed").length,
          unavailable: checked.filter(item => item.sireneStatus === "unavailable").length,
          excluded: checked.filter(item => rejectedStatuses.has(item.sireneStatus)).length,
          remainingNotChecked: Math.max(0, candidates.length - checked.length)
        };
      }

      return json({
        success: true,
        city,
        country,
        sector,
        count: businesses.length,
        sireneStats,
        businesses
      }, 200, headers);
    } catch (error) {
      const message = error && error.message ? error.message : "Erreur temporaire pendant la recherche.";
      console.log("[TEKFA] Search failed:", message);
      return json({ success: false, error: message }, 502, headers);
    }
  }
};
