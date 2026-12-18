# TEKFA AI AGENCY

Responsive French/English AI-agency dashboard for small businesses.

## Agent catalogue
- 72 catalogued agents across 12 departments.
- 328 named skills, assigned to agent profiles.
- The original seven core roles remain first: Research, Sales, Content, Video, Outreach, Client Manager and CEO.
- Each additional catalogue agent has a role, assigned skills and a local task-brief workspace.
- Catalogue task briefs are generated locally; they are not evidence of external AI execution.

## Current working features
- Responsive dashboard for desktop and mobile.
- French / English interface.
- Seven original template workspaces.
- 65 additional catalogue workspaces that show assigned skills and prepare task briefs.
- Research Worker connection for public business discovery (availability and result quality must be tested separately).
- Local lead storage in the current browser
- Lead pipeline statuses: New, Contacted, Interested, Converted and Lost
- Client list derived from leads explicitly marked Converted.
- Service catalogue and demonstration finance view.
- PWA service worker.

## Important limitations
The catalogue is not the same as 72 autonomous AI processes. The current workspaces use local templates and browser-side logic. They are not yet connected to a production AI model, shared database, CRM, email, social networks, invoicing/payment provider or approval workflow. Dashboard demo figures are examples, not real revenue or client counts. Lead records are stored only in the current browser. External messages, publications, quotes and payments must remain subject to human approval.

## Next implementation stages
1. Verify GitHub Pages and Cloudflare deployment and run end-to-end tests.
2. Connect a secure server-side AI provider using secrets stored only as server environment variables.
3. Implement shared persistence, authentication and role-based access.
4. Connect approved business integrations and real task execution.
5. Add audit logs, usage limits, retries and human approval gates.

Never place API keys or secrets in browser code.


## Real AI runtime (deployment required)

A server-side Cloudflare Worker implementation is provided in `cloudflare-ai-worker.js`.
It exposes:
- `GET /health` to report whether the Workers AI binding is present.
- `POST /agent/run` to execute a task using the `@cf/qwen/qwen3.8-27b` model through a Cloudflare Workers AI binding named `AI`.

The browser workspaces for agents other than Research call this runtime and display an explicit error if it is not configured. The browser sends a compact agent name and task text; the runtime accepts both simple strings and structured objects. The response exposes both `output` and `result` for compatibility. Configure the Worker URL in **Settings → Live AI connection**.

### Cloudflare setup

1. Create a separate Worker named `tekfa-ai-runtime`.
2. Deploy the contents of `cloudflare-ai-worker.js` as its Worker script.
3. In Worker **Settings → Bindings**, add a **Workers AI** binding with variable name `AI`.
4. Add a Cloudflare rate-limiting rule for this Worker before making the endpoint public. CORS is not authentication and does not stop direct requests.
5. Open the deployed Worker URL plus `/health`; confirm `aiBinding: true`.
6. In TEKFA AI AGENCY, open **Paramètres → Connexion IA réelle** and save the Worker URL.

The runtime is not considered production-ready until the AI binding, rate limit, deployment and a real browser task have all been verified. No API key is stored in the public website.


## International prospecting update
The Research Agent country field accepts countries beyond the initial France/Belgium/Canada presets. A city or region and industry are required by the current discovery request. Results are only those returned by the configured research Worker; missing emails or phone numbers remain blank and must not be guessed. Review results before importing them into the local lead pipeline.
