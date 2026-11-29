import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Tag,
  X,
  XCircle,
} from 'lucide-react';
import {
  DEFAULT_MATRIX_TLDS,
  EXTENDED_MATRIX_TLDS,
  checkDomainAvailability,
  normalizeDomainQuery,
  normalizeTld,
  type DiscoveredDomainData,
  type DiscoveryDomainStatus,
  type DomainAvailabilityResult,
} from '../../services/domainApi';
import { RegistrarComparePopover } from './RegistrarComparePopover';

interface InstantSearchTabProps {
  onAddToLedger: (domainData: DiscoveredDomainData) => void;
  isDomainInLedger: (domain: string) => boolean;
  onInspectDomain: (result: DomainAvailabilityResult) => void;
  initialQuery?: string;
  openTldCustomizerSignal?: number;
  defaultShowTldCustomizer?: boolean;
}

const QUICK_IDEAS = ['northstar', 'payledger', 'verve', 'cloudkit'];
const DEBOUNCE_MS = 275;

export const InstantSearchTab: React.FC<InstantSearchTabProps> = ({
  onAddToLedger,
  isDomainInLedger,
  onInspectDomain,
  initialQuery = 'northstar',
  openTldCustomizerSignal = 0,
  defaultShowTldCustomizer = false,
}) => {
  const [rawQuery, setRawQuery] = useState(initialQuery);
  const [selectedTlds, setSelectedTlds] = useState<string[]>([...DEFAULT_MATRIX_TLDS]);
  const [showTldCustomizer, setShowTldCustomizer] = useState(defaultShowTldCustomizer);
  const [customTldInput, setCustomTldInput] = useState('');
  const [customTldError, setCustomTldError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | DiscoveryDomainStatus>('all');

  const [results, setResults] = useState<DomainAvailabilityResult[]>([]);
  const [activeLabel, setActiveLabel] = useState('');
  const [usedFallback, setUsedFallback] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const abortRef = useRef<AbortController | null>(null);
  const parsedQuery = useMemo(() => normalizeDomainQuery(rawQuery), [rawQuery]);

  useEffect(() => {
    if (openTldCustomizerSignal > 0) {
      setShowTldCustomizer(true);
    }
  }, [openTldCustomizerSignal]);

  useEffect(() => {
    if (!parsedQuery.label) {
      abortRef.current?.abort();
      setResults([]);
      setActiveLabel('');
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    const timer = setTimeout(() => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      checkDomainAvailability(rawQuery, selectedTlds, controller.signal)
        .then((response) => {
          if (controller.signal.aborted) return;
          setResults(response.results);
          setActiveLabel(response.label);
          setUsedFallback(response.usedFallback);
          setLoading(false);
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setError('Unable to check domain availability right now.');
          setLoading(false);
        });
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [rawQuery, parsedQuery.label, selectedTlds, refreshNonce]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const counts = useMemo(() => {
    let available = 0;
    let premium = 0;
    let taken = 0;
    for (const item of results) {
      if (item.status === 'available') available += 1;
      else if (item.status === 'premium') premium += 1;
      else taken += 1;
    }
    return { all: results.length, available, premium, taken };
  }, [results]);

  const filteredResults = useMemo(() => {
    if (statusFilter === 'all') return results;
    return results.filter((item) => item.status === statusFilter);
  }, [results, statusFilter]);

  const toggleTld = (tld: string) => {
    setSelectedTlds((prev) => {
      if (prev.includes(tld)) {
        if (prev.length === 1) return prev; // Keep at least one TLD selected
        return prev.filter((item) => item !== tld);
      }
      return [...prev, tld];
    });
  };

  const handleAddCustomTld = (e: React.FormEvent) => {
    e.preventDefault();
    const norm = normalizeTld(customTldInput);
    if (!norm) {
      setCustomTldError('Enter a valid extension such as .sh, .design, or .finance');
      return;
    }
    setCustomTldError(null);
    setSelectedTlds((prev) => (prev.includes(norm) ? prev : [...prev, norm]));
    setCustomTldInput('');
  };

  const handleResetTlds = () => {
    setSelectedTlds([...DEFAULT_MATRIX_TLDS]);
    setCustomTldError(null);
  };

  const customSelectedTlds = useMemo(
    () =>
      selectedTlds.filter(
        (tld) => !DEFAULT_MATRIX_TLDS.includes(tld) && !EXTENDED_MATRIX_TLDS.includes(tld)
      ),
    [selectedTlds]
  );

  const handleLedgerClick = (item: DomainAvailabilityResult) => {
    onAddToLedger({
      domain: item.domain,
      tld: item.tld,
      status: item.status,
      estimatedRegPrice: item.estimatedRegPrice,
      estimatedRenewPrice: item.estimatedRenewPrice,
      premiumPrice: item.premiumPrice,
      registrar: item.registrar,
      expiresAt: item.expiresAt,
      source: item.source,
    });
  };

  return (
    <div className="space-y-5">
      {/* Live Debounced Search Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="intelligence-instant-search"
            type="text"
            value={rawQuery}
            onChange={(e) => setRawQuery(e.target.value)}
            placeholder="Type a brand, keyword, or domain (e.g., payledger, northstar.io)..."
            aria-label="Instant domain availability search"
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-24 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <div className="absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
            {loading && (
              <Loader2
                className="h-4 w-4 animate-spin text-blue-600 dark:text-blue-400"
                aria-label="Checking availability"
              />
            )}
            {rawQuery && (
              <button
                type="button"
                onClick={() => setRawQuery('')}
                aria-label="Clear search query"
                className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTldCustomizer((prev) => !prev)}
            aria-expanded={showTldCustomizer}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              showTldCustomizer
                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>TLD Filter ({selectedTlds.length})</span>
          </button>
        </div>
      </div>

      {/* Quick Ideas & Status Segmented Filter */}
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Quick try:</span>
          {QUICK_IDEAS.map((idea) => (
            <button
              key={idea}
              type="button"
              onClick={() => setRawQuery(idea)}
              className="font-mono text-xs text-slate-700 underline decoration-slate-300 underline-offset-4 transition-colors hover:text-blue-600 hover:decoration-blue-500 whitespace-nowrap shrink-0 dark:text-slate-300 dark:decoration-slate-700 dark:hover:text-blue-400"
            >
              {idea}
            </button>
          ))}
        </div>

        <div
          role="group"
          aria-label="Filter results by availability status"
          className="inline-flex items-center gap-1 self-start rounded-lg bg-slate-100 p-1 sm:self-auto dark:bg-slate-950"
        >
          {(
            [
              { id: 'all', label: 'All', count: counts.all },
              { id: 'available', label: 'Available', count: counts.available },
              { id: 'premium', label: 'Premium', count: counts.premium },
              { id: 'taken', label: 'Taken', count: counts.taken },
            ] as const
          ).map((option) => {
            const active = statusFilter === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setStatusFilter(option.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <span>{option.label}</span>
                <span className="ml-1 font-mono text-[11px] tabular-nums opacity-75">
                  {option.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Customizable TLD Filter Bar */}
      {showTldCustomizer && (
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Customize Extension Matrix
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Toggle core or additional TLDs, or add any custom extension to check live as you type.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetTlds}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:text-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset defaults</span>
            </button>
          </div>

          <div className="mt-3 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Core:
              </span>
              {DEFAULT_MATRIX_TLDS.map((tld) => {
                const active = selectedTlds.includes(tld);
                return (
                  <button
                    key={tld}
                    type="button"
                    onClick={() => toggleTld(tld)}
                    aria-pressed={active}
                    className={`rounded-md border px-2.5 py-1 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-blue-500 dark:bg-blue-600 dark:text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {tld}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                More:
              </span>
              {[...EXTENDED_MATRIX_TLDS, ...customSelectedTlds].map((tld) => {
                const active = selectedTlds.includes(tld);
                return (
                  <button
                    key={tld}
                    type="button"
                    onClick={() => toggleTld(tld)}
                    aria-pressed={active}
                    className={`rounded-md border px-2.5 py-1 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-blue-500 dark:bg-blue-600 dark:text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {tld}
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleAddCustomTld} className="mt-3 flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={customTldInput}
              onChange={(e) => setCustomTldInput(e.target.value)}
              placeholder="Add custom TLD (e.g., .design)"
              aria-label="Add custom TLD extension"
              className="w-56 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add TLD</span>
            </button>
            {customTldError && (
              <span className="text-xs text-red-600 dark:text-red-400">{customTldError}</span>
            )}
          </form>
        </div>
      )}

      {/* Result Metadata Bar */}
      {activeLabel && !error && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              Matrix for{' '}
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                {activeLabel}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {counts.available} available, {counts.premium} premium, {counts.taken} taken
            </span>
            {usedFallback && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 dark:text-amber-400">
                  Deterministic fallback mode
                </span>
              </>
            )}
          </div>

          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            Live RDAP/WHOIS verification · 275ms debounce
          </span>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setRefreshNonce((n) => n + 1)}
            className="font-semibold underline underline-offset-2 whitespace-nowrap shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Empty Query State */}
      {!parsedQuery.label && !loading && (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/50 px-6 py-10 text-center dark:border-slate-700 dark:bg-slate-950/40">
          <Search className="mx-auto h-5 w-5 text-slate-400" aria-hidden="true" />
          <h3 className="mt-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Start typing to scan availability across {selectedTlds.length} extensions
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            Results update automatically as you type, with instant registrar comparisons and 1-click ledger tracking.
          </p>
        </div>
      )}

      {/* Loading Skeleton State (initial load with no prior rows) */}
      {loading && results.length === 0 && parsedQuery.label && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2" aria-busy="true">
          {selectedTlds.map((tld) => (
            <div
              key={tld}
              className="flex h-[108px] flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-950/40"
            >
              <div className="flex items-center justify-between">
                <div className="h-4 w-36 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-4 w-20 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              </div>
              <div className="h-3 w-48 animate-pulse rounded bg-slate-200/80 dark:bg-slate-800/80" />
              <div className="flex justify-end gap-2">
                <div className="h-7 w-20 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-7 w-24 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty Filter State */}
      {!loading && results.length > 0 && filteredResults.length === 0 && (
        <div className="rounded-lg border border-slate-200 bg-slate-50/50 px-6 py-8 text-center dark:border-slate-800 dark:bg-slate-950/40">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            No {statusFilter} extensions found for{' '}
            <span className="font-mono font-semibold">{activeLabel}</span>
          </p>
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className="mt-2 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
          >
            Show all {results.length} checked extensions
          </button>
        </div>
      )}

      {/* Multi-TLD Matrix Grid */}
      {filteredResults.length > 0 && (
        <div
          className={`grid grid-cols-1 gap-3 lg:grid-cols-2 transition-opacity duration-150 ${
            loading ? 'opacity-65' : 'opacity-100'
          }`}
        >
          {filteredResults.map((item) => {
            const tracked = isDomainInLedger(item.domain);
            const isAvailable = item.status === 'available';
            const isPremium = item.status === 'premium';

            return (
              <div
                key={item.domain}
                className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-slate-700"
              >
                {/* Row Header: Domain + Explicit Status State */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate font-mono text-sm font-semibold text-slate-900 dark:text-slate-50">
                      <span>{item.label}</span>
                      <span className="text-blue-600 dark:text-blue-400">{item.tld}</span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {isAvailable && (
                        <>
                          <span className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200">
                            From ${item.estimatedRegPrice.toFixed(2)}/yr
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            Renews ${item.estimatedRenewPrice.toFixed(2)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.source}</span>
                        </>
                      )}

                      {isPremium && (
                        <>
                          <span className="font-mono tabular-nums font-medium text-amber-700 dark:text-amber-400">
                            Est. ${(item.premiumPrice ?? 1495).toLocaleString()}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.aftermarketVenue || 'Aftermarket'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            Std ren ${item.estimatedRenewPrice.toFixed(2)}
                          </span>
                        </>
                      )}

                      {item.status === 'taken' && (
                        <>
                          <span className="truncate max-w-[200px]">
                            {item.registrar || 'Registered domain'}
                          </span>
                          {item.expiresAt && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">Exp {item.expiresAt}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{item.source}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Status Label (Icon + Text — never hue-only) */}
                  <div className="shrink-0">
                    {isAvailable ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 whitespace-nowrap dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Available</span>
                      </span>
                    ) : isPremium ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 whitespace-nowrap dark:border-amber-900/70 dark:bg-amber-950/50 dark:text-amber-300">
                        <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Premium / Aftermarket</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Taken</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Row Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800/80">
                  <div className="flex items-center gap-2">
                    {isAvailable && (
                      <RegistrarComparePopover domain={item.domain} quotes={item.registrarQuotes} />
                    )}

                    {isPremium && (
                      <a
                        href={`https://www.afternic.com/domain/${encodeURIComponent(item.domain)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <span>Check Market</span>
                        <ExternalLink className="h-3 w-3 text-slate-400" aria-hidden="true" />
                      </a>
                    )}

                    {item.status === 'taken' && (
                      <a
                        href={`https://who.is/whois/${encodeURIComponent(item.domain)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition-colors hover:text-blue-600 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:text-blue-400"
                      >
                        <span>WHOIS</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onInspectDomain(item)}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Inspect
                    </button>

                    <button
                      type="button"
                      onClick={() => handleLedgerClick(item)}
                      className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 ${
                        tracked
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-400 dark:hover:bg-emerald-950'
                          : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500'
                      }`}
                    >
                      {tracked ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>In Ledger</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Add to Ledger</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
