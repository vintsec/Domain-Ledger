import React, { useCallback, useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { TopBar } from './components/TopBar';
import { DomainSearchPanel } from './components/DomainSearchPanel';
import { TldDirectoryTable } from './components/TldDirectoryTable';
import { HistoricalCostChart } from './components/HistoricalCostChart';
import { WatchlistPanel } from './components/WatchlistPanel';
import {
  DomainIntelligenceSuite,
  type IntelligenceTabId,
} from './components/domain-intelligence/DomainIntelligenceSuite';
import type { DiscoveredDomainData } from './services/domainApi';
import { REGISTRARS, TLD_DATA, TLD_MAP, getCheapestFromQuotes, getCheapestQuote, mergeLiveQuotes } from './data/domainData';
import {
  AiLivePricesResponse,
  AiTaskType,
  DomainAvailabilityItem,
  DomainSearchResponse,
  LiveTldPricesResponse,
  WatchlistItem,
} from './types';

const WATCHLIST_STORAGE_KEY = 'domainledger_watchlist_v1';
const THEME_STORAGE_KEY = 'domainledger_theme_v1';

function loadWatchlist(): WatchlistItem[] {
  try {
    const raw = localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [queryInput, setQueryInput] = useState('vinaytsec.com');
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResult, setSearchResult] = useState<DomainSearchResponse | null>(null);
  const [selectedDomain, setSelectedDomain] = useState('vinaytsec.com');
  const [selectedHistoryTld, setSelectedHistoryTld] = useState('.com');

  const [watchlist, setWatchlist] = useState<WatchlistItem[]>(loadWatchlist);
  const [refreshingWatchlist, setRefreshingWatchlist] = useState(false);
  const [livePricesByTld, setLivePricesByTld] = useState<Record<string, LiveTldPricesResponse>>({});
  const [livePricesLoadingTld, setLivePricesLoadingTld] = useState<string | null>(null);
  const [aiPricesByDomain, setAiPricesByDomain] = useState<Record<string, AiLivePricesResponse>>({});
  const [aiPricesLoadingDomain, setAiPricesLoadingDomain] = useState<string | null>(null);
  const [aiPricesError, setAiPricesError] = useState<string | null>(null);
  const [autoAiOnSearch, setAutoAiOnSearch] = useState(false);
  const [aiTaskType, setAiTaskType] = useState<AiTaskType>('fast_summary');

  const parseHashRoute = useCallback((): {
    page: 'ledger' | 'intelligence';
    tab: IntelligenceTabId;
  } => {
    const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
    if (hash.startsWith('intelligence')) {
      const sub = hash.split('/')[1] as IntelligenceTabId | undefined;
      const validTabs: IntelligenceTabId[] = [
        'instant-search',
        'ai-name-studio',
        'bulk-scanner',
        'aftermarket',
      ];
      return {
        page: 'intelligence',
        tab: sub && validTabs.includes(sub) ? sub : 'instant-search',
      };
    }
    return { page: 'ledger', tab: 'instant-search' };
  }, []);

  const [activePage, setActivePage] = useState<'ledger' | 'intelligence'>(
    () => parseHashRoute().page
  );
  const [intelligenceTab, setIntelligenceTab] = useState<IntelligenceTabId>(
    () => parseHashRoute().tab
  );

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHashRoute();
      setActivePage(next.page);
      if (next.page === 'intelligence') {
        setIntelligenceTab(next.tab);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [parseHashRoute]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(watchlist));
    } catch {
      // Ignore storage errors
    }
  }, [watchlist]);

  const fetchLivePricesForTld = useCallback(async (tld: string, forceRefresh = false) => {
    const normalized = tld.startsWith('.') ? tld.toLowerCase() : `.${tld.toLowerCase()}`;
    if (!forceRefresh && livePricesByTld[normalized]) {
      const ageMs = Date.now() - new Date(livePricesByTld[normalized].fetchedAt).getTime();
      if (ageMs < 10 * 60 * 1000) return;
    }

    setLivePricesLoadingTld(normalized);
    try {
      const url = `/api/live-prices?tld=${encodeURIComponent(normalized)}${forceRefresh ? '&refresh=true' : ''}`;
      const res = await fetch(url);
      if (!res.ok) return;
      const data = (await res.json()) as LiveTldPricesResponse;
      if (data && Array.isArray(data.quotes)) {
        setLivePricesByTld((prev) => ({ ...prev, [normalized]: data }));
      }
    } catch {
      // Keep existing/baseline quotes if upstream network fails
    } finally {
      setLivePricesLoadingTld((prev) => (prev === normalized ? null : prev));
    }
  }, [livePricesByTld]);

  const runAiLiveCheck = useCallback(async (domain: string, forceRefresh = false, taskTypeOverride?: AiTaskType) => {
    const normalized = domain.trim().toLowerCase();
    if (!normalized || !normalized.includes('.')) return;
    const effectiveTask = taskTypeOverride ?? aiTaskType;
    const cacheKey = `${effectiveTask}:${normalized}`;

    if (!forceRefresh && aiPricesByDomain[cacheKey]) {
      const ageMs = Date.now() - new Date(aiPricesByDomain[cacheKey].fetchedAt).getTime();
      if (ageMs < 24 * 60 * 60 * 1000) {
        setAiPricesByDomain((prev) => ({ ...prev, [normalized]: prev[cacheKey] }));
        return;
      }
    }

    setAiPricesLoadingDomain(normalized);
    setAiPricesError(null);

    try {
      const res = await fetch('/api/ai-live-prices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: normalized, forceRefresh, taskType: effectiveTask }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiPricesError(data?.error || 'Unable to verify live registrar prices via AI.');
        return;
      }
      const typed = data as AiLivePricesResponse;
      if (typed && Array.isArray(typed.quotes)) {
        setAiPricesByDomain((prev) => ({
          ...prev,
          [cacheKey]: typed,
          [normalized]: typed,
        }));
      }
    } catch {
      setAiPricesError('Network error while running AI live registrar verification.');
    } finally {
      setAiPricesLoadingDomain((prev) => (prev === normalized ? null : prev));
    }
  }, [aiPricesByDomain, aiTaskType]);

  const runDomainSearch = useCallback(async (queryOverride?: string) => {
    const target = (queryOverride ?? queryInput).trim();
    if (!target) {
      setSearchError('Enter a domain name or keyword to search availability.');
      return;
    }

    setLoading(true);
    setSearchError(null);
    setAiPricesError(null);

    try {
      const response = await fetch('/api/check-domain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: target }),
      });

      const data = await response.json();
      if (!response.ok) {
        setSearchError(data?.error || 'Unable to verify domain availability.');
        return;
      }

      const typed = data as DomainSearchResponse;
      setSearchResult(typed);
      setSelectedDomain(typed.primaryDomain);
      if (TLD_MAP[typed.primaryTld]) {
        setSelectedHistoryTld(typed.primaryTld);
      }
      void fetchLivePricesForTld(typed.primaryTld);
      const primaryItem = typed.results.find((r) => r.domain === typed.primaryDomain);
      if (autoAiOnSearch && primaryItem?.status === 'available') {
        void runAiLiveCheck(typed.primaryDomain);
      }
    } catch {
      setSearchError('Network error while contacting availability service.');
    } finally {
      setLoading(false);
    }
  }, [queryInput, fetchLivePricesForTld, autoAiOnSearch, runAiLiveCheck]);

  useEffect(() => {
    runDomainSearch('vinaytsec.com');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scrollToSection = (sectionId: string) => {
    if (activePage !== 'ledger') {
      setActivePage('ledger');
      if (window.location.hash.startsWith('#/intelligence')) {
        window.history.pushState(null, '', `#${sectionId}`);
      }
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 60);
      return;
    }
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const openIntelligencePage = (tab: IntelligenceTabId = 'instant-search') => {
    setIntelligenceTab(tab);
    setActivePage('intelligence');
    const nextHash = `#/intelligence/${tab}`;
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTrackFromSearch = (item: DomainAvailabilityItem, targetPrice: number) => {
    setWatchlist((prev) => {
      const exists = prev.some((w) => w.domain === item.domain);
      if (exists) {
        return prev.filter((w) => w.domain !== item.domain);
      }
      const tldRec = TLD_MAP[item.tld];
      const liveQuotes = livePricesByTld[item.tld]?.quotes;
      const merged = tldRec ? mergeLiveQuotes(tldRec.quotes, liveQuotes) : [];
      const bestReg = merged.length > 0 ? getCheapestFromQuotes(merged, 'reg').regPrice : targetPrice;
      const newEntry: WatchlistItem = {
        id: `${item.domain}-${Date.now()}`,
        domain: item.domain,
        tld: item.tld,
        targetMaxRegPrice: bestReg,
        targetMaxRenewPrice: targetPrice,
        notifyOnDrop: item.status === 'registered',
        notifyOnPriceDrop: true,
        lastStatus: item.status,
        lastCheckedAt: new Date().toISOString(),
        lastRegistrar: item.registrar,
        lastExpiresAt: item.expiresAt,
        addedAt: new Date().toISOString(),
      };
      return [newEntry, ...prev];
    });
  };

  const handleAddDiscoveredToLedger = useCallback(
    (domainData: DiscoveredDomainData) => {
      setWatchlist((prev) => {
        const exists = prev.some((w) => w.domain === domainData.domain);
        if (exists) {
          return prev.filter((w) => w.domain !== domainData.domain);
        }
        const tldRec = TLD_MAP[domainData.tld];
        const liveQuotes = livePricesByTld[domainData.tld]?.quotes;
        const merged = tldRec ? mergeLiveQuotes(tldRec.quotes, liveQuotes) : [];
        const bestReg =
          merged.length > 0
            ? getCheapestFromQuotes(merged, 'reg').regPrice
            : domainData.estimatedRegPrice;
        const bestRenew =
          merged.length > 0
            ? getCheapestFromQuotes(merged, 'renew').renewPrice
            : domainData.estimatedRenewPrice;
        const mappedStatus: WatchlistItem['lastStatus'] =
          domainData.status === 'taken' ? 'registered' : 'available';

        const newEntry: WatchlistItem = {
          id: `${domainData.domain}-${Date.now()}`,
          domain: domainData.domain,
          tld: domainData.tld,
          targetMaxRegPrice: bestReg,
          targetMaxRenewPrice: bestRenew,
          notifyOnDrop: mappedStatus === 'registered',
          notifyOnPriceDrop: true,
          lastStatus: mappedStatus,
          lastCheckedAt: new Date().toISOString(),
          lastRegistrar: domainData.registrar,
          lastExpiresAt: domainData.expiresAt,
          addedAt: new Date().toISOString(),
        };
        return [newEntry, ...prev];
      });
    },
    [livePricesByTld]
  );

  const handleAddManualWatchlist = async (domain: string, targetPrice: number) => {
    const normalized = domain.trim().toLowerCase();
    const res = await fetch('/api/check-domain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: normalized }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Invalid domain name.');
    }

    const typed = data as DomainSearchResponse;
    const primary = typed.results[0];
    if (!primary) {
      throw new Error('No availability response returned.');
    }

    setWatchlist((prev) => {
      const filtered = prev.filter((w) => w.domain !== primary.domain);
      const tldRec = TLD_MAP[primary.tld];
      const bestReg = tldRec ? getCheapestQuote(tldRec, 'reg').regPrice : targetPrice;
      const item: WatchlistItem = {
        id: `${primary.domain}-${Date.now()}`,
        domain: primary.domain,
        tld: primary.tld,
        targetMaxRegPrice: bestReg,
        targetMaxRenewPrice: targetPrice,
        notifyOnDrop: primary.status === 'registered',
        notifyOnPriceDrop: true,
        lastStatus: primary.status,
        lastCheckedAt: new Date().toISOString(),
        lastRegistrar: primary.registrar,
        lastExpiresAt: primary.expiresAt,
        addedAt: new Date().toISOString(),
      };
      return [item, ...filtered];
    });
  };

  const handleRefreshWatchlist = async () => {
    if (watchlist.length === 0) return;
    setRefreshingWatchlist(true);
    try {
      const updated = await Promise.all(
        watchlist.map(async (entry) => {
          try {
            const res = await fetch('/api/check-domain', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ query: entry.domain, tlds: [entry.tld] }),
            });
            if (!res.ok) return entry;
            const data = (await res.json()) as DomainSearchResponse;
            const match = data.results[0];
            if (!match) return entry;
            return {
              ...entry,
              lastStatus: match.status,
              lastCheckedAt: new Date().toISOString(),
              lastRegistrar: match.registrar ?? entry.lastRegistrar,
              lastExpiresAt: match.expiresAt ?? entry.lastExpiresAt,
            };
          } catch {
            return entry;
          }
        })
      );
      setWatchlist(updated);
    } finally {
      setRefreshingWatchlist(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <TopBar
        watchlistCount={watchlist.length}
        activePage={activePage}
        activeIntelligenceTab={intelligenceTab}
        onJumpToSection={scrollToSection}
        onOpenIntelligence={openIntelligencePage}
        onOpenTrackAction={() => {
          scrollToSection('watchlist');
          setTimeout(() => {
            document.getElementById('watchlist-domain-input')?.focus();
          }, 350);
        }}
      />

      {/* Workspace Sub-Toolbar */}
      <div className="border-b border-slate-200/80 bg-white dark:border-slate-800/80 dark:bg-slate-950">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-4 py-2 sm:px-6">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{TLD_DATA.length} Extensions</span>
            <span aria-hidden="true">·</span>
            <span>{REGISTRARS.length} Registrars</span>
            <span aria-hidden="true">·</span>
            <span>5 Comparison Engines</span>
            <span aria-hidden="true">·</span>
            <span>2018–2026 Renewal History</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                activePage === 'intelligence'
                  ? scrollToSection('search')
                  : openIntelligencePage(intelligenceTab)
              }
              className="md:hidden inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-blue-600 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-blue-400 dark:hover:bg-slate-800"
            >
              {activePage === 'intelligence' ? 'Ledger Home' : 'Domain Intelligence'}
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {darkMode ? (
                <>
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Container (Dedicated Page Switch: Ledger vs Domain Intelligence) */}
      {activePage === 'intelligence' ? (
        <main className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
          <DomainIntelligenceSuite
            activeTab={intelligenceTab}
            onTabChange={(nextTab) => {
              setIntelligenceTab(nextTab);
              const nextHash = `#/intelligence/${nextTab}`;
              if (window.location.hash !== nextHash) {
                window.history.replaceState(null, '', nextHash);
              }
            }}
            onBackToLedger={() => scrollToSection('search')}
            onOpenWatchlist={() => scrollToSection('watchlist')}
            watchlistCount={watchlist.length}
            onAddToLedger={handleAddDiscoveredToLedger}
            isDomainInLedger={(domain) => watchlist.some((w) => w.domain === domain)}
          />
        </main>
      ) : (
        <main className="mx-auto max-w-[1200px] space-y-12 px-4 py-8 sm:px-6">
        <DomainSearchPanel
          queryInput={queryInput}
          onQueryInputChange={setQueryInput}
          onSearch={runDomainSearch}
          loading={loading}
          error={searchError}
          searchResult={searchResult}
          selectedDomain={selectedDomain}
          livePricesByTld={livePricesByTld}
          livePricesLoadingTld={livePricesLoadingTld}
          aiPricesByDomain={aiPricesByDomain}
          aiPricesLoadingDomain={aiPricesLoadingDomain}
          aiPricesError={aiPricesError}
          autoAiOnSearch={autoAiOnSearch}
          aiTaskType={aiTaskType}
          onAiTaskTypeChange={(nextTask) => {
            setAiTaskType(nextTask);
            const activeItem = searchResult?.results.find((r) => r.domain === selectedDomain);
            if (activeItem?.status === 'available' && aiPricesByDomain[`${nextTask}:${selectedDomain}`]) {
              setAiPricesByDomain((prev) => ({
                ...prev,
                [selectedDomain]: prev[`${nextTask}:${selectedDomain}`],
              }));
            }
          }}
          onToggleAutoAiOnSearch={() => setAutoAiOnSearch((prev) => !prev)}
          onRunAiLiveCheck={runAiLiveCheck}
          onDismissAiError={() => setAiPricesError(null)}
          onRefreshLivePrices={(tld) => fetchLivePricesForTld(tld, true)}
          onSelectDomain={(domain, tld) => {
            setSelectedDomain(domain);
            if (TLD_MAP[tld]) {
              setSelectedHistoryTld(tld);
            }
            void fetchLivePricesForTld(tld);
          }}
          onTrackDomain={handleTrackFromSearch}
          isDomainTracked={(domain) => watchlist.some((w) => w.domain === domain)}
          onInspectHistory={(tld) => {
            setSelectedHistoryTld(tld);
            scrollToSection('history');
          }}
        />

        <TldDirectoryTable
          selectedHistoryTld={selectedHistoryTld}
          livePricesByTld={livePricesByTld}
          onSelectTldForHistory={(tld) => {
            setSelectedHistoryTld(tld);
            scrollToSection('history');
          }}
          onSearchWithTld={(tld) => {
            const label = searchResult?.label || 'brandname';
            const nextQuery = `${label}${tld}`;
            setQueryInput(nextQuery);
            runDomainSearch(nextQuery);
            scrollToSection('search');
          }}
        />

        <HistoricalCostChart
          selectedTld={selectedHistoryTld}
          onSelectTld={(tld) => setSelectedHistoryTld(tld)}
        />

        <WatchlistPanel
          items={watchlist}
          livePricesByTld={livePricesByTld}
          onAddManual={handleAddManualWatchlist}
          onRemove={(id) => setWatchlist((prev) => prev.filter((item) => item.id !== id))}
          onUpdateTarget={(id, targetPrice) =>
            setWatchlist((prev) =>
              prev.map((item) =>
                item.id === id ? { ...item, targetMaxRenewPrice: targetPrice } : item
              )
            )
          }
          onRefreshAll={handleRefreshWatchlist}
          refreshing={refreshingWatchlist}
          onSelectForSearch={(domain) => {
            setQueryInput(domain);
            runDomainSearch(domain);
            scrollToSection('search');
          }}
        />
        </main>
      )}

      <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:text-slate-400">
          <span>DomainLedger · Registrar Pricing &amp; Historical Cost Intelligence</span>
          <span>Live availability checked via IANA RDAP &amp; Authoritative WHOIS</span>
        </div>
      </footer>
    </div>
  );
}
