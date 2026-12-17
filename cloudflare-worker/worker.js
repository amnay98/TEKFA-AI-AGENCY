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
  "https://overpass.private.coffee/api/interpreter"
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
  if (!response.ok) throw new Error("Le service de localisation est temporairement indisponible.");
  const results = await response.json();
  if (!Array.isArray(results) || !results.length) throw new Error("Ville introuvable. Vérifie le nom de la ville et du pays.");
  return { lat: Number(results[0].lat), lon: Number(results[0].lon) };
}

async function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function queryOverpass(lat, lon, sector) {
  const filter = sectorFilter(sector);
  // A smaller search area reduces load on shared public Overpass servers.
  const query = '[out:json][timeout:15];(nwr(around:4000,' + lat + ',' + lon + ')' + filter + ';);out center tags 120;';
  let lastError;
  for (let index = 0; index < OVERPASS_ENDPOINTS.length; index++) {
    const endpoint = OVERPASS_ENDPOINTS[index];
    // Public Overpass instances enforce rate limits; stagger fallback requests.
    if (index > 0) await wait(1200 * index);
    try {
      const response = await fetchWithTimeout(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          "Accept": "application/json",
          "User-Agent": "TEKFA-Research-API/1.1"
        },
        body: "data=" + encodeURIComponent(query)
      }, 20000);
      if (response.status === 429 || response.status === 503 || response.status === 504) {
        const retryAfter = Number(response.headers.get("Retry-After") || 0);
        lastError = new Error("Les serveurs cartographiques limitent temporairement les recherches (" + response.status + "). Réessaie dans une minute.");
        if (retryAfter > 0 && retryAfter <= 3) await wait(retryAfter * 1000);
        continue;
      }
      if (!response.ok) {
        lastError = new Error("Le service de recherche cartographique est temporairement indisponible (" + response.status + ").");
        continue;
      }
      const raw = await response.text();
      let payload;
      try {
        payload = JSON.parse(raw);
      } catch {
        const remark = (raw.match(/<remark[^>]*>([\s\S]*?)<\/remark>/i) || [])[1];
        const detail = remark
          ? remark.replace(/<[^>]*>/g, " ").trim().slice(0, 220)
          : "Un serveur cartographique a renvoyé une réponse XML au lieu de JSON.";
        lastError = new Error(detail || "Réponse cartographique invalide.");
        continue;
      }
      if (!payload || !Array.isArray(payload.elements)) {
        lastError = new Error("Réponse cartographique JSON incomplète.");
        continue;
      }
      return payload.elements;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error("Aucun service cartographique ne répond actuellement.");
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
      const elements = await queryOverpass(point.lat, point.lon, sector);
      const independentRequested = /indépend|independen|independent/i.test(kind);
      const seen = new Set();
      const businesses = elements
        .filter(item => item.tags && item.tags.name)
        .map(toBusiness)
        .filter(item => {
          const key = (item.name + "|" + item.address).toLocaleLowerCase();
          if (seen.has(key)) return false;
          seen.add(key);
          // Brand/operator tags can reveal chain affiliation; missing tags do not prove independence.
          if (independentRequested && (item.brand || item.operator || item.branch)) return false;
          return true;
        })
        .map(item => ({
          ...item,
          qualification: independentRequested
            ? "Candidat sans enseigne/opérateur déclaré dans OSM — indépendance à vérifier"
            : "Fiche OpenStreetMap — entreprise et coordonnées à vérifier",
          contactCompleteness: [item.phone, item.email, item.website].filter(Boolean).length
        }))
        .sort((a, b) => b.contactCompleteness - a.contactCompleteness)
        .slice(0, 60);

      return json({
        success: true,
        city,
        country,
        sector,
        count: businesses.length,
        businesses
      }, 200, headers);
    } catch (error) {
      const message = error && error.message ? error.message : "Erreur temporaire pendant la recherche.";
      return json({ success: false, error: message }, 200, headers);
    }
  }
};
