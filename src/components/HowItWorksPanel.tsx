import React from 'react';
import {
  Compass,
  Layers,
  Search,
  ArrowRight,
  Sparkles,
  Globe,
  ShieldCheck,
  Zap,
  CheckCircle2,
  Bell,
  Cpu,
  Server,
  Database,
  Smartphone
} from 'lucide-react';

interface HowItWorksPanelProps {
  onNavigateRoute: (path: string) => void;
  onNavigateHome: () => void;
}

export const HowItWorksPanel: React.FC<HowItWorksPanelProps> = ({
  onNavigateRoute,
  onNavigateHome,
}) => {
  return (
    <div className="space-y-16 animate-fade-in pb-16">
      {/* 1. Hero Header */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/85 bg-gradient-to-br from-white via-slate-50/80 to-blue-50/40 p-8 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-900/90 dark:to-blue-950/30 sm:p-12">
        <div className="absolute -right-16 -top-16 h-72 w-72 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -left-16 -bottom-16 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-500/10 px-3.5 py-1 text-xs font-semibold text-blue-600 border border-blue-500/20 dark:text-blue-400">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Product Guide &amp; Architecture</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50 sm:text-4xl lg:text-5xl">
            Find, Verify &amp; Compare Domains Without Registrar Friction.
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            TLDCheap unifies AI semantic brand discovery, 100-domain batch scanning, live registry RDAP/DoH checks, and multi-registrar pricing comparison into a lightning-fast, stateless web workstation with zero signup barriers.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-4">
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-xs font-semibold text-white shadow-md transition-all hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Search className="h-4 w-4" />
              <span>Open Domain Search</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateRoute('/ai-domain-finder')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Globe className="h-4 w-4 text-blue-500" />
              <span>Try AI Domain Finder</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateRoute('/bulk-scanner')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Layers className="h-4 w-4 text-emerald-500" />
              <span>Launch Bulk Scanner</span>
            </button>
          </div>
        </div>
      </div>

      {/* First-of-Its-Kind: Triage + Boardy Buy/Sell Highlight Block */}
      <div className="rounded-3xl border border-cyan-500/30 bg-gradient-to-br from-cyan-950/40 via-slate-900 to-slate-950 p-6 sm:p-8 text-white shadow-xl">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-cyan-500/20 px-3.5 py-1 text-xs font-bold text-cyan-300 border border-cyan-500/30">
            <Sparkles className="h-3.5 w-3.5" />
            <span>First-of-Its-Kind: Triage + Boardy Buy/Sell Network</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            From Raw Domain Research to AI-Powered Warm Intros
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            TLDCheap is the only domain workstation that connects real-time pricing intelligence and multi-agent screening directly to Boardy&apos;s double-opt-in AI superconnector network.
          </p>

          {/* 3-Step Arc Strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-2">
            <div className="rounded-xl border border-slate-700/80 bg-slate-900/90 p-4">
              <span className="font-mono text-xs font-bold text-cyan-400">01. LIVE RESEARCH</span>
              <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                RDAP/DoH checks, 25+ registrars, 100-domain bulk scanner, and 2018–2026 renewal data.
              </p>
            </div>
            <div className="rounded-xl border border-slate-700/80 bg-slate-900/90 p-4">
              <span className="font-mono text-xs font-bold text-rose-400">02. DOMAIN TRIAGE</span>
              <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                Score, filter, debate, and approve candidates before touching a cart <span className="text-[10px] text-slate-400">(MVP / In Progress)</span>.
              </p>
            </div>
            <div className="rounded-xl border border-slate-700/80 bg-slate-900/90 p-4">
              <span className="font-mono text-xs font-bold text-emerald-400">03. BOARDY BUY/SELL</span>
              <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                Package vault domains into a brief &amp; launch pre-filled <strong className="text-white">WhatsApp</strong> or <strong className="text-white">SMS</strong> warm intros <span className="text-[10px] text-slate-400">(Coming Soon)</span>.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Visual Workflow Diagram (Seamless Handoff Loop) */}
      <div className="space-y-6">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            The Seamless Handoff Loop
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            How data flows effortlessly from discovery to live verification, multi-registrar price comparison, and portfolio tracking.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          {/* Step 1 */}
          <div className="relative rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10 font-mono text-xs font-bold text-blue-600 border border-blue-500/20 dark:text-blue-400">
                  01
                </span>
                <Globe className="h-4 w-4 text-blue-500" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-1">
                Discover or Bulk Scan
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Submit project briefs to AI Domain Finder or paste up to 100 names into Bulk Scanner (`All` / `Available` / `Taken` filters + CSV export).
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-semibold text-blue-600 dark:text-blue-400">
              <span>Input Stage</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </div>

          {/* Step 2 */}
          <div className="relative rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 font-mono text-xs font-bold text-emerald-600 border border-emerald-500/20 dark:text-emerald-300">
                  02
                </span>
                <Search className="h-4 w-4 text-emerald-500" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-1">
                Click-to-Search Handoff
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Click any domain row or badge across the app to instantly pass the query into the main search engine.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              <span>Auto-Router</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </div>

          {/* Step 3 */}
          <div className="relative rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 font-mono text-xs font-bold text-amber-600 border border-amber-500/20 dark:text-amber-300">
                  03
                </span>
                <ShieldCheck className="h-4 w-4 text-amber-500" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-1">
                Live RDAP + DoH Check
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Queries authoritive IANA RDAP bootstrap servers and Google DNS-over-HTTPS (DoH) in real-time.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              <span>Verification</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </div>

          {/* Step 4 */}
          <div className="relative rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 font-mono text-xs font-bold text-indigo-600 border border-indigo-500/20 dark:text-indigo-400">
                  04
                </span>
                <Compass className="h-4 w-4 text-indigo-500" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-1">
                25+ Registrar TCO Ledger
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Inspect 1st-year promo rates, 5-year renewal TCO projections, AI Live Verification notes, and WHOIS details.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
              <span>Price Ledger</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </div>

          {/* Step 5 */}
          <div className="relative rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/10 font-mono text-xs font-bold text-purple-600 border border-purple-500/20 dark:text-purple-300">
                  05
                </span>
                <Bell className="h-4 w-4 text-purple-500" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-1">
                Watchlist &amp; Checkout
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Save winning domains to local `localStorage` Watchlist and jump directly to accredited registrar storefronts.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-semibold text-purple-600 dark:text-purple-300">
              <span>Portfolio Ready</span>
              <CheckCircle2 className="h-3.5 w-3.5" />
            </div>
          </div>
        </div>
      </div>

      {/* Live Features vs Coming Soon Roadmap Section */}
      <div className="space-y-6 rounded-3xl border border-slate-200 bg-slate-50/70 p-6 dark:border-slate-800 dark:bg-slate-900/50 sm:p-8">
        <div className="max-w-2xl space-y-2">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Feature Availability &amp; Roadmap
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Clear breakdown of fully operational core capabilities versus advanced AI agent modules currently in development.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Live Today */}
          <div className="rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-2xs dark:border-emerald-900/60 dark:bg-slate-900">
            <div className="flex items-center gap-2 mb-4">
              <span className="flex h-3 w-3 rounded-full bg-emerald-500 animate-pulse" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Live Today (Fully Operational)</h3>
            </div>
            <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong className="text-slate-900 dark:text-slate-100">AI Domain Finder</strong>: Semantic brand generation with instant availability checks.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong className="text-slate-900 dark:text-slate-100">100-Domain Bulk Scanner</strong>: Paste/CSV import, status filters &amp; CSV export.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong className="text-slate-900 dark:text-slate-100">Live RDAP &amp; DoH Checks</strong>: Real-time bootstrap registry queries.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong className="text-slate-900 dark:text-slate-100">25+ Registrar Pricing &amp; 5-Yr TCO</strong>: True renewal cost comparisons.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong className="text-slate-900 dark:text-slate-100">AI Live Verification &amp; Watchlist</strong>: Stateless localStorage tracking.</span>
              </li>
            </ul>
          </div>

          {/* In Progress / Roadmap */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 mb-4">
              <span className="flex h-3 w-3 rounded-full bg-blue-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Coming Soon Roadmap</h3>
            </div>
            <ul className="space-y-4 text-xs text-slate-700 dark:text-slate-300">
              <li className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:gap-3">
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 whitespace-nowrap shrink-0 w-fit">
                  MVP Coming Soon
                </span>
                <span className="min-w-0 flex-1 leading-relaxed">
                  <strong className="text-slate-900 dark:text-slate-100">Domain Triage Agent</strong>: Automated screening, hard filtering, and approval queues.
                </span>
              </li>
              <li className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:gap-3">
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 whitespace-nowrap shrink-0 w-fit">
                  Development in Progress
                </span>
                <span className="min-w-0 flex-1 leading-relaxed">
                  <strong className="text-slate-900 dark:text-slate-100">Advanced Triage Agent</strong>: Multi-agent scoring, radio tests, handle matrices, and Bull vs. Bear debates.
                </span>
              </li>
              <li className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:gap-3">
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 whitespace-nowrap shrink-0 w-fit">
                  Coming Soon
                </span>
                <span className="min-w-0 flex-1 leading-relaxed">
                  <strong className="text-slate-900 dark:text-slate-100">Domain Vault &amp; Boardy</strong>: Portfolio asset management and warm-intro brief generation.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* What Makes TLDCheap Different & Boardy Handoff Comparison */}
      <div className="space-y-6 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <div className="max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-700 border border-cyan-500/20 dark:text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Unique Capabilities &amp; Boardy AI Network</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            What Makes TLDCheap Different
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Comparing traditional passive domain marketplaces with TLDCheap&apos;s active Boardy AI warm-intro network.
          </p>
        </div>

        {/* Comparison Table / Cards */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Traditional Marketplaces */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center gap-2 mb-3">
              <span className="flex h-3 w-3 rounded-full bg-slate-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Traditional Marketplaces &amp; Parking Listings
              </h3>
            </div>
            <ul className="space-y-3 text-xs text-slate-600 dark:text-slate-400">
              <li className="flex items-start gap-2">
                <span className="text-rose-500 font-bold shrink-0">✕</span>
                <span>Passive directory pages and Buy-It-Now (BIN) landing pages that rely entirely on inbound search traffic.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-rose-500 font-bold shrink-0">✕</span>
                <span>High commissions (10%–20%+) and restrictive listing terms or registrar lock-in.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-rose-500 font-bold shrink-0">✕</span>
                <span>Buyers rarely discover niche or descriptive assets unless searching exact terms.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-rose-500 font-bold shrink-0">✕</span>
                <span>Zero context on <em className="text-slate-900 dark:text-slate-100">who</em> actually needs the name or how it matches a startup&apos;s thesis.</span>
              </li>
            </ul>
          </div>

          {/* TLDCheap + Boardy Handoff */}
          <div className="rounded-2xl border border-cyan-200/80 bg-cyan-50/30 p-6 dark:border-cyan-900/60 dark:bg-cyan-950/20">
            <div className="flex items-center gap-2 mb-3">
              <span className="flex h-3 w-3 rounded-full bg-cyan-500 animate-pulse" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                TLDCheap + Boardy Warm-Intro Flow
              </h3>
            </div>
            <ul className="space-y-3 text-xs text-slate-700 dark:text-slate-300">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                <span><strong className="text-slate-900 dark:text-slate-100">Structured Executive Briefs</strong>: Instantly turn vault and research fields into a clean brief (domain, asking/target price, listing/RDAP context, buyer fit, contact email).</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                <span><strong className="text-slate-900 dark:text-slate-100">Double Opt-In Intros</strong>: Dispatch via WhatsApp or Text (SMS) to Boardy for targeted warm introductions to vetted founders, operators, and investors.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                <span><strong className="text-slate-900 dark:text-slate-100">Sell &amp; Buy Modes</strong>: Seamlessly support liquidity for owned domains or broker/advisor outreach for target acquisitions.</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Settlement / Escrow Note */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 leading-relaxed">
          <strong className="text-slate-900 dark:text-slate-100">Note on Escrow &amp; Transfer:</strong> TLDCheap and Boardy facilitate discovery, research, and warm introductions. Final settlement and registrar domain transfers are safely handled through trusted escrow and registrar transfer channels.
        </div>
      </div>

      {/* 3. Why TLDCheap vs. Traditional Tools (4 Pain-Point Solution Cards) */}
      <div className="space-y-6">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Why TLDCheap vs. Traditional Tools
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Built by developers and domain investors to eliminate the friction, hidden fees, and latency of legacy lookup sites.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Card 1 */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                No Dead-End Brainstorming
              </h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Traditional domain tools force you to guess names one by one. <strong className="text-slate-900 dark:text-slate-100">AI Domain Finder</strong> transforms plain-English project descriptions and tone preferences into scored, highly brandable candidates with clear semantic rationales.
            </p>
          </div>

          {/* Card 2 */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Layers className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Fast 100-Domain Batch Screening
              </h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Need to check a product name across variations? Paste up to 100 domains or keywords into the <strong className="text-slate-900 dark:text-slate-100">Bulk Scanner</strong>, filter instantly by availability status, export clean CSV reports, and click any item for full diagnostics.
            </p>
          </div>

          {/* Card 3 */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-300">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Zero Stale Availability Caches
              </h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Many registrars show names available only to surprise you at checkout. TLDCheap queries authoritive IANA RDAP bootstrap servers and Google DNS-over-HTTPS (DoH) live, backed by full WHOIS/RDAP modal inspections.
            </p>
          </div>

          {/* Card 4 */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <Zap className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                No Teaser Pricing Traps
              </h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Registrars often lure you in with $0.99 1st-year rates then spike renewals to $45/yr. We expose true 1st-year registration, renewal rates, transfer costs, promo codes, and <strong className="text-slate-900 dark:text-slate-100">5-year TCO</strong> across 25+ providers.
            </p>
          </div>
        </div>
      </div>

      {/* 4. Under the Hood (Simulated Edge-Native Stack Diagram) */}
      <div className="space-y-6">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Under the Hood: Edge-Native Stack
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            A secure, lightweight 4-layer architecture ensuring high performance with zero user tracking or databases.
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-900/60 sm:p-8 space-y-4">
          {/* Layer 1 */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 font-mono text-xs font-bold">
                L1
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">Browser Frontend Layer</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">React 19 + Tailwind CSS with local `localStorage` Watchlist &amp; Theme persistence (zero login required).</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400 w-fit">
              Client SPA
            </span>
          </div>

          {/* Layer 2 */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono text-xs font-bold">
                L2
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">Edge Compute &amp; Proxy Layer</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Cloudflare Workers / Node server with bounded-concurrency batching and in-memory TTL caching.</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 w-fit">
              Stateless API
            </span>
          </div>

          {/* Layer 3 */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-300 font-mono text-xs font-bold">
                L3
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">Protocol Verification Layer</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Direct IANA RDAP bootstrap routing + Google DoH + live multi-registrar pricing scraper feeds.</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-300 w-fit">
              Registry Feeds
            </span>
          </div>

          {/* Layer 4 */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-300 font-mono text-xs font-bold">
                L4
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">Multi-Model AI Layer</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Fast Gemini inference with Cloudflare AI Gateway multi-provider fallback and transparent model attribution.</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-purple-600 dark:text-purple-300 w-fit">
              Gateway AI
            </span>
          </div>
        </div>
      </div>

      {/* 5. Interactive Quick-Launch Footer */}
      <div className="rounded-3xl border border-slate-200/80 bg-gradient-to-br from-slate-900 to-slate-950 p-8 text-white shadow-lg dark:border-slate-800 sm:p-10 text-center space-y-6">
        <div className="max-w-2xl mx-auto space-y-2">
          <h2 className="text-2xl font-bold tracking-tight">
            Ready to find your next domain?
          </h2>
          <p className="text-sm text-slate-300">
            Jump straight into any tool below to begin exploring immediately.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-xs font-semibold text-white shadow-md transition-all hover:bg-blue-500"
          >
            <Search className="h-4 w-4" />
            <span>Open Domain Search</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateRoute('/ai-domain-finder')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-5 py-3 text-xs font-semibold text-slate-200 shadow-2xs hover:bg-slate-700"
          >
            <Globe className="h-4 w-4 text-blue-400" />
            <span>Try AI Domain Finder</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateRoute('/bulk-scanner')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-5 py-3 text-xs font-semibold text-slate-200 shadow-2xs hover:bg-slate-700"
          >
            <Layers className="h-4 w-4 text-emerald-400" />
            <span>Launch Bulk Scanner</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateRoute('/watchlist')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-5 py-3 text-xs font-semibold text-slate-200 shadow-2xs hover:bg-slate-700"
          >
            <Bell className="h-4 w-4 text-indigo-400" />
            <span>View Watchlist</span>
          </button>
        </div>
      </div>
    </div>
  );
};
