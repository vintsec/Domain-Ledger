# TLDCheap (Domain-Ledger)

A high-performance, stateless web workstation for domain availability checking, live registry RDAP/DoH verification, multi-registrar pricing & renewal TCO comparisons (2018–2026 data), AI semantic search, and AI-powered warm-intro briefs via Boardy.

---

## Architecture Summary

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React icons.
- **Backend / Edge Proxy**: Express (Node.js) / Cloudflare Workers API runner (`server/domainApi.ts`, `server/worker.ts`, `server.ts`).
- **AI Gateway & Routing**: Google Gemini (`gemini-3.5-flash-lite`) -> Cloudflare AI Gateway (`master-gateway`) -> BYOK/fallback chain.
- **Persistence**: Stateless architecture with local `localStorage` persistence for Watchlist and theme preferences. No SQL database or Firestore required.

---

## Local Setup & Fresh Clone

1. **Clone the repository**:
   ```bash
   git clone https://github.com/vintsec/Domain-Ledger.git
   cd Domain-Ledger
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure environment variables**:
   Copy `.env.example` to `.env` and fill in your Cloudflare / Gemini API credentials if testing AI features or live proxies:
   ```bash
   cp .env.example .env
   ```

4. **Run the development server**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

---

## Verification & Build Commands

- **Typecheck / Lint**:
  ```bash
  npm run lint
  # or
  npm run typecheck
  ```
- **Production Build**:
  ```bash
  npm run build
  ```
- **Production Start**:
  ```bash
  npm start
  ```
- **Test Runner**:
  ```bash
  npm test
  ```

---

## Environment Variables (`.env`)

See `.env.example` for required variables:
- `CF_ACCOUNT_ID`: Cloudflare account ID for AI Gateway routing.
- `CF_GATEWAY_ID`: Cloudflare AI Gateway identifier (`master-gateway`).
- `CF_API_TOKEN`: Cloudflare gateway API token.
- `GEMINI_API_KEY`: Google AI Studio Gemini API key.
