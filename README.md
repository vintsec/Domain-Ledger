# TLDCheap (Domain Ledger & Expiry Intelligence Workstation)

TLDCheap is a high-performance domain research, registrar pricing comparison, and domain expiration drop-lifecycle monitoring workstation built for developers and domain investors.

---

## Live Demo / Links
*(Local / Preview environment)*

---

## Key Features

- **Instant Domain Availability & RDAP Lookup**: Real-time registration status checks powered by authoritative registry RDAP servers and Google DNS-over-HTTPS (DoH).
- **Registrar Pricing Comparison**: Comparative registration, renewal, and transfer rates across 25+ accredited registrars with transparent pricing models (At-Cost, Low Margin, Promo + Standard, Retail).
- **Historical Cost Trends**: 9-year historical cost projections and renewal cost history (2018–2026) across major TLD extensions.
- **Bulk Domain Scanner**: High-throughput availability and pricing checker supporting up to 100 domains simultaneously with a clean Clear button.
- **AI Domain Finder & Name Studio**: Semantic domain search and AI-powered brand naming powered by Google Gemini and multi-provider Cloudflare AI Gateway fallback chains.
- **Domain Research & WHOIS Inspector**: Deep inspection of raw registry responses, nameservers, EPP status codes, and transfer locks (`clientTransferProhibited`).
- **Domain Triage & Advanced Triage Agents**: Multi-agent scoring, filter, and approval queue modules (marked as MVP / Coming Soon in the UI).
- **Domain Vault & Boardy**: Portfolio asset management and warm-intro brief generator (marked as Coming Soon).
- **Expiry & Drop Radar**:
  - 6-stage drop-lifecycle tracking (`registered`, `grace_period`, `redemption`, `pending_delete`, `final_countdown`, `available`).
  - Per-stage alert matrix with configurable day thresholds (30, 14, 7, 3, 1, 0 days).
  - Secure Webhook Configurator for automated dispatch (compatible with Pabbly Connect / Zapier) with a live Test Payload button.
  - Google Alerts Stage Helper with one-click query copying and RSS/Atom feed URL generation.
- **Ledger Watchlist**: User-scoped watchlist persistence via `localStorage` (`domainledger_watchlist_v1`), structured for future user ID isolation (`athletic-shade-bg33w`).

---

## Core Concepts & Future Ideas / Roadmap

### Implemented Features
- Real-time RDAP & DoH checks, registrar comparison matrix, bulk scanning (100-domain cap), AI semantic search via Cloudflare AI Gateway and direct Gemini fallback, WHOIS modal inspection, Expiry & Drop Radar with stage tracker, webhook dispatcher, and Google Alerts stage helpers.

### Future Ideas / Roadmap (Planned / In-Progress)
- Fully functional multi-agent approval pipelines for Domain Triage.
- Backend database sync (Firebase Firestore) for cross-device watchlist and alert state persistence.
- Automated background cron job execution for automated webhook alerts (currently gated behind `ENABLE_EXPIRY_ALERTS=false`).
- Direct registrar backorder API integrations for automated drop catching.

---

## Tech Stack & Architecture

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React, Motion.
- **Backend / Edge**: Cloudflare Workers (`server/worker.ts`), Express (`server.ts`), Dotenv.
- **AI / API Integrations**: `@google/genai` (Google Gemini SDK), Cloudflare AI Gateway (`master-gateway`) with fallback provider cascade (Groq, NVIDIA NIM, SambaNova, Mistral, Cohere, OpenRouter, Sarvam, Synap402).
- **Storage**: Client-side `localStorage` persistence (`domainledger_watchlist_v1`).

### Folder & File Map
```text
├── server.ts              # Local Express server (API middleware + Vite dev server)
├── server/
│   ├── worker.ts          # Cloudflare Workers entry point & API router
│   ├── domainApi.ts       # Domain availability, WHOIS, RDAP, and LLM router
│   ├── expiryApi.ts       # Expiry lookup, lifecycle normalization & bulk checks
│   ├── expiryAlerts.ts    # Webhook dispatcher & stage alert rules
│   └── livePricing.ts     # Registrar catalog & pricing quotes
├── src/
│   ├── App.tsx            # Main application router and view controller
│   ├── components/        # UI panels, search bars, modals & Expiry Radar
│   └── types.ts           # Shared TypeScript interfaces
├── wrangler.jsonc         # Cloudflare Workers configuration
└── package.json           # Dependencies and build scripts
```

---

## Local Development

### Installation
```bash
npm install
```

### Run Commands
```bash
# Start local development server (Express + Vite)
npm run dev

# Run TypeScript type-checking / linting
npm run lint

# Build for production
npm run build

# Preview production build
npm run preview

# Clean build outputs
npm run clean
```

---

## Deployment & Environment Variables

The application is configured to deploy to Cloudflare Workers using Wrangler, with static assets served via the Workers Assets binding.

### Required Environment Variable Names (Never commit secret values)
- `CF_ACCOUNT_ID` — Cloudflare account identifier
- `CF_GATEWAY_ID` — Cloudflare AI Gateway identifier (e.g., `master-gateway`)
- `CF_API_TOKEN` — Cloudflare API / Gateway bearer token
- `GEMINI_API_KEY` — Google AI Studio API key
- `ENABLE_EXPIRY_ALERTS` — Flag to enable automated expiry cron/webhook dispatch (`true` / `false`)

---

## Security & Hygiene Note

All sensitive credentials, API keys, and tokens are strictly managed via environment variables and Cloudflare Worker Secrets (or Cloudflare Dashboard Variables and secrets). No secret values, API keys, or personal tokens are committed to the codebase or stored in `wrangler.jsonc`.
