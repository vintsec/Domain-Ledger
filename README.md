# TLDCheap (Domain-Ledger)

**TLDCheap (Domain-Ledger)** — A high-performance domain search, registrar pricing comparison, historical cost tracker, and domain expiration drop radar workstation.

- **Live Demo**: [https://tldcheap.tech](https://tldcheap.tech)
- **Repository**: [https://github.com/vintsec/Domain-Ledger](https://github.com/vintsec/Domain-Ledger)

---

## Implemented Features

- **Live Domain Availability**: Real-time registration status checks via authoritative registry RDAP and Google DoH DNS resolution.
- **Registrar Pricing Matrix**: Comparative registration, renewal, and transfer fees across 25+ accredited registrars with pricing model badges (*At-Cost*, *Low Margin*, *Promo + Standard*, *Retail*).
- **Historical Cost Trends**: 9-year historical cost projections and renewal cost history (2018–2026).
- **Bulk Domain Scanner**: High-throughput availability and pricing checker supporting up to 100 domains simultaneously with a clean Clear action.
- **AI Domain Finder & Name Studio**: Semantic domain search and AI-powered brand naming powered by Google Gemini and Cloudflare AI Gateway.
- **Domain Research & WHOIS Inspector**: Deep inspection of raw registry records, nameservers, EPP status codes, and transfer locks (`clientTransferProhibited`).
- **Domain Triage & Advanced Triage Agents**: Multi-agent scoring, filtering, and approval queue modules.
- **Domain Vault & Boardy**: Portfolio asset management and warm-intro brief generator.
- **Expiry & Drop Radar**:
  - Single and bulk expiry lookups.
  - 6-stage drop-lifecycle tracker (`registered`, `grace_period`, `redemption`, `pending_delete`, `final_countdown`, `available`).
  - Registrar, expiration date, nameserver, and EPP code metadata grid.
  - Per-Stage Alert Matrix with configurable day thresholds.
  - Webhook Configurator (Pabbly/Zapier compatible) with live Test Payload preview.
  - Google Alerts Stage Helper with one-click query copy and RSS/Atom feed generation.
- **Ledger Watchlist**: User-scoped watchlist persistence via `localStorage` (`domainledger_watchlist_v1`, isolated by user ID).

---

## Tech Stack

- **Frontend**: React (`^19.0.1`), TypeScript (`^7.0.2`), Vite (`^8.3.0`), Tailwind CSS (`^4.3.3` via `@tailwindcss/vite`), `lucide-react`, `motion`.
- **Backend & Edge Runtime**: Express (`^4.21.2`) for local development; Cloudflare Workers (`wrangler` `^4.170.0`) for edge routing and static asset serving (`ASSETS` binding with SPA routing).
- **AI SDK**: `@google/genai` (`^3.6.1`).

---

## Architecture & Folder Structure

TLDCheap uses a dual-runtime setup (`server.ts` for local Express dev; `server/worker.ts` for Cloudflare Workers production edge).

### Key Files & API Routes
- `server/domainApi.ts`: Handles `/api/check-domain`, `/api/whois`, `/api/live-prices`, `/api/ai/*`, and `/api/bulk-check`.
- `server/expiryApi.ts`: Handles `/api/expiry` and `/api/expiry/bulk`.
- `server/expiryAlerts.ts`: Webhook dispatcher and stage-based alert evaluation.
- `server/livePricing.ts`: Registrar pricing catalog and TLD cost quotes.
- `src/App.tsx` & `src/components/`: Root SPA router, modular UI panels, navigation drawer, modals, and Expiry Radar.
- `wrangler.jsonc`: Cloudflare Workers configuration.

---

## AI & Gateway Architecture

- **Models**: Google Gemini (`gemini-3.5-flash-lite`, `gemini-1.5-flash`) and Cloudflare AI Gateway (`master-gateway`) with alias routing (`custom/my-auto` / `openai/gpt-4o`).
- **Fallback Cascade**: 8-provider fallback chain (Groq, NVIDIA NIM, SambaNova, Mistral, Cohere, OpenRouter, Sarvam, Synap402), followed by direct Gemini last resort and deterministic client-side fallbacks.
- **Bindings**: Cloudflare Workers AI binding (`AI`) and `ASSETS` static binding.

---

## Configuration & Security

- **Non-Secret Configuration (`wrangler.jsonc`)**: `CF_GATEWAY_ID` (`master-gateway`), `ai` binding (`AI`), and `assets` binding (`ASSETS`).
- **Required Encrypted Runtime Secrets (Never committed)**: `CF_API_TOKEN`, `GEMINI_API_KEY`, and `CF_ACCOUNT_ID`.
- **Security & Push Protection**: Repository protected with GitHub Secret Protection and Push Protection.

---

## Local Development Scripts

Exact `scripts` from `package.json`:
- `npm run dev` (`tsx server.ts`)
- `npm start` (`node server.ts`)
- `npm run build` (`vite build`)
- `npm run preview` (`vite preview`)
- `npm run lint` (`tsc --noEmit`)
- `npm run clean` (`rm -rf dist server.js`)
