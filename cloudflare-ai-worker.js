// TEKFA AI AGENCY — Cloudflare Workers AI runtime
// Deploy as a separate Worker named tekfa-ai-runtime.
// In Cloudflare, add an AI binding named AI before enabling public use.
const ALLOWED_ORIGIN = "https://amnay98.github.io";

function json(data, status=200, origin=ALLOWED_ORIGIN) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "POST, GET, OPTIONS",
      "access-control-allow-headers": "Content-Type",
      "vary": "Origin",
      "cache-control": "no-store"
    }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (origin && origin !== ALLOWED_ORIGIN) return json({success:false,error:"Origin not allowed."},403,"null");
    if (request.method === "OPTIONS") return new Response(null,{status:204,headers:{
      "access-control-allow-origin":ALLOWED_ORIGIN,
      "access-control-allow-methods":"POST, GET, OPTIONS",
      "access-control-allow-headers":"Content-Type",
      "access-control-max-age":"86400",
      "vary":"Origin"
    }});
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      return json({service:"TEKFA AI Runtime",status:"ready",aiBinding:Boolean(env.AI)});
    }
    if (request.method !== "POST" || url.pathname !== "/agent/run") {
      return json({success:false,error:"Route not found."},404);
    }
    if (!env.AI || typeof env.AI.run !== "function") {
      return json({success:false,error:"Cloudflare AI binding 'AI' is not configured."},503);
    }
    let body;
    try {
      const raw = await request.text();
      if (raw.length > 18000) return json({success:false,error:"Task payload too large."},413);
      body = JSON.parse(raw);
    } catch {
      return json({success:false,error:"Invalid JSON request."},400);
    }
    const agentInput = body?.agent || {};
    const taskInput = body?.task || {};
    const agent = typeof agentInput === "string" ? {name:agentInput} : agentInput;
    const task = typeof taskInput === "string" ? {goal:taskInput} : taskInput;
    const language = body?.language === "en" ? "en" : "fr";
    if (typeof agent.name !== "string" || typeof task.goal !== "string" || !task.goal.trim()) {
      return json({success:false,error:"Agent name and task goal are required."},400);
    }
    const skills = Array.isArray(agent.skills) ? agent.skills.slice(0,12).map(x=>String(x).slice(0,120)) : [];
    const system = language === "fr"
      ? "Tu es un agent professionnel de TEKFA AI AGENCY. Réalise la tâche demandée et produis un livrable concret, structuré et directement exploitable. Distingue les faits fournis, les hypothèses et les recommandations. N'invente jamais des recherches, chiffres, sources, contacts, vérifications ou actions externes. Si une donnée manque, signale-la clairement. N'envoie aucun message et n'effectue aucune action externe. Réponds en français."
      : "You are a professional agent at TEKFA AI AGENCY. Complete the requested task and produce a concrete, structured, usable deliverable. Separate provided facts, assumptions and recommendations. Never fabricate research, numbers, sources, contacts, verification or external actions. Clearly flag missing information. Do not send messages or perform external actions. Reply in English.";
    const user = {
      agent: {name:agent.name, role:agent.role || "", department:agent.department || "", skills},
      task: {
        business: String(task.business || "").slice(0,180),
        sector: String(task.sector || "").slice(0,180),
        offer: String(task.offer || "").slice(0,300),
        audience: String(task.audience || "").slice(0,300),
        goal: String(task.goal).slice(0,1200),
        tone: String(task.tone || "").slice(0,100)
      },
      instructions: language === "fr"
        ? "Fournis : 1) résultat/livrable, 2) étapes réalisées dans cette réponse, 3) informations à confirmer, 4) prochaine action recommandée."
        : "Provide: 1) deliverable, 2) steps completed in this response, 3) information needing confirmation, 4) recommended next action."
    };
    try {
      const result = await env.AI.run("@cf/qwen/qwen3.8-27b", {
        messages: [
          {role:"system",content:system},
          {role:"user",content:JSON.stringify(user)}
        ],
        max_tokens:1600,
        temperature:0.35
      });
      const output = result?.response || result?.output_text || "";
      if (!output.trim()) return json({success:false,error:"The AI model returned an empty result."},502);
      return json({success:true,agent:agent.name,output,result:output,model:"@cf/qwen/qwen3.8-27b",generatedAt:new Date().toISOString()});
    } catch (error) {
      return json({success:false,error:"AI execution failed: "+String(error?.message || error).slice(0,240)},502);
    }
  }
};
