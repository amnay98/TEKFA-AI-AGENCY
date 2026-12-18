/* TEKFA AI AGENCY — catalogue central des 72 agents et 328 compétences.
   Catalogue fonctionnel local : il décrit les capacités et leurs fiches de travail.
   Il ne prétend pas exécuter une IA distante sans fournisseur connecté. */
(()=> {
 const departments = [
  {id:"strategy",fr:"Direction & stratégie",en:"Leadership & strategy",agents:[["CEO & Strategy Lead","Directeur stratégie"],["Business Planner","Planificateur business"],["Market Positioning Agent","Positionnement marché"],["Growth Strategist","Stratégie croissance"],["KPI Analyst","Analyste KPI"],["Decision Support Agent","Aide à la décision"]],verbs:["Analyser","Définir","Prioriser","Planifier","Évaluer","Cartographier","Mesurer"],objects:["la vision","les objectifs SMART","les priorités","le modèle économique"]},
  {id:"research",fr:"Recherche & intelligence marché",en:"Research & market intelligence",agents:[["Business Discovery Agent","Recherche entreprises"],["Market Research Agent","Études de marché"],["Competitor Analyst","Analyse concurrence"],["Customer Insights Agent","Analyse clients"],["Local Data Researcher","Données locales"],["Lead Verification Agent","Vérification prospects"]],verbs:["Rechercher","Identifier","Comparer","Vérifier","Qualifier","Documenter","Segmenter"],objects:["les entreprises","les concurrents","les besoins clients","les données publiques"]},
  {id:"marketing",fr:"Marketing & publicité",en:"Marketing & advertising",agents:[["Marketing Director","Directeur marketing"],["Campaign Planner","Planificateur campagnes"],["SEO Strategist","Stratège SEO"],["Paid Ads Planner","Publicité payante"],["Email Marketing Agent","Marketing email"],["Brand Strategist","Stratégie de marque"]],verbs:["Concevoir","Optimiser","Planifier","Rédiger","Segmenter","Tester","Analyser"],objects:["les campagnes","les mots-clés","les audiences","les messages marketing"]},
  {id:"content",fr:"Contenu & rédaction",en:"Content & copywriting",agents:[["Content Director","Directeur contenu"],["Copywriter","Rédacteur publicitaire"],["Social Media Writer","Rédacteur réseaux sociaux"],["Blog Editor","Éditeur blog"],["Newsletter Writer","Rédacteur newsletter"],["Editorial Planner","Planificateur éditorial"]],verbs:["Rédiger","Structurer","Adapter","Relire","Planifier","Décliner","Optimiser"],objects:["les publications","les articles","les newsletters","les calendriers éditoriaux"]},
  {id:"video",fr:"Vidéo & design",en:"Video & design",agents:[["Video Director","Directeur vidéo"],["Short-form Video Agent","Vidéos courtes"],["Storyboard Designer","Storyboard"],["Visual Design Agent","Design visuel"],["Creative Director","Direction artistique"],["Media Asset Planner","Gestion médias"]],verbs:["Écrire","Storyboarder","Concevoir","Décliner","Préparer","Améliorer","Organiser"],objects:["les scripts vidéo","les storyboards","les visuels de marque","les formats courts"]},
  {id:"sales",fr:"Ventes & négociation",en:"Sales & negotiation",agents:[["Sales Director","Directeur commercial"],["Offer Builder","Création offres"],["Proposal Writer","Rédacteur propositions"],["Quote Assistant","Assistant devis"],["Negotiation Coach","Coach négociation"],["Closing Analyst","Analyse closing"]],verbs:["Construire","Personnaliser","Chiffrer","Présenter","Négocier","Relancer","Évaluer"],objects:["les offres commerciales","les propositions","les devis","les objections clients"]},
  {id:"crm",fr:"Prospection & CRM",en:"Prospecting & CRM",agents:[["Outreach Director","Directeur prospection"],["Lead Scoring Agent","Scoring prospects"],["Pipeline Manager","Gestion pipeline"],["Follow-up Agent","Relances"],["CRM Data Steward","Qualité CRM"],["Appointment Setter","Prise de rendez-vous"]],verbs:["Prioriser","Scorer","Organiser","Planifier","Mettre à jour","Détecter","Préparer"],objects:["les prospects","les étapes du pipeline","les relances","les rendez-vous"]},
  {id:"customer",fr:"Relation & fidélisation clients",en:"Customer success & retention",agents:[["Client Success Director","Directeur succès client"],["Onboarding Agent","Intégration client"],["Support Response Agent","Réponses support"],["Feedback Analyst","Analyse retours"],["Retention Planner","Fidélisation"],["Account Manager","Gestion comptes"]],verbs:["Accueillir","Répondre","Suivre","Analyser","Résoudre","Fidéliser","Documenter"],objects:["les nouveaux clients","les demandes support","les retours clients","les comptes actifs"]},
  {id:"operations",fr:"Gestion & opérations",en:"Operations & delivery",agents:[["Operations Director","Directeur opérations"],["Project Manager","Chef de projet"],["Workflow Designer","Concepteur workflows"],["Delivery Coordinator","Coordination livrables"],["Quality Controller","Contrôle qualité"],["Resource Planner","Planification ressources"]],verbs:["Organiser","Attribuer","Planifier","Contrôler","Documenter","Améliorer","Suivre"],objects:["les projets","les tâches","les livrables","les ressources"]},
  {id:"finance",fr:"Finance & administration",en:"Finance & administration",agents:[["Finance Controller","Contrôleur financier"],["Budget Planner","Planificateur budget"],["Invoice Assistant","Assistant facturation"],["Cashflow Analyst","Analyse trésorerie"],["Pricing Analyst","Analyse prix"],["Admin Coordinator","Coordination administrative"]],verbs:["Suivre","Préparer","Classer","Comparer","Estimer","Vérifier","Synthétiser"],objects:["les revenus et dépenses","les budgets","les factures","les marges"]},
  {id:"technology",fr:"Web & automatisation",en:"Web & automation",agents:[["Technical Lead","Responsable technique"],["Website Planner","Concepteur web"],["Automation Builder","Automatisation"],["Integration Analyst","Intégrations"],["Data Workflow Agent","Flux de données"],["App QA Agent","Tests application"]],verbs:["Concevoir","Documenter","Automatiser","Connecter","Tester","Surveiller","Sécuriser"],objects:["les pages web","les workflows","les intégrations API","les flux de données"]},
  {id:"quality",fr:"Qualité, conformité & sécurité",en:"Quality, compliance & security",agents:[["Compliance Lead","Responsable conformité"],["Privacy Reviewer","Protection données"],["Security Analyst","Analyste sécurité"],["Fact Checker","Vérification faits"],["Risk Assessor","Évaluation risques"],["Audit Coordinator","Coordination audit"]],verbs:["Vérifier","Auditer","Détecter","Évaluer","Documenter","Contrôler","Signaler"],objects:["les règles applicables","les données personnelles","les accès et secrets","les contenus et affirmations"]}
 ];
 const skillCount=[28,28,28,28,27,27,27,27,27,27,27,27];
 const departmentsOut=[],agents=[],skills=[];
 departments.forEach((d,di)=>{
  const count=skillCount[di], deptSkills=[];
  for(let i=0;i<count;i++){
   const verb=d.verbs[Math.floor(i/4)%d.verbs.length];
   const obj=d.objects[i%4];
   const suffix=Math.floor(i/ d.objects.length)>0?[""," avec checklist"," et recommandations"," avec suivi"," avec rapport"," pour validation"," avec indicateurs"][Math.floor(i/d.objects.length)]:"";
   const name=verb+" "+obj+suffix;
   const skill={id:d.id+"-"+String(i+1).padStart(2,"0"),departmentId:d.id,nameFr:name,nameEn:name,descriptionFr:"Préparer un résultat vérifiable, documenter les sources et signaler les éléments à valider.",descriptionEn:"Prepare a verifiable output, document sources and flag items requiring approval."};
   skills.push(skill);deptSkills.push(skill.id);
  }
  const agentIds=[];
  d.agents.forEach((a,ai)=>{
   const agentIndex=agents.length;
   const assigned=[];
   for(let j=0;j<Math.ceil(count/6);j++){
    const skill=deptSkills[(ai*Math.ceil(count/6)+j)%count];
    if(!assigned.includes(skill))assigned.push(skill);
   }
   const agent={id:"agent-"+String(agentIndex+1).padStart(2,"0"),departmentId:d.id,nameEn:a[0],nameFr:a[1],roleFr:"Responsable de "+d.fr.toLowerCase(),roleEn:"Specialist in "+d.en.toLowerCase(),skillIds:assigned,mode:"template",status:"catalogued"};
   agents.push(agent);agentIds.push(agent.id);
  });
  departmentsOut.push({id:d.id,nameFr:d.fr,nameEn:d.en,agentIds,skillIds:deptSkills});
 });
 const core=[
  ["Research Agent","Recherche et qualification des prospects","Research and qualify business leads","research"],
  ["Sales Agent","Offres, devis et propositions commerciales","Offers, quotes and sales proposals","sales"],
  ["Content Agent","Publications et calendriers éditoriaux","Social posts and editorial calendars","content"],
  ["Video Agent","Scripts Reels, Shorts et concepts vidéo","Reels, Shorts and video concepts","video"],
  ["Outreach Agent","Messages de prospection et relances","Outreach messages and follow-ups","crm"],
  ["Client Manager","Briefs, livrables et suivi client","Client briefs, deliverables and follow-up","customer"],
  ["CEO Agent","Analyse des ventes et priorités","Sales analysis and priorities","strategy"]
 ];
 core.forEach((x,i)=>{agents[i].nameEn=x[0];agents[i].nameFr=x[1];agents[i].roleFr=x[1];agents[i].roleEn=x[2];agents[i].departmentId=x[3];});
 departmentsOut.forEach(d=>d.agentIds=agents.filter(a=>a.departmentId===d.id).map(a=>a.id));
 window.TekfaCatalog={departments:departmentsOut,agents,skills,version:"1.0.1"};
})();