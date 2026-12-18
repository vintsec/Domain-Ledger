import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileSearch,
  HelpCircle,
  Lock,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  TrendingUp,
  X,
  XCircle,
} from 'lucide-react';
import {
  COMPARISON_ENGINES,
  REGISTRAR_MAP,
  TLD_MAP,
  getCheapestFromQuotes,
  mergeLiveQuotes,
  getTcoForQuote,
  getTransferTcoForQuote,
} from '../data/domainData';
import {
  AiLivePricesResponse,
  AiTaskType,
  DomainAvailabilityItem,
  DomainSearchResponse,
  LiveTldPricesResponse,
} from '../types';
import { RegistrarPriceBarChart } from './RegistrarPriceBarChart';
import { WhoisModal } from './WhoisModal';

interface DomainSearchPanelProps {
  queryInput: string;
  onQueryInputChange: (val: string) => void;
  onSearch: (queryOverride?: string) => void;
  loading: boolean;
  error: string | null;
  searchResult: DomainSearchResponse | null;
  selectedDomain: string;
  livePricesByTld: Record<string, LiveTldPricesResponse>;
  livePricesLoadingTld: string | null;
  aiPricesByDomain: Record<string, AiLivePricesResponse>;
  aiPricesLoadingDomain: string | null;
  aiPricesError: string | null;
  autoAiOnSearch: boolean;
  aiTaskType: AiTaskType;
  onAiTaskTypeChange: (taskType: AiTaskType) => void;
  onToggleAutoAiOnSearch: () => void;
  onRunAiLiveCheck: (domain: string, forceRefresh?: boolean, taskTypeOverride?: AiTaskType) => void;
  onDismissAiError: () => void;
  onRefreshLivePrices: (tld: string) => void;
  onSelectDomain: (domain: string, tld: string) => void;
  onTrackDomain: (item: DomainAvailabilityItem, targetPrice: number) => void;
  isDomainTracked: (domain: string) => boolean;
  onInspectHistory: (tld: string) => void;
}

const EXAMPLE_QUERIES = ['vinaytsec.com', 'vintech.tech', 'northstar.io', 'acme.ai'];

