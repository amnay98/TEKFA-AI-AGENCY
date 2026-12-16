# TEKFA AI AGENCY

Responsive bilingual (French/English) agency dashboard prototype for small businesses.

## Included
- Dashboard and seven usable template-based workspaces: Research, Sales, Content, Video, Outreach, Client Manager and CEO.
- Each workspace accepts business details and produces a draft/checklist in French or English.
- Copy generated drafts, manage leads locally, view services and demo finance.
- Responsive layout for phone and desktop; PWA manifest and service worker.

## Run
Open `index.html` in a browser, or enable GitHub Pages from Settings → Pages and deploy from `main` / `/(root)`.

## Important limitations
The seven workspaces use local templates and simple browser-side logic. They are not connected to an external AI model, live web research, email, social networks, payments, signatures or a shared database. Lead records and preferences are stored only in the current browser. Outputs are drafts and must be checked. Human approval is required before any external action. Never put API keys or secrets in browser code.

## Next stage
A secure server-side backend and an AI provider connection are required for genuine AI-generated responses, shared data and approved integrations. API credentials must be stored as server environment variables, never in this public frontend.
