(()=>{const names=["Research Agent","Sales Agent","Content Agent","Video Agent","Outreach Agent","Client Manager","CEO Agent"];const labels={fr:["Nom de l'entreprise","Secteur","Offre / service","Clientèle cible","Objectif","Ton","Générer","Résultat","Copier","Modèle gratuit : aucune IA externe n'est connectée. Vérifiez et personnalisez le résultat."],en:["Business name","Industry","Offer / service","Target audience","Goal","Tone","Generate","Result","Copy","Free template: no external AI is connected. Review and customize the result."]};function esc(s){return String(s||"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}function workspace(i,lang){if(i===0)return researchWorkspace(lang);let l=labels[lang]||labels.fr;return '<div class="page-head"><div><div class="eyebrow">TEKFA AI AGENCY / WORKSPACE</div><h1>'+names[i]+'</h1><p>'+l[9]+'</p></div><button class="secondary" data-go="agents">← '+(lang==="fr"?"Retour aux agents":"Back to agents")+'</button></div><div class="panel"><form id="agentForm" data-agent-index="'+i+'"><div class="form-row">'+[[l[0],"business"],[l[1],"sector"],[l[2],"offer"],[l[3],"audience"],[l[4],"goal"],[l[5],"tone"]].map((x,n)=>'<div class="field"><label>'+x[0]+(n===0||n===4?" *":"")+'</label><input name="'+x[1]+'" '+(n===0||n===4?"required":"")+' maxlength="180"></div>').join("")+'</div><button class="primary">'+l[6]+' →</button></form></div><div class="panel" id="agentResult" hidden><div class="panel-head"><h3>'+l[7]+'</h3><button class="secondary" type="button" id="copyAgentResult">'+l[8]+'</button></div><pre class="agent-output" id="agentOutput"></pre></div><p class="hint">'+l[9]+'</p>'}function researchWorkspace(lang){const fr=lang==="fr";return '<div class="page-head"><div><div class="eyebrow">TEKFA AI AGENCY / PROSPECTING</div><h1>Research Agent</h1><p>'+(fr?"Prépare une recherche ciblée de petites entreprises et ouvre les résultats publics.":"Prepare a targeted small-business search and open public results.")+'</p></div><button class="secondary" data-go="agents">← '+(fr?"Retour aux agents":"Back to agents")+'</button></div><div class="panel"><form id="agentForm" data-agent-index="0"><div class="form-row"><div class="field"><label>'+(fr?"Pays":"Country")+'</label><select name="country"><option>France</option><option>Belgique</option><option>Canada</option></select></div><div class="field"><label>'+(fr?"Ville ou région":"City or region")+'</label><input name="city" placeholder="'+(fr?"Ex. Paris, Lyon, Montréal":"e.g. Paris, Lyon, Montreal")+'"></div><div class="field"><label>'+(fr?"Secteur d'activité":"Industry")+'</label><input name="sector" required placeholder="'+(fr?"Ex. restaurants, salons de beauté":"e.g. restaurants, beauty salons")+'"></div><div class="field"><label>'+(fr?"Type d'entreprise recherché":"Business type")+'</label><input name="kind" placeholder="'+(fr?"Ex. indépendants, PME":"e.g. independent shops, SMEs")+'"></div></div><button class="primary">'+(fr?"Préparer ma recherche":"Prepare my search")+' →</button></form></div><div class="panel"><b>'+(fr?"Comment ça marche":"How it works")+'</b><p class="hint">'+(fr?"Le Research Agent prépare des recherches ciblées vers les annuaires et moteurs publics. Ouvre les résultats, vérifie chaque entreprise et ajoute uniquement les coordonnées professionnelles publiées.":"Research Agent prepares targeted searches across public search engines and directories. Open results, verify each business, and add only publicly listed professional contact details.")+'</p></div><div class="panel" id="agentResult" hidden><h3>'+(fr?"Recherche d'entreprises":"Business discovery")+'</h3><div id="researchLinks"></div><div id="researchStatus" class="hint" aria-live="polite"></div><div id="researchBusinesses"></div><p class="hint">'+(fr?"Sources : OpenStreetMap et données publiques. Les coordonnées peuvent être incomplètes ; vérifiez chaque fiche avant tout contact.":"Sources: OpenStreetMap and public data. Contact details may be incomplete; verify each listing before outreach.")+'</p></div>'}
function researchResults(d,lang){const fr=lang==="fr",country=d.country||"France",city=(d.city||"").trim(),sector=(d.sector||"petites entreprises").trim(),kind=(d.kind||"").trim(),place=[city,country].filter(Boolean).join(" ");const q1=[sector,kind,"entreprises",place].filter(Boolean).join(" "),q2=[sector,"site officiel",place].filter(Boolean).join(" "),q3=[sector,"contact email téléphone",place].filter(Boolean).join(" "),q4=[sector,"Google Maps",place].filter(Boolean).join(" ");const items=[[fr?"Trouver des entreprises":"Find businesses","https://www.google.com/search?q="+encodeURIComponent(q1)],[fr?"Sites officiels":"Official websites","https://www.google.com/search?q="+encodeURIComponent(q2)],[fr?"Coordonnées professionnelles publiques":"Public business contact details","https://www.google.com/search?q="+encodeURIComponent(q3)],[fr?"Carte des entreprises":"Business map","https://www.google.com/maps/search/"+encodeURIComponent(q4)],[fr?"Recherche complémentaire Bing":"Additional Bing search","https://www.bing.com/search?q="+encodeURIComponent(q1)]];return '<div class="agent-links">'+items.map(x=>'<p><a class="secondary" href="'+x[1]+'" target="_blank" rel="noopener noreferrer">'+x[0]+' ↗</a></p>').join("")+'</div><p><b>'+(fr?"Cible":"Target")+':</b> '+esc([sector,kind,place].filter(Boolean).join(" · "))+'</p>'}
async function requestJson(url,options={},ms=15000){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),ms);
 try{
  const response=await fetch(url,{...options,signal:controller.signal});
  const body=await response.text();
  if(!response.ok)throw new Error("Service public indisponible (HTTP "+response.status+").");
  try{return JSON.parse(body);}catch(parseError){
   const remark=(body.match(/<remark[^>]*>([\s\S]*?)<\/remark>/i)||[])[1];
   const detail=remark?remark.replace(/<[^>]*>/g," ").trim():"Réponse non JSON reçue ("+body.slice(0,90).replace(/<[^>]*>/g," ").trim()+").";
   throw new Error(detail||"Réponse de données invalide.");
  }
 }finally{clearTimeout(timer);}
}
async function discoverBusinesses(d){
 const city=(d.city||"").trim(),country=(d.country||"France").trim(),sector=(d.sector||"").toLowerCase();
 if(!city)throw new Error("Indiquez une ville ou une région.");
 let geo;
 try{
  geo=await requestJson("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q="+encodeURIComponent(city+", "+country),{headers:{"Accept":"application/json"}},10000);
 }catch(err){if(err.name==="AbortError")throw new Error("La localisation dépasse 10 secondes. Vérifiez la ville puis réessayez.");throw new Error("Le service de localisation est inaccessible depuis ce navigateur. Ouvrez les liens de recherche ou réessayez plus tard.");}
 if(!geo.length)throw new Error("Ville introuvable. Vérifiez le nom de la ville.");
 const lat=Number(geo[0].lat),lon=Number(geo[0].lon);
 if(!Number.isFinite(lat)||!Number.isFinite(lon))throw new Error("Coordonnées de ville invalides.");
 let selector='["amenity"~"restaurant|cafe|fast_food|bar|pub|food_court"]';
 if(/boulanger|bakery/.test(sector))selector='["shop"="bakery"]';
 else if(/coiff|beaut|salon/.test(sector))selector='["shop"~"hairdresser|beauty"]';
 else if(/hotel|hôtel/.test(sector))selector='["tourism"="hotel"]';
 else if(/commerce|shop|magasin/.test(sector))selector='["shop"]';
 else if(/pharm/.test(sector))selector='["amenity"="pharmacy"]';
 else if(/dent|médecin|medecin|santé|sante/.test(sector))selector='["amenity"~"doctors|dentist|clinic"]';
 const query='[out:json][timeout:12];(nwr(around:6000,'+lat+','+lon+')["name"]'+selector+';);out center tags 60;';
 const endpoints=["https://overpass.kumi.systems/api/interpreter","https://overpass-api.de/api/interpreter","https://overpass.private.coffee/api/interpreter"];
 let data=null,lastError="";
 for(const endpoint of endpoints){
  try{
   data=await requestJson(endpoint,{method:"POST",headers:{"Accept":"application/json","Content-Type":"application/x-www-form-urlencoded;charset=UTF-8"},body:"data="+encodeURIComponent(query)},14000);
   if(data&&Array.isArray(data.elements))break;
   data=null;lastError="Réponse de données invalide.";
  }catch(err){lastError=err.name==="AbortError"?"Délai dépassé":(err.message||"Erreur réseau");data=null;}
 }
 if(!data)throw new Error("La recherche publique OpenStreetMap n'a pas répondu ("+lastError+"). Aucun prospect n'a été ajouté. Les liens Google/Bing restent disponibles ; réessayez plus tard.");
 const seen=new Set(),out=[];
 for(const item of data.elements||[]){
  const t=item.tags||{},name=t.name||"";if(!name)continue;
  const address=[t["addr:housenumber"],t["addr:street"],t["addr:postcode"],t["addr:city"]].filter(Boolean).join(" ");
  const key=(name+"|"+address).toLowerCase();if(seen.has(key))continue;seen.add(key);
  out.push({name,company:name,email:t.email||t["contact:email"]||"",phone:t.phone||t["contact:phone"]||"",website:t.website||t["contact:website"]||"",address,city,country,lat:item.lat??item.center?.lat,lon:item.lon??item.center?.lon,source:"OpenStreetMap",date:new Date().toLocaleDateString("fr-FR"),status:"Nouveau"});
 }
 return out.slice(0,60);
}
function generate(i,d,lang){let fr=lang==="fr",b=d.business,s=d.sector|| (fr?"votre secteur":"your industry"),o=d.offer||(fr?"votre service":"your service"),a=d.audience||(fr?"les petites entreprises":"small businesses"),g=d.goal,t=d.tone||"Professionnel";let h=fr?"BROUILLON DE TRAVAIL":"WORKING DRAFT";let texts=fr?[
"FICHE DE RECHERCHE\nEntreprise : "+b+"\nSecteur : "+s+"\nObjectif : "+g+"\n\nCible à étudier : "+a+"\nBesoin potentiel : "+o+"\n\nChecklist :\n1. Confirmer l'activité et la localisation.\n2. Vérifier le site officiel et les coordonnées publiques.\n3. Identifier un besoin concret avec une preuve.\n4. Noter la source et la date.\n5. Qualifier le budget, le calendrier et le décideur.\n\nAucune recherche réelle n'a été effectuée par ce modèle.",
"PROPOSITION COMMERCIALE\nPour : "+b+"\nTon : "+t+"\n\nObjectif : "+g+"\nPrestation proposée : "+o+"\nCible : "+a+"\n\nApproche :\n1. Échange initial et analyse du besoin.\n2. Validation du périmètre, du prix et du calendrier.\n3. Réalisation et présentation des livrables.\n4. Bilan et prochaines étapes.\n\nConditions et prix à compléter. Relire avant envoi.",
"PUBLICATION RÉSEAUX SOCIAUX\nMarque : "+b+"\n\n« Vous êtes dans le secteur "+s+" ? Découvrez comment "+o+" peut vous aider à "+g.toLowerCase()+". Parlons de votre projet ! »\n\nAppel à l'action : Envoyez-nous un message.\n\nIdées de contenu :\n1. Un problème client et un conseil pratique.\n2. Les coulisses de votre service.\n3. Une question fréquente avec une réponse claire.\n\nVérifier les affirmations et ajouter des visuels réels avant publication.",
"SCRIPT VIDÉO 30–40 SECONDES\nEntreprise : "+b+"\nCible : "+a+"\n\nACCROCHE (0–4 s) : « Vous cherchez à "+g.toLowerCase()+" ? »\nSCÈNE 1 (4–12 s) : montrer un problème réel du client.\nSCÈNE 2 (12–25 s) : présenter "+o+" et un avantage vérifiable.\nAPPEL À L'ACTION (25–40 s) : « Contactez "+b+" pour en discuter. »\n\nFormat vertical, sous-titres, images réelles et promesses vérifiables.",
"MESSAGE DE PROSPECTION\nObjet : Une piste pour "+b+"\n\nBonjour,\nJe vous contacte au sujet de votre activité dans le secteur "+s+". Nous proposons "+o+" pour "+a+". Seriez-vous disponible pour un court échange sur votre objectif : "+g+" ?\n\nBien cordialement,\n[Votre nom]\n\nRELANCE (après 4 à 5 jours ouvrés)\nBonjour, je reviens vers vous à propos de mon message. Si le sujet vous intéresse, je serais ravi d'échanger. Sinon, dites-le-moi et je ne vous relancerai pas.\n\nPersonnaliser et valider avant tout envoi.",
"BRIEF CLIENT\nClient : "+b+"\nSecteur : "+s+"\nPrestation : "+o+"\nCible : "+a+"\nObjectif : "+g+"\n\nQUESTIONS :\n- Quel résultat est prioritaire ?\n- Quelles actions ont déjà été tentées ?\n- Quel budget et quelle échéance sont validés ?\n- Qui valide les livrables ?\n\nCHECKLIST :\n[ ] Confirmer le périmètre et le prix par écrit.\n[ ] Valider calendrier et responsabilités.\n[ ] Collecter les éléments nécessaires de façon sécurisée.\n[ ] Envoyer une version pour validation.\n[ ] Noter les retours et obtenir l'accord final.",
"REVUE HEBDOMADAIRE CEO\nEntreprise : "+b+"\nObjectif : "+g+"\nOffre : "+o+"\nCible : "+a+"\n\nPRIORITÉS :\n1. Examiner les prospects et définir une prochaine action.\n2. Suivre prospects qualifiés, devis et ventes.\n3. Comparer revenus et dépenses réels.\n4. Choisir une action mesurable pour la semaine.\n\nÀ compléter : revenus réels, dépenses réelles, ventes conclues, taux de conversion.\n\nAucun accès aux comptes ou données financières réelles. Les chiffres de démonstration ne sont pas des résultats réels."
]:[
"RESEARCH BRIEF\nBusiness: "+b+"\nIndustry: "+s+"\nGoal: "+g+"\n\nAudience to research: "+a+"\nPotential need: "+o+"\n\nChecklist: verify business activity and location, check official website and public contacts, identify a need supported by evidence, record sources and dates, qualify budget/timing/decision-maker.\n\nNo live research was performed by this template.",
"SALES PROPOSAL\nPrepared for: "+b+"\nTone: "+t+"\n\nGoal: "+g+"\nProposed service: "+o+"\nAudience: "+a+"\n\nApproach: discovery call, agree scope/price/timeline, deliver agreed work, review outcomes.\n\nComplete commercial terms and review before sending.",
"SOCIAL POST\nBrand: "+b+"\n\n“Are you in "+s+"? Discover how "+o+" can help you "+g.toLowerCase()+". Let's talk about your project!”\n\nCTA: Message us to discuss your needs.\n\nContent ideas: customer problem and tip; behind the scenes; answer a frequent question. Verify claims and add real visuals before publishing.",
"SHORT VIDEO SCRIPT (30–40 sec)\nBusiness: "+b+"\nAudience: "+a+"\n\nHOOK (0–4s): “Looking to "+g.toLowerCase()+"?”\nSCENE 1 (4–12s): show a real customer challenge.\nSCENE 2 (12–25s): present "+o+" and one verifiable benefit.\nCTA (25–40s): “Contact "+b+" to learn more.”\n\nUse vertical framing, subtitles and real footage.",
"OUTREACH MESSAGE\nSubject: An idea for "+b+"\n\nHello,\nI’m reaching out about your work in "+s+". We offer "+o+" for "+a+". Would you be open to a brief conversation about your goal: "+g+"?\n\nBest regards,\n[Your name]\n\nFOLLOW-UP (after 4–5 business days)\nHello, just following up on my previous note. If relevant, I’d be happy to talk. If not, let me know and I won’t follow up again.\n\nPersonalize and approve before sending.",
"CLIENT BRIEF\nClient: "+b+"\nIndustry: "+s+"\nService: "+o+"\nAudience: "+a+"\nGoal: "+g+"\n\nDISCOVERY: desired outcome, previous attempts, approved budget/deadline, approver.\n\nCHECKLIST: confirm scope and price in writing; agree timeline and responsibilities; collect materials securely; share draft for approval; record feedback; obtain final acceptance.",
"CEO WEEKLY REVIEW\nBusiness: "+b+"\nGoal: "+g+"\nOffer: "+o+"\nAudience: "+a+"\n\nPRIORITIES: review leads and next actions; track qualified leads, proposals and wins; compare actual revenue and costs; choose one measurable weekly action.\n\nComplete actual revenue, costs, closed deals and conversion rate. No access to bank accounts or live business data; demo figures are not real."
];return h+"\n\n"+texts[i]}window.TekfaAgents={workspace,generate,researchResults,discoverBusinesses}})();

// TEKFA Research API: server-side OpenStreetMap proxy.
window.TekfaAgents.discoverBusinesses = async function(d) {
  const response = await fetch("https://tekfa-research-api.amnayphone.workers.dev/search", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Accept": "application/json" },
    body: JSON.stringify({
      city: String(d.city || "").trim(),
      country: String(d.country || "France").trim(),
      sector: String(d.sector || "").trim(),
      kind: String(d.kind || "").trim()
    })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.success) {
    throw new Error(payload.error || "Le serveur de recherche est temporairement indisponible.");
  }
  return (payload.businesses || []).map(item => ({
    name: item.name || "",
    company: item.name || "",
    email: item.email || "",
    phone: item.phone || "",
    website: item.website || "",
    address: item.address || "",
    city: d.city || "",
    country: d.country || "France",
    lat: item.latitude ?? null,
    lon: item.longitude ?? null,
    source: item.source || "OpenStreetMap",
    qualification: item.qualification || "Fiche à vérifier",
    contactCompleteness: item.contactCompleteness || 0,
    date: new Date().toLocaleDateString("fr-FR"),
    status: "Nouveau"
  }));
};
