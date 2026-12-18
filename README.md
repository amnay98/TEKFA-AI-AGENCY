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
- Local lead storage in the current browser.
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