export const DomainSearchPanel: React.FC<DomainSearchPanelProps> = ({
  queryInput,
  onQueryInputChange,
  onSearch,
  loading,
  error,
  searchResult,
  selectedDomain,
  livePricesByTld,
  livePricesLoadingTld,
  aiPricesByDomain,
  aiPricesLoadingDomain,
  aiPricesError,
  autoAiOnSearch,
  aiTaskType,
  onAiTaskTypeChange,
  onToggleAutoAiOnSearch,
  onRunAiLiveCheck,
  onDismissAiError,
  onRefreshLivePrices,
  onSelectDomain,
  onTrackDomain,
  isDomainTracked,
  onInspectHistory,
}) => {
  const [holdingYears, setHoldingYears] = useState<1 | 3 | 5 | 10>(5);
  const [pricingFilter, setPricingFilter] = useState<
    'all' | 'direct' | 'ai' | 'low-cost' | 'promo-retail'
  >('all');

  const isReasoningText = (text?: string) => {
    if (!text) return false;
    const lower = text.toLowerCase();
    return (
      lower.includes('we need to') ||
      lower.includes('here is the json') ||
      lower.includes('matching {') ||
      lower.includes('respond only with') ||
      lower.includes('json with fields') ||
      lower.includes('json matching') ||
      text.length < 8
    );
  };
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [whoisModalDomain, setWhoisModalDomain] = useState<string | null>(null);

  const activeAvailability = useMemo(() => {
    if (!searchResult) return null;
    return (
      searchResult.results.find((r) => r.domain === selectedDomain) ??
      searchResult.results[0] ??
      null
    );
  }, [searchResult, selectedDomain]);

  const activeTld = activeAvailability?.tld ?? '.com';
  const activeTldRecord = useMemo(() => {
    return TLD_MAP[activeTld] ?? TLD_MAP['.com'];
  }, [activeTld]);
  const activeLiveResponse = livePricesByTld[activeTld];
  const isLoadingLive = livePricesLoadingTld === activeTld;
  const activeAiResponse = activeAvailability
    ? aiPricesByDomain[activeAvailability.domain]
    : undefined;
  const isLoadingAi = Boolean(
    activeAvailability && aiPricesLoadingDomain === activeAvailability.domain
  );

  const mergedQuotes = useMemo(() => {
    const hasExactRecord = Boolean(TLD_MAP[activeTld]);
    const baseQuotes =
      hasExactRecord || !activeLiveResponse?.quotes?.length
        ? activeTldRecord.quotes
        : [];
    return mergeLiveQuotes(
      baseQuotes,
      activeLiveResponse?.quotes,
      activeAiResponse?.quotes
    );
  }, [activeTld, activeTldRecord.quotes, activeLiveResponse, activeAiResponse]);

  const isTaken = activeAvailability?.status === 'registered';
  const getActiveTco = isTaken ? getTransferTcoForQuote : getTcoForQuote;

  const sortedQuotes = useMemo(() => {
    return [...mergedQuotes].sort(
      (a, b) => getActiveTco(a, holdingYears) - getActiveTco(b, holdingYears)
    );
  }, [mergedQuotes, holdingYears, getActiveTco]);

  const directQuotesCount = useMemo(
    () => sortedQuotes.filter((q) => q.liveSourceType === 'direct').length,
    [sortedQuotes]
  );

  const aiQuotesCount = useMemo(
    () => sortedQuotes.filter((q) => q.liveSourceType === 'ai').length,
    [sortedQuotes]
  );

  const filteredCardQuotes = useMemo(() => {
    if (pricingFilter === 'all') return sortedQuotes;
    if (pricingFilter === 'direct') {
      return sortedQuotes.filter((q) => q.liveSourceType === 'direct');
    }
    if (pricingFilter === 'ai') {
      return sortedQuotes.filter((q) => q.liveSourceType === 'ai');
    }
    return sortedQuotes.filter((q) => {
      const model = REGISTRAR_MAP[q.registrarId]?.pricingModel;
      if (pricingFilter === 'low-cost') {
        return model === 'At-Cost' || model === 'Low Margin';
      }
      return model === 'Promo + Standard' || model === 'Retail';
    });
  }, [sortedQuotes, pricingFilter]);

  const bestQuoteId = sortedQuotes[0]?.registrarId;
  const bestTco = sortedQuotes[0] ? getActiveTco(sortedQuotes[0], holdingYears) : 0;
  const cheapestRegQuote = useMemo(() => getCheapestFromQuotes(mergedQuotes, 'reg'), [mergedQuotes]);
  const cheapestRenewQuote = useMemo(() => getCheapestFromQuotes(mergedQuotes, 'renew'), [mergedQuotes]);
  const cheapestTransferQuote = useMemo(() => getCheapestFromQuotes(mergedQuotes, 'transfer'), [mergedQuotes]);

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1600);
  };

  return (
    <section id="search" aria-labelledby="search-heading" className="pt-2">
      {/* Focal Hero Search Strip */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            True Renewals · 25+ Registrars · RDAP &amp; DoH · 2018–2026 History
          </p>
          <h1
            id="search-heading"
            className="font-display text-3xl font-bold tracking-tight text-slate-900 text-balance sm:text-4xl dark:text-slate-50"
          >
            Compare true renewals &amp; instant low pricing.
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            AI Domain search, Domain Triage Agent, Bulk Domain Search, Domain Research, Cross Sell with Boardy AI superconnector.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Try:</span>
          {EXAMPLE_QUERIES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => {
                onQueryInputChange(example);
                onSearch(example);
              }}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700"
            >
              {example}
            </button>
          ))}
        </div>
      </div>

      {/* Search Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSearch();
        }}
        className="mt-6 flex flex-col gap-2.5 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={queryInput}
            onChange={(e) => onQueryInputChange(e.target.value)}
            placeholder="Enter domain or brand keyword (e.g., vinaytsec.com or northstar)"
            aria-label="Domain name or keyword"
            className="w-full rounded-xl border border-slate-300 bg-white py-3 pr-4 pl-10 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>
        <button
          type="button"
          onClick={onToggleAutoAiOnSearch}
          title="Automatically verify live registrar prices with AI Web Search on domain search"
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            autoAiOnSearch
              ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/50 dark:text-indigo-300'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Auto AI: {autoAiOnSearch ? 'On' : 'Off'}</span>
        </button>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>{loading ? 'Checking RDAP & DNS...' : 'Check Availability'}</span>
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Multi-TLD Availability Strip */}
      <div className="mt-6">
        <div className="mb-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            {searchResult
              ? `Checked ${searchResult.results.length} extensions for "${searchResult.label}"`
              : 'Enter a domain above to check live availability across 12 extensions'}
          </span>
          {searchResult && (
            <span className="font-mono tabular-nums">
              Verified {new Date(searchResult.checkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
          )}
        </div>

        {loading && !searchResult ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {Array.from({ length: 12 }).map((_, idx) => (
              <div
                key={idx}
                className="h-[74px] animate-pulse rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
              />
            ))}
          </div>
        ) : searchResult ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {searchResult.results.map((item) => {
              const tldRec = TLD_MAP[item.tld];
              const itemLiveQuotes = livePricesByTld[item.tld]?.quotes;
              const itemMerged = tldRec
                ? mergeLiveQuotes(tldRec.quotes, itemLiveQuotes)
                : itemLiveQuotes
                  ? mergeLiveQuotes([], itemLiveQuotes)
                  : [];
              const cheapestReg =
                itemMerged.length > 0 ? getCheapestFromQuotes(itemMerged, 'reg').regPrice : null;
              const isSelected = item.domain === activeAvailability?.domain;

              return (
                <div
                  key={item.domain}
                  className={`relative flex flex-col justify-between rounded-lg border p-3 transition-colors ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/30'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectDomain(item.domain, item.tld)}
                      className="min-w-0 flex-1 truncate text-left font-mono text-xs font-semibold text-slate-900 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400"
                    >
                      {item.domain}
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setWhoisModalDomain(item.domain)}
                        title={`Inspect WHOIS / RDAP for ${item.domain}`}
                        aria-label={`Inspect WHOIS record for ${item.domain}`}
                        className="rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                      >
                        <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <a
                        href={`https://who.is/whois/${encodeURIComponent(item.domain)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Verify ${item.domain} on Who.is`}
                        aria-label={`Verify ${item.domain} on Who.is`}
                        className="rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectDomain(item.domain, item.tld)}
                    className="mt-2 flex w-full items-center justify-between gap-1 text-left"
                  >
                    {item.status === 'available' && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Available</span>
                      </span>
                    )}
                    {item.status === 'registered' && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                        <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Taken</span>
                      </span>
                    )}
                    {item.status === 'unknown' && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                        <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Verify</span>
                      </span>
                    )}

                    {item.status === 'available' && cheapestReg !== null && (
                      <span className="font-mono text-xs font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
                        ${cheapestReg.toFixed(2)}
                      </span>
                    )}
                    {item.status === 'registered' && (
                      <span className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                        {item.expiresAt ? `Exp ${item.expiresAt.slice(0, 4)}` : 'Registered'}
                      </span>
                    )}
                    {item.status === 'unknown' && cheapestReg !== null && (
                      <span className="font-mono text-[11px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
                        Est. ${cheapestReg.toFixed(2)}
                      </span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Registrar Comparison Matrix for Selected Domain (NameTracker.fyi-style) */}
      {activeAvailability && (
        <div className="mt-8 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-mono text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-50">
                  {activeAvailability.domain}
                </h2>
                {activeAvailability.status === 'available' ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Available</span>
                  </span>
                ) : activeAvailability.status === 'registered' ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700 dark:text-amber-400">
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {activeAvailability.note && /blocked|reserved/i.test(activeAvailability.note)
                        ? 'Registered / Blocked'
                        : 'Registered'}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300">
                    <HelpCircle className="h-4 w-4" aria-hidden="true" />
                    <span>Status Unconfirmed</span>
                  </span>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setWhoisModalDomain(activeAvailability.domain)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <FileSearch className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                    <span>WHOIS</span>
                  </button>
                  <a
                    href={`https://who.is/whois/${encodeURIComponent(activeAvailability.domain)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`Verify ${activeAvailability.domain} on Who.is`}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <span>Who.is</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>Source: {activeAvailability.source}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{activeAvailability.latencyMs}ms</span>
                {activeAvailability.registrar && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Registrar: {activeAvailability.registrar}</span>
                  </>
                )}
                {activeAvailability.expiresAt && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Expires {activeAvailability.expiresAt}
                    </span>
                  </>
                )}
                {activeAvailability.note && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{activeAvailability.note}</span>
                  </>
                )}
                {!activeAvailability.registrar && !activeAvailability.note && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Registry: {TLD_MAP[activeTld] ? activeTldRecord.registry : activeTld.toUpperCase()}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                {isLoadingLive ? (
                  <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400">
                    <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
                    <span>Fetching live registrar prices...</span>
                  </span>
                ) : activeLiveResponse && activeLiveResponse.quotes.length > 0 ? (
                  <span className="text-emerald-700 dark:text-emerald-400">
                    Live prices ({activeLiveResponse.directSourcesSucceeded.length} direct
                    {activeLiveResponse.aggregatorSourcesSucceeded.length > 0
                      ? ` + ${activeLiveResponse.aggregatorSourcesSucceeded.join(', ')}`
                      : ''}
                    ) · {new Date(activeLiveResponse.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                ) : (
                  <span>Baseline reference pricing</span>
                )}
                {isLoadingAi && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
                      <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
                      <span>AI checking 25 registrars...</span>
                    </span>
                  </>
                )}
                {!isLoadingAi && activeAiResponse && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-medium text-indigo-700 dark:text-indigo-400">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      <span>AI grounded ({activeAiResponse.quotes.length} registrars)</span>
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Holding Period & Track Controls */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div
                role="group"
                aria-label="Holding period cost calculation"
                className="flex max-w-full flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
              >
                {([1, 3, 5, 10] as const).map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setHoldingYears(yr)}
                    className={`rounded-md px-2 py-1 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:px-2.5 ${
                      holdingYears === yr
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-50'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {yr}Y Total
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={isLoadingLive}
                onClick={() => onRefreshLivePrices(activeTld)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isLoadingLive ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{isLoadingLive ? 'Syncing...' : 'Refresh Live'}</span>
              </button>

              <div
                role="group"
                aria-label="AI task mode"
                className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
              >
                {(
                  [
                    { key: 'fast_summary', label: 'Fast' },
                    { key: 'deep_analysis', label: 'Deep' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.key}
                    type="button"
                    disabled={isLoadingAi || isTaken}
                    onClick={() => {
                      onAiTaskTypeChange(mode.key);
                      if (!isTaken && activeAiResponse && activeAiResponse.taskType !== mode.key) {
                        onRunAiLiveCheck(activeAvailability.domain, false, mode.key);
                      }
                    }}
                    className={`rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-55 ${
                      aiTaskType === mode.key
                        ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-900 dark:text-indigo-300'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={isLoadingAi || isTaken}
                onClick={() =>
                  onRunAiLiveCheck(
                    activeAvailability.domain,
                    true,
                    aiTaskType
                  )
                }
                title={
                  isTaken
                    ? 'AI summary is skipped for already-registered domains'
                    : aiTaskType === 'deep_analysis'
                      ? 'Run deep premium & brandability valuation via smart router'
                      : 'Run fast registrar deal & coupon summary via smart router'
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-55 whitespace-nowrap shrink-0 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
              >
                {isLoadingAi ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {isLoadingAi
                    ? 'AI Checking...'
                    : isTaken
                      ? 'AI Skipped (Taken)'
                      : activeAiResponse && activeAiResponse.taskType === aiTaskType
                        ? 'Re-check AI Live'
                        : aiTaskType === 'deep_analysis'
                          ? 'Deep AI Analysis'
                          : 'AI Live Check'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onInspectHistory(activeTldRecord.tld)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{activeTldRecord.tld} History</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onTrackDomain(activeAvailability, cheapestRenewQuote.renewPrice);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isDomainTracked(activeAvailability.domain)
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500'
                }`}
              >
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isDomainTracked(activeAvailability.domain)
                    ? 'Tracked in Watchlist'
                    : activeAvailability.status === 'registered'
                      ? 'Track Drop & Price'
                      : 'Track Price'}
                </span>
              </button>
            </div>
          </div>

          {/* Best Result Pulled Across All Comparison Engines */}
          <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-800">
            {isTaken ? (
              <div className="bg-slate-50/90 p-3.5 min-w-0 dark:bg-slate-950/60">
                <div className="text-[11px] font-medium text-slate-500 truncate dark:text-slate-400">
                  Availability
                </div>
                <div className="mt-1 flex items-baseline gap-2 min-w-0">
                  <span className="font-display text-base font-bold text-amber-700 dark:text-amber-400 shrink-0">
                    Taken
                  </span>
                  <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {activeAvailability.registrar || 'Current Owner'}
                  </span>
                </div>
                <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {activeAvailability.expiresAt
                    ? `Expires ${activeAvailability.expiresAt}`
                    : 'Retail registration unavailable'}
                </div>
              </div>
            ) : (
              <div className="bg-slate-50/90 p-3.5 min-w-0 dark:bg-slate-950/60">
                <div className="text-[11px] font-medium text-slate-500 truncate dark:text-slate-400">
                  Best 1st-Year Reg
                </div>
                <div className="mt-1 flex items-baseline gap-2 min-w-0">
                  <span className="font-mono text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-400 shrink-0">
                    ${cheapestRegQuote.regPrice.toFixed(2)}
                  </span>
                  <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {REGISTRAR_MAP[cheapestRegQuote.registrarId]?.shortName}
                  </span>
                </div>
                <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {cheapestRegQuote.promoCode ? `Code ${cheapestRegQuote.promoCode} · ` : ''}
                  via {cheapestRegQuote.liveSourceLabel ?? cheapestRegQuote.sourceAggregator ?? 'TLD-List'}
                </div>
              </div>
            )}

            <div className="bg-slate-50/90 p-3.5 min-w-0 dark:bg-slate-950/60">
              <div className="text-[11px] font-medium text-slate-500 truncate dark:text-slate-400">
                Lowest Renewal
              </div>
              <div className="mt-1 flex items-baseline gap-2 min-w-0">
                <span className="font-mono text-base font-bold tabular-nums text-blue-700 dark:text-blue-400 shrink-0">
                  ${cheapestRenewQuote.renewPrice.toFixed(2)}
                </span>
                <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {REGISTRAR_MAP[cheapestRenewQuote.registrarId]?.shortName}
                </span>
              </div>
              <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                Standard {activeTld} yearly rate · via {cheapestRenewQuote.liveSourceLabel ?? cheapestRenewQuote.sourceAggregator ?? 'DomComp'}
              </div>
            </div>

            <div className="bg-slate-50/90 p-3.5 min-w-0 dark:bg-slate-950/60">
              <div className="text-[11px] font-medium text-slate-500 truncate dark:text-slate-400">
                Lowest Transfer
              </div>
              <div className="mt-1 flex items-baseline gap-2 min-w-0">
                <span className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-slate-100 shrink-0">
                  ${cheapestTransferQuote.transferPrice.toFixed(2)}
                </span>
                <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {REGISTRAR_MAP[cheapestTransferQuote.registrarId]?.shortName}
                </span>
              </div>
              <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                {isTaken ? 'Includes +1 yr ext (owner) · via ' : 'Includes +1 yr ext · via '}
                {cheapestTransferQuote.liveSourceLabel ?? cheapestTransferQuote.sourceAggregator ?? 'TLDES'}
              </div>
            </div>

            <div className="bg-slate-50/90 p-3.5 min-w-0 dark:bg-slate-950/60">
              <div className="text-[11px] font-medium text-slate-500 truncate dark:text-slate-400">
                {isTaken ? `Best ${holdingYears}-Yr Transfer` : `Best ${holdingYears}-Yr Total Cost`}
              </div>
              <div className="mt-1 flex items-baseline gap-2 min-w-0">
                <span className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-slate-50 shrink-0">
                  ${bestTco.toFixed(2)}
                </span>
                <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {bestQuoteId ? REGISTRAR_MAP[bestQuoteId]?.shortName : '—'}
                </span>
              </div>
              <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                {isTaken
                  ? `Transfer + ${holdingYears - 1} ${holdingYears - 1 === 1 ? 'renewal' : 'renewals'}`
                  : `Winner across ${sortedQuotes.length} registrars`}
              </div>
            </div>
          </div>

          {isTaken && (
            <div className="mt-4 flex flex-col gap-3 rounded-lg border border-amber-200/90 bg-amber-50/50 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900/50 dark:bg-amber-950/20">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-950 dark:text-amber-200">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                  <span>
                    {activeAvailability.domain} is already registered and cannot be bought at retail registration rates.
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  {activeAvailability.registrar
                    ? `Currently registered via ${activeAvailability.registrar}`
                    : 'Registered to an existing owner'}
                  {activeAvailability.expiresAt ? ` · Expires ${activeAvailability.expiresAt}` : ''}
                  {activeAvailability.note ? ` · ${activeAvailability.note}` : ''}
                  . Cards below show standard {activeTld} owner transfer &amp; renewal benchmarks.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setWhoisModalDomain(activeAvailability.domain)}
                  className="inline-flex items-center gap-1 rounded-md border border-amber-300/80 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-amber-50 whitespace-nowrap shrink-0 dark:border-amber-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <FileSearch className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                  <span>WHOIS</span>
                </button>
                <a
                  href={`https://www.godaddy.com/domainsearch/find?domainToCheck=${encodeURIComponent(activeAvailability.domain)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-amber-300/80 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-amber-50 whitespace-nowrap shrink-0 dark:border-amber-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span>GoDaddy Brokerage</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
                <a
                  href={`https://sedo.com/search/?keyword=${encodeURIComponent(activeAvailability.domain)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-amber-300/80 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-amber-50 whitespace-nowrap shrink-0 dark:border-amber-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span>Sedo</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
                <a
                  href={`https://www.afternic.com/domain/${encodeURIComponent(activeAvailability.domain)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-amber-300/80 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-amber-50 whitespace-nowrap shrink-0 dark:border-amber-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span>Afternic</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            </div>
          )}

          {aiPricesError && (
            <div
              role="alert"
              className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{aiPricesError}</span>
              </div>
              <button
                type="button"
                onClick={onDismissAiError}
                aria-label="Dismiss AI check error"
                className="rounded p-1 text-red-600 hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-900/50"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {activeAiResponse && (
            <div className="mt-4 rounded-lg border border-indigo-200/80 bg-indigo-50/45 p-3.5 dark:border-indigo-900/50 dark:bg-indigo-950/20">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-indigo-950 dark:text-indigo-200">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  <span>AI Live Verification · {activeAiResponse.domain}</span>
                  {activeAiResponse.isPremiumWarning && (
                    <span className="font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                      · Potential Registry Premium Tier
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {activeAiResponse.aiMeta && (
                    <span
                      title={
                        activeAiResponse.aiMeta.ok === false
                          ? `${activeAiResponse.aiMeta.providerName} failed (HTTP ${activeAiResponse.aiMeta.httpStatus ?? 'ERR'}): ${activeAiResponse.aiMeta.error ?? 'Unknown error'}`
                          : activeAiResponse.aiMeta.cloudflareNotConfigured
                            ? `Cloudflare not configured — direct @google/genai fallback · ${activeAiResponse.aiMeta.latencyMs}ms`
                            : activeAiResponse.aiMeta.billingTier === 'TRIAL_CREDITS'
                              ? `Trial credits fallback (step ${activeAiResponse.aiMeta.fallbackStep}) · ${activeAiResponse.aiMeta.latencyMs}ms${activeAiResponse.aiMeta.logId ? ` · Log ${activeAiResponse.aiMeta.logId}` : ''}`
                              : `Free tier (${activeAiResponse.aiMeta.fallbackStep === 0 ? 'primary auto' : `fallback step ${activeAiResponse.aiMeta.fallbackStep}`}) · ${activeAiResponse.aiMeta.latencyMs}ms${activeAiResponse.aiMeta.logId ? ` · Log ${activeAiResponse.aiMeta.logId}` : ''}`
                      }
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums ${
                        activeAiResponse.aiMeta.ok === false
                          ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800/80 dark:bg-rose-950/50 dark:text-rose-300'
                          : activeAiResponse.aiMeta.cloudflareNotConfigured ||
                              activeAiResponse.aiMeta.billingTier === 'TRIAL_CREDITS'
                            ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700/80 dark:bg-amber-950/50 dark:text-amber-300'
                            : 'border-emerald-200/90 bg-emerald-50/90 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300'
                      }`}
                    >
                      {(activeAiResponse.aiMeta.ok === false ||
                        activeAiResponse.aiMeta.cloudflareNotConfigured ||
                        activeAiResponse.aiMeta.billingTier === 'TRIAL_CREDITS') && (
                        <AlertTriangle
                          className={`h-3 w-3 shrink-0 ${
                            activeAiResponse.aiMeta.ok === false
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {activeAiResponse.aiMeta.ok === false
                          ? `${activeAiResponse.aiMeta.cloudflareNotConfigured ? 'Cloudflare not configured · ' : ''}HTTP ${activeAiResponse.aiMeta.httpStatus ?? 'ERR'} · ${activeAiResponse.aiMeta.providerName} · ${(activeAiResponse.aiMeta.error || 'Request failed').slice(0, 80)}`
                          : `${activeAiResponse.aiMeta.cloudflareNotConfigured ? 'Cloudflare not configured · ' : ''}${activeAiResponse.aiMeta.providerName} · ${activeAiResponse.aiMeta.routedModel} · Cache (${activeAiResponse.aiMeta.cacheStatus})`}
                      </span>
                    </span>
                  )}
                  <span className="font-mono text-[11px] text-indigo-700/80 tabular-nums dark:text-indigo-300/80">
                    {activeAiResponse.taskType === 'deep_analysis' ? 'Deep Analysis' : 'Fast Summary'} ·{' '}
                    {!activeAiResponse.aiMeta ? `${activeAiResponse.model} · ` : ''}
                    {activeAiResponse.registrarsCheckedCount ?? Math.max(activeAiResponse.quotes.length, 24)} registrars checked
                    {activeAiResponse.cached ? ' · Cached' : ''} ·{' '}
                    {new Date(activeAiResponse.fetchedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {activeAiResponse.summary && !isReasoningText(activeAiResponse.summary)
                  ? activeAiResponse.summary
                  : `Verified live pricing and availability analysis for ${activeAiResponse.domain}: comparing accredited registrar feeds for optimal registration and renewal cost structure.`}
              </p>
              {activeAiResponse.valuationNote && !isReasoningText(activeAiResponse.valuationNote) && (
                <p className="mt-1.5 border-t border-indigo-200/70 pt-1.5 text-xs leading-relaxed text-indigo-950/90 dark:border-indigo-900/50 dark:text-indigo-200">
                  <strong className="font-semibold">Valuation &amp; Premium Outlook:</strong>{' '}
                  {activeAiResponse.valuationNote}
                </p>
              )}
              {activeAiResponse.groundingSources.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    Grounded sources:
                  </span>
                  {activeAiResponse.groundingSources.slice(0, 6).map((src) => (
                    <a
                      key={src.uri}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-indigo-700 hover:underline dark:text-indigo-400"
                    >
                      <span className="max-w-[180px] truncate">{src.title}</span>
                      <ExternalLink className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Registrar Cards Grid */}
          <div className="mt-6 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <span className="text-xs font-medium text-slate-600 tabular-nums dark:text-slate-400">
              Showing {filteredCardQuotes.length} of {sortedQuotes.length} registrars for {activeAvailability.tld}
            </span>
            <div
              role="group"
              aria-label="Filter registrars by pricing model or data source"
              className="flex flex-wrap items-center gap-1 self-start rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
            >
              {(
                [
                  { key: 'all', label: `All (${sortedQuotes.length})` },
                  { key: 'direct', label: `Direct Live (${directQuotesCount})` },
                  ...(aiQuotesCount > 0
                    ? [{ key: 'ai' as const, label: `AI Grounded (${aiQuotesCount})` }]
                    : []),
                  { key: 'low-cost', label: 'At-Cost' },
                  { key: 'promo-retail', label: 'Promo & Retail' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setPricingFilter(tab.key)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    pricingFilter === tab.key
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-50'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {filteredCardQuotes.map((quote) => {
              const registrar = REGISTRAR_MAP[quote.registrarId];
              const isBest = quote.registrarId === bestQuoteId;
              const tco = getActiveTco(quote, holdingYears);
              const renewJumpRatio = quote.renewPrice / Math.max(quote.regPrice, 0.01);
              const hasPromoJump = !isTaken && renewJumpRatio >= 1.75;
              const targetUrl = registrar.urlTemplate.replace(
                '{domain}',
                encodeURIComponent(activeAvailability.domain)
              );

              return (
                <div
                  key={quote.registrarId}
                  className={`flex flex-col justify-between rounded-lg border p-4 transition-colors ${
                    isBest
                      ? 'border-blue-600 bg-blue-50/35 dark:border-blue-500 dark:bg-blue-950/20'
                      : 'border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-950/40'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-slate-900 dark:text-slate-50">
                        {registrar.name}
                      </span>
                      {isBest ? (
                        <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                          {isTaken ? `Best ${holdingYears}Y Transfer` : `Best ${holdingYears}Y Value`}
                        </span>
                      ) : (
                        <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          +${(tco - bestTco).toFixed(2)}
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex items-baseline justify-between">
                      <div>
                        <div className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
                          ${(isTaken ? quote.transferPrice : quote.regPrice).toFixed(2)}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {isTaken ? 'Transfer fee (+1 yr ext)' : '1st year registration'}
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="font-mono text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                          ${tco.toFixed(2)}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {isTaken ? `${holdingYears}-yr transfer+renew` : `${holdingYears}-yr total`}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3.5 space-y-1 border-t border-slate-200/80 pt-3 text-xs dark:border-slate-800">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Renewal</span>
                        <span
                          className={`font-mono font-medium tabular-nums ${
                            hasPromoJump
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          ${quote.renewPrice.toFixed(2)}/yr
                          {hasPromoJump ? ' (Hike)' : ''}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-slate-600 dark:text-slate-400">
                          {isTaken ? 'TLD Reg Ref' : 'Transfer'}
                        </span>
                        <span className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                          ${(isTaken ? quote.regPrice : quote.transferPrice).toFixed(2)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-slate-600 dark:text-slate-400">WHOIS Privacy</span>
                        <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          <span>{quote.whoisPrivacy ? 'Free' : 'Paid'}</span>
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-600 dark:text-slate-400">Price Source</span>
                        {quote.liveSourceUrl ? (
                          <a
                            href={quote.liveSourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex items-center gap-1 font-mono text-[11px] hover:underline ${
                              quote.liveSourceType === 'direct'
                                ? 'font-medium text-emerald-700 dark:text-emerald-400'
                                : quote.liveSourceType === 'ai'
                                  ? 'font-medium text-indigo-700 dark:text-indigo-400'
                                  : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            <span className="max-w-[155px] truncate">
                              {quote.liveSourceType === 'direct'
                                ? `Direct · ${quote.liveSourceLabel}`
                                : quote.liveSourceType === 'ai'
                                  ? `AI · ${quote.liveSourceLabel}`
                                  : quote.liveSourceLabel}
                            </span>
                            <ExternalLink className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {quote.sourceAggregator ?? 'Baseline ref'}
                          </span>
                        )}
                      </div>
                    </div>

                    {quote.promoCode ? (
                      <div className="mt-2.5 rounded-md border border-dashed border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-800 dark:text-slate-200">
                            <Tag className="h-3 w-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                            <span>{quote.promoCode}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(quote.promoCode!)}
                            className="inline-flex items-center gap-1 text-blue-600 hover:underline dark:text-blue-400"
                          >
                            {copiedCode === quote.promoCode ? (
                              <>
                                <Check className="h-3 w-3" aria-hidden="true" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" aria-hidden="true" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="truncate">{quote.promoNote || 'Verified promo'}</span>
                          <a
                            href={registrar.promoPageUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 text-blue-600 hover:underline shrink-0 dark:text-blue-400"
                          >
                            <span>Promos</span>
                            <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                          </a>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="truncate pr-2">{quote.promoNote || registrar.pricingModel}</span>
                        <a
                          href={registrar.promoPageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 text-blue-600 hover:underline shrink-0 dark:text-blue-400"
                        >
                          <span>Official Promos</span>
                          <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                        </a>
                      </div>
                    )}
                  </div>

                  <a
                    href={targetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                      activeAvailability.status === 'available'
                        ? isBest
                          ? 'bg-blue-600 text-white hover:bg-blue-700'
                          : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>
                      {activeAvailability.status === 'available'
                        ? `Register at ${registrar.shortName}`
                        : isTaken
                          ? `Check Transfer at ${registrar.shortName}`
                          : `Check ${registrar.shortName}`}
                    </span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              );
            })}
          </div>

          <RegistrarPriceBarChart
            quotes={sortedQuotes}
            domain={activeAvailability.domain}
            wholesale={activeTldRecord.wholesale2026}
            bestQuoteId={bestQuoteId}
            isRegistered={isTaken}
          />

          {/* Summary Table: Registration & Renewal Fees by Provider */}
          <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                {isTaken
                  ? `TLD Transfer & Renewal Benchmark (${activeAvailability.domain} · Taken)`
                  : `Provider Registration & Renewal Summary (${activeAvailability.domain})`}
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isTaken
                  ? `Sorted by ${holdingYears}-year owner transfer & renewal reference (${activeTld}) · Wholesale floor $${activeTldRecord.wholesale2026.toFixed(2)}`
                  : `Sorted by ${holdingYears}-year total cost · Wholesale floor $${activeTldRecord.wholesale2026.toFixed(2)}`}
              </span>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    <th className="px-4 py-2.5">Provider</th>
                    <th className="px-4 py-2.5">Pricing Model</th>
                    <th className="px-4 py-2.5 text-right">{isTaken ? 'TLD Reg Ref' : 'Registration Fee'}</th>
                    <th className="px-4 py-2.5 text-right">Renewal Fee</th>
                    <th className="px-4 py-2.5 text-right">Transfer Fee</th>
                    <th className="px-4 py-2.5 text-right">{isTaken ? `${holdingYears}-Yr Transfer` : `${holdingYears}-Yr Total`}</th>
                    <th className="px-4 py-2.5">Promo Code &amp; Official Deals</th>
                    <th className="px-4 py-2.5 text-center">WHOIS Privacy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {sortedQuotes.map((quote) => {
                    const registrar = REGISTRAR_MAP[quote.registrarId];
                    const isBest = quote.registrarId === bestQuoteId;
                    const tco = getActiveTco(quote, holdingYears);
                    const renewDiff = isTaken ? 0 : quote.renewPrice - quote.regPrice;

                    return (
                      <tr
                        key={`summary-${quote.registrarId}`}
                        className={
                          isBest
                            ? 'bg-blue-50/45 dark:bg-blue-950/20'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }
                      >
                        <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                          <div className="flex items-center gap-2">
                            <span>{registrar.name}</span>
                            {isBest && (
                              <span className="font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                                Best
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                          <div>{registrar.pricingModel}</div>
                          {quote.liveSourceLabel && (
                            <div
                              className={`font-mono text-[10px] ${
                                quote.liveSourceType === 'direct'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : quote.liveSourceType === 'ai'
                                    ? 'text-indigo-700 dark:text-indigo-400'
                                    : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              {quote.liveSourceType === 'direct'
                                ? `Direct · ${quote.liveSourceLabel}`
                                : quote.liveSourceType === 'ai'
                                  ? `AI · ${quote.liveSourceLabel}`
                                  : quote.liveSourceLabel}
                            </div>
                          )}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-mono tabular-nums ${
                            isTaken
                              ? 'text-slate-500 dark:text-slate-400'
                              : 'font-semibold text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          ${quote.regPrice.toFixed(2)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          ${quote.renewPrice.toFixed(2)}
                          {renewDiff > 5 && (
                            <span className="ml-1.5 text-[11px] font-normal text-amber-700 dark:text-amber-400">
                              (+${renewDiff.toFixed(2)})
                            </span>
                          )}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-mono tabular-nums ${
                            isTaken
                              ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          ${quote.transferPrice.toFixed(2)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                          ${tco.toFixed(2)}
                        </td>
                        <td className="px-4 py-2.5 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            {quote.promoCode && (
                              <button
                                type="button"
                                onClick={() => handleCopyCode(quote.promoCode!)}
                                title="Click to copy promo code"
                                className="inline-flex items-center gap-1 rounded border border-dashed border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-800 hover:border-blue-500 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:text-blue-400"
                              >
                                <span>{copiedCode === quote.promoCode ? 'Copied' : quote.promoCode}</span>
                              </button>
                            )}
                            <a
                              href={registrar.promoPageUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 text-[11px] font-medium text-blue-600 hover:underline dark:text-blue-400"
                            >
                              <span>{registrar.promoPageLabel}</span>
                              <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                            </a>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-center text-xs text-slate-600 dark:text-slate-300">
                          {quote.whoisPrivacy ? 'Included' : 'Extra'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* External Multi-Site Comparison Cross-Check Links */}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Cross-check {activeAvailability.tld} pricing on external comparison engines:</span>
              <div className="flex flex-wrap items-center gap-3">
                {COMPARISON_ENGINES.map((engine) => (
                  <a
                    key={engine.id}
                    href={engine.buildUrl(activeAvailability.domain, activeAvailability.tld)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-blue-600 hover:underline dark:text-slate-300 dark:hover:text-blue-400"
                  >
                    <span>{engine.name}</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <WhoisModal
        domain={whoisModalDomain}
        onClose={() => setWhoisModalDomain(null)}
      />
    </section>
  );
};
