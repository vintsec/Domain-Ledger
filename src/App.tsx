import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Clock, Layers, Moon, Sparkles, Sun, Tag } from 'lucide-react';
import { TopBar } from './components/TopBar';
import { DomainSearchPanel } from './components/DomainSearchPanel';
import { TldDirectoryTable } from './components/TldDirectoryTable';
import { HistoricalCostChart } from './components/HistoricalCostChart';
import { WatchlistPanel } from './components/WatchlistPanel';
import { InstantSearchTab } from './components/domain-intelligence/InstantSearchTab';
import { DomainResearchDrawer } from './components/domain-intelligence/DomainResearchDrawer';
import { DomainResearchPage } from './components/domain-intelligence/DomainResearchPage';
import { AiNameStudioPage } from './components/domain-intelligence/AiNameStudioPage';
import { AiSuggestionsPanel } from './components/AiSuggestionsPanel';
import { AiDomainFinderPanel } from './components/AiDomainFinderPanel';
import { BulkScannerPanel } from './components/BulkScannerPanel';
import { HowItWorksPanel } from './components/HowItWorksPanel';
import { DomainTriageAgentPanel } from './components/DomainTriageAgentPanel';
import { AdvancedTriageAgentPanel } from './components/AdvancedTriageAgentPanel';
import { BoardyVaultPanel } from './components/BoardyVaultPanel';
import {
  ProductPageLayout,
  StandalonePlaceholderCard,
} from './components/domain-intelligence/ProductPageLayout';
import {
  VALID_PRODUCT_PATHS,
  type AppRoutePath,
  type ProductRoutePath,
} from './components/domain-intelligence/ProductsMegaMenu';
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
      const val = localStorage.getItem(THEME_STORAGE_KEY);
      if (val === 'light') return false;
      return true; // Default dark mode on fresh load
    } catch {
      return true;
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

  const parsePathnameRoute = useCallback((): AppRoutePath => {
    const rawPath = window.location.pathname.replace(/\/+$/, '') || '/';
    if (VALID_PRODUCT_PATHS.has(rawPath)) {
      return rawPath as ProductRoutePath;
    }
    return '/';
  }, []);

  const [currentPath, setCurrentPath] = useState<AppRoutePath>(parsePathnameRoute);
  const [standaloneSearchQuery, setStandaloneSearchQuery] = useState('northstar');
  const [researchDrawerOpen, setResearchDrawerOpen] = useState(false);
  const [researchDrawerDomain, setResearchDrawerDomain] = useState('');
  const [bulkScannerInitialDomains, setBulkScannerInitialDomains] = useState<string | null>(null);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(parsePathnameRoute());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [parsePathnameRoute]);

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

  const navigateTo = useCallback((path: AppRoutePath) => {
    if (window.location.pathname !== path) {
      window.history.pushState(null, '', path);
    }
    setCurrentPath(path);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const scrollToSection = (sectionId: string) => {
    if (currentPath !== '/') {
      navigateTo('/');
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
      return;
    }
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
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
        currentPath={currentPath}
        watchlistCount={watchlist.length}
        onNavigate={navigateTo}
        onOpenTrackAction={() => {
          navigateTo('/watchlist');
          setTimeout(() => {
            document.getElementById('watchlist-domain-input')?.focus();
          }, 120);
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

      {/* Dedicated Standalone Product Pages vs Preserved Home Page (/) */}
      {currentPath !== '/' ? (
        <main className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
          {currentPath === '/search' && (
            <ProductPageLayout
              title="Domain Search"
              subtitle="Type any brand or keyword to check live RDAP/WHOIS availability across TLDs, compare registrar rates, and add winners to your ledger."
              categoryLabel="TLDCheap · Live Availability"
              watchlistCount={watchlist.length}
              onNavigateHome={() => navigateTo('/')}
              onNavigateWatchlist={() => navigateTo('/watchlist')}
            >
              <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
                <InstantSearchTab
                  key={`search-${standaloneSearchQuery}`}
                  initialQuery={standaloneSearchQuery}
                  onAddToLedger={handleAddDiscoveredToLedger}
                  isDomainInLedger={(domain) => watchlist.some((w) => w.domain === domain)}
                  onInspectDomain={(item) => {
                    setResearchDrawerDomain(item.domain);
                    setResearchDrawerOpen(true);
                  }}
                />
              </div>
            </ProductPageLayout>
          )}

          {currentPath === '/domain-extensions' && (
            <ProductPageLayout
              title="Domain Extensions"
              subtitle="Customize and compare .com, .ai, .io, .app, .dev, and niche extensions side by side with instant availability and renewal estimates."
              categoryLabel="TLDCheap · Multi-TLD Matrix"
              watchlistCount={watchlist.length}
              onNavigateHome={() => navigateTo('/')}
              onNavigateWatchlist={() => navigateTo('/watchlist')}
            >
              <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
                <InstantSearchTab
                  initialQuery={standaloneSearchQuery}
                  defaultShowTldCustomizer
                  onAddToLedger={handleAddDiscoveredToLedger}
                  isDomainInLedger={(domain) => watchlist.some((w) => w.domain === domain)}
                  onInspectDomain={(item) => {
                    setResearchDrawerDomain(item.domain);
                    setResearchDrawerOpen(true);
                  }}
                />
              </div>
            </ProductPageLayout>
          )}

          {currentPath === '/tld-directory' && (
            <ProductPageLayout
              title="TLD Directory"
              subtitle="Browse 42+ domain extensions and compare first-year registration, renewal, and transfer pricing across top registrars."
              categoryLabel="TLDCheap · Pricing Directory"
              watchlistCount={watchlist.length}
              onNavigateHome={() => navigateTo('/')}
              onNavigateWatchlist={() => navigateTo('/watchlist')}
            >
              <TldDirectoryTable
                selectedHistoryTld={selectedHistoryTld}
                livePricesByTld={livePricesByTld}
                onSelectTldForHistory={(tld) => {
                  setSelectedHistoryTld(tld);
                  navigateTo('/price-history');
                }}
                onSearchWithTld={(tld) => {
                  const label = searchResult?.label || 'brandname';
                  setStandaloneSearchQuery(`${label}${tld}`);
                  navigateTo('/search');
                }}
              />
            </ProductPageLayout>
          )}

          {currentPath === '/price-history' && (
            <ProductPageLayout
              title="Price History"
              subtitle="Track 2018–2026 wholesale, registration, and renewal cost trends across major domain registries."
              categoryLabel="TLDCheap · Historical Analytics"
              watchlistCount={watchlist.length}
              onNavigateHome={() => navigateTo('/')}
              onNavigateWatchlist={() => navigateTo('/watchlist')}
            >
              <HistoricalCostChart
                selectedTld={selectedHistoryTld}
                onSelectTld={(tld) => setSelectedHistoryTld(tld)}
              />
            </ProductPageLayout>
          )}

          {currentPath === '/watchlist' && (
            <ProductPageLayout
              title="Watchlist & Ledger"
              subtitle="Monitor saved domains, re-check live RDAP availability, and track renewal price targets across your portfolio."
              categoryLabel="TLDCheap · Portfolio Tracker"
              watchlistCount={watchlist.length}
              hideWatchlistShortcut
              onNavigateHome={() => navigateTo('/')}
              onNavigateWatchlist={() => navigateTo('/watchlist')}
            >
              <WatchlistPanel
                items={watchlist}
                livePricesByTld={livePricesByTld}
                onAddManual={handleAddManualWatchlist}
                onRemove={(id) =>
                  setWatchlist((prev) => prev.filter((item) => item.id !== id))
                }
                onUpdateTarget={(id, targetPrice) =>
                  setWatchlist((prev) =>
                    prev.map((item) =>
                      item.id === id
                        ? { ...item, targetMaxRenewPrice: targetPrice }
                        : item
                    )
                  )
                }
                onRefreshAll={handleRefreshWatchlist}
                refreshing={refreshingWatchlist}
                onSelectForSearch={(domain) => {
                  setQueryInput(domain);
                  runDomainSearch(domain);
                  navigateTo('/');
                }}
              />
            </ProductPageLayout>
          )}

          {currentPath === '/domain-research' && (
            <ProductPageLayout
              title="Domain Research"
              subtitle="Inspect live RDAP and WHOIS records, registration age, nameservers, and external brand safety archives."
              categoryLabel="TLDCheap · Due Diligence"
              watchlistCount={watchlist.length}
              onNavigateHome={() => navigateTo('/')}
              onNavigateWatchlist={() => navigateTo('/watchlist')}
            >
              <DomainResearchPage
                onAddToLedger={handleAddDiscoveredToLedger}
                isDomainInLedger={(domain) => watchlist.some((w) => w.domain === domain)}
              />
            </ProductPageLayout>
          )}

          {currentPath === '/ai-name-studio' && (
            <ProductPageLayout
              title="AI Name Studio"
              subtitle="Generate brandable domain candidates, evaluate brandability, and compare TLD strategies via Cloudflare AI Gateway."
              categoryLabel="TLDCheap · Brand Discovery"
              watchlistCount={watchlist.length}
              onNavigateHome={() => navigateTo('/')}
              onNavigateWatchlist={() => navigateTo('/watchlist')}
            >
              <AiNameStudioPage
                onAddToLedger={handleAddDiscoveredToLedger}
                isDomainInLedger={(domain) => watchlist.some((w) => w.domain === domain)}
                onInspectDomain={(domain) => {
                  setResearchDrawerDomain(domain);
                  setResearchDrawerOpen(true);
                }}
              />
            </ProductPageLayout>
          )}

          {currentPath === '/ai-suggestions' && (
            <ProductPageLayout
              title="AI Domain Suggestions"
              subtitle="Generate 18 brandable name ideas instantly with Namelix-style style filters, brandability scoring, and 1-click availability checking."
              categoryLabel="TLDCheap · Brand Generation"
              watchlistCount={watchlist.length}
              onNavigateHome={() => navigateTo('/')}
              onNavigateWatchlist={() => navigateTo('/watchlist')}
            >
              <AiSuggestionsPanel
                watchlistDomains={watchlist.map((w) => w.domain)}
                onSelectDomainForSearch={(slug, suggestedTlds) => {
                  const primaryTld = suggestedTlds[0] || '.com';
                  const fullDomain = `${slug}${primaryTld}`;
                  setQueryInput(fullDomain);
                  runDomainSearch(fullDomain);
                  navigateTo('/');
                }}
              />
            </ProductPageLayout>
          )}

          {currentPath === '/ai-domain-finder' && (
            <ProductPageLayout
              title="AI Domain Finder"
              subtitle="Submit business ideas or project descriptions for AI semantic search and instant multi-TLD availability routing."
              categoryLabel="TLDCheap · Semantic Discovery"
              watchlistCount={watchlist.length}
              onNavigateHome={() => navigateTo('/')}
              onNavigateWatchlist={() => navigateTo('/watchlist')}
            >
              <AiDomainFinderPanel
                onSelectDomainForSearch={(domain) => {
                  setQueryInput(domain);
                  runDomainSearch(domain);
                  navigateTo('/');
                }}
              />
            </ProductPageLayout>
          )}

          {currentPath === '/bulk-scanner' && (
            <ProductPageLayout
              title="Bulk Scanner"
              subtitle="Paste a list or upload a CSV to check availability, 5-year renewal TCO, and registrar pricing in bulk."
              categoryLabel="TLDCheap · Batch Processing"
              watchlistCount={watchlist.length}
              onNavigateHome={() => navigateTo('/')}
              onNavigateWatchlist={() => navigateTo('/watchlist')}
            >
              <BulkScannerPanel
                initialDomains={bulkScannerInitialDomains ?? undefined}
                onSelectDomainForSearch={(domain) => {
                  setQueryInput(domain);
                  runDomainSearch(domain);
                  navigateTo('/');
                }}
              />
            </ProductPageLayout>
          )}

          {currentPath === '/domain-triage-agent' && (
            <ProductPageLayout
              title="Domain Triage Agent"
              subtitle="Score, filter & queue domains for approval through a multi-signal review pipeline."
              categoryLabel="TLDCheap · Strategic Triage"
              watchlistCount={watchlist.length}
              onNavigateHome={() => navigateTo('/')}
              onNavigateWatchlist={() => navigateTo('/watchlist')}
            >
              <DomainTriageAgentPanel
                onSelectDomainForSearch={(domain) => {
                  setQueryInput(domain);
                  runDomainSearch(domain);
                  navigateTo('/');
                }}
                onSendToBulkScanner={(domains) => {
                  setBulkScannerInitialDomains(domains.join('\n'));
                  navigateTo('/bulk-scanner');
                }}
                onAddToWatchlist={(domain, tld, estReg, estRenew, status) => {
                  handleAddDiscoveredToLedger({
                    domain,
                    tld,
                    estimatedRegPrice: estReg ?? 12,
                    estimatedRenewPrice: estRenew ?? 12,
                    status: status === 'available' ? 'available' : 'taken',
                    source: 'RDAP',
                  });
                }}
                isDomainInWatchlist={(domain) => watchlist.some((w) => w.domain === domain)}
              />
            </ProductPageLayout>
          )}

          {currentPath === '/advanced-triage-agent' && (
            <ProductPageLayout
              title="Advanced Triage Agent"
              subtitle="Multi-agent scoring, adversarial debate, radio test audits & moat micro-tools."
              categoryLabel="TLDCheap · Consensus Engine"
              watchlistCount={watchlist.length}
              onNavigateHome={() => navigateTo('/')}
              onNavigateWatchlist={() => navigateTo('/watchlist')}
            >
              <AdvancedTriageAgentPanel
                onSelectDomainForSearch={(domain) => {
                  setQueryInput(domain);
                  runDomainSearch(domain);
                  navigateTo('/');
                }}
                onSendToBulkScanner={(domains) => {
                  setBulkScannerInitialDomains(domains.join('\n'));
                  navigateTo('/bulk-scanner');
                }}
                onAddToWatchlist={(domain, tld, estReg, estRenew, status) => {
                  handleAddDiscoveredToLedger({
                    domain,
                    tld,
                    estimatedRegPrice: estReg ?? 12,
                    estimatedRenewPrice: estRenew ?? 12,
                    status: status === 'available' ? 'available' : 'taken',
                    source: 'RDAP',
                  });
                }}
                isDomainInWatchlist={(domain) => watchlist.some((w) => w.domain === domain)}
              />
            </ProductPageLayout>
          )}

          {currentPath === '/boardy-vault' && (
            <ProductPageLayout
              title="Domain Vault & Boardy"
              subtitle="Save domains, build briefs & connect to Boardy for warm introductions."
              categoryLabel="TLDCheap · Portfolio & Liquidity"
              watchlistCount={watchlist.length}
              onNavigateHome={() => navigateTo('/')}
              onNavigateWatchlist={() => navigateTo('/watchlist')}
            >
              <BoardyVaultPanel
                onSelectDomainForSearch={(domain) => {
                  setQueryInput(domain);
                  runDomainSearch(domain);
                  navigateTo('/');
                }}
              />
            </ProductPageLayout>
          )}

          {currentPath === '/how-it-works' && (
            <ProductPageLayout
              title="How It Works"
              subtitle="Discover, scan, compare and save domains using live RDAP checks, multi-registrar pricing, and AI intelligence."
              categoryLabel="TLDCheap · Guide"
              watchlistCount={watchlist.length}
              onNavigateHome={() => navigateTo('/')}
              onNavigateWatchlist={() => navigateTo('/watchlist')}
            >
              <HowItWorksPanel
                onNavigateRoute={(path) => navigateTo(path as any)}
                onNavigateHome={() => navigateTo('/')}
              />
            </ProductPageLayout>
          )}

          {currentPath === '/premium-domains' && (
            <ProductPageLayout
              title="Premium Domains"
              subtitle="Browse buy-now aftermarket inventory, brokerage listings, and valuation multiples across top marketplaces."
              categoryLabel="TLDCheap · Aftermarket"
              watchlistCount={watchlist.length}
              onNavigateHome={() => navigateTo('/')}
              onNavigateWatchlist={() => navigateTo('/watchlist')}
            >
              <StandalonePlaceholderCard
                icon={<Tag className="h-5 w-5 text-amber-600 dark:text-amber-400" aria-hidden="true" />}
                title="Premium & Aftermarket Inventory"
                description="Track verified aftermarket buy-now listings from Afternic and Sedo alongside standard renewal cost projections and 1-click watchlist tracking."
                onNavigateProduct={navigateTo}
              />
            </ProductPageLayout>
          )}

          {currentPath === '/expired-domains' && (
            <ProductPageLayout
              title="Expired Domains"
              subtitle="Monitor pending-delete drop lists, backorder windows, and auction closing schedules."
              categoryLabel="TLDCheap · Expiring Radar"
              watchlistCount={watchlist.length}
              onNavigateHome={() => navigateTo('/')}
              onNavigateWatchlist={() => navigateTo('/watchlist')}
            >
              <StandalonePlaceholderCard
                icon={<Clock className="h-5 w-5 text-rose-600 dark:text-rose-400" aria-hidden="true" />}
                title="Expiring Domains Radar"
                description="Catch high-value domains as they enter redemption and pending-delete phases, filter by domain age and TLD, and set drop alerts directly in your ledger."
                onNavigateProduct={navigateTo}
              />
            </ProductPageLayout>
          )}

          {currentPath === '/market-demand' && (
            <ProductPageLayout
              title="Market Demand (DotDB)"
              subtitle="Check exact-match keyword saturation across registered TLDs and active live websites before buying."
              categoryLabel="TLDCheap · Demand Intelligence"
              watchlistCount={watchlist.length}
              onNavigateHome={() => navigateTo('/')}
              onNavigateWatchlist={() => navigateTo('/watchlist')}
            >
              <StandalonePlaceholderCard
                icon={<Activity className="h-5 w-5 text-slate-600 dark:text-slate-300" aria-hidden="true" />}
                title="Market Demand & TLD Saturation"
                description="Measure how many extensions have registered a keyword, inspect active site adoption ratios, and gauge brand demand across TLDs before committing to a purchase."
                onNavigateProduct={navigateTo}
              />
            </ProductPageLayout>
          )}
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

      <DomainResearchDrawer
        open={researchDrawerOpen}
        initialDomain={researchDrawerDomain}
        onClose={() => setResearchDrawerOpen(false)}
        onAddToLedger={handleAddDiscoveredToLedger}
        isDomainInLedger={(domain) => watchlist.some((w) => w.domain === domain)}
      />

      <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:text-slate-400">
          <span>TLDCheap · Registrar Pricing &amp; Historical Cost Intelligence</span>
          <span>Live availability checked via IANA RDAP &amp; Authoritative WHOIS</span>
        </div>
      </footer>
    </div>
  );
}
