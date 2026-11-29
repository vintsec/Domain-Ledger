import React, { useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Layers,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  DiscoveredDomainData,
  DomainAvailabilityResult,
} from '../../services/domainApi';
import { InstantSearchTab } from './InstantSearchTab';

export type IntelligenceTabId =
  | 'instant-search'
  | 'ai-name-studio'
  | 'bulk-scanner'
  | 'aftermarket';

interface DomainIntelligenceSuiteProps {
  activeTab?: IntelligenceTabId;
  onTabChange?: (tab: IntelligenceTabId) => void;
  onBackToLedger?: () => void;
  onOpenWatchlist?: () => void;
  watchlistCount?: number;
  onAddToLedger: (domainData: DiscoveredDomainData) => void;
  isDomainInLedger: (domain: string) => boolean;
  onInspectDomain?: (domain: DomainAvailabilityResult) => void;
  initialQuery?: string;
}

export const INTELLIGENCE_TABS: ReadonlyArray<{
  id: IntelligenceTabId;
  label: string;
  shortDesc: string;
  description: string;
}> = [
  {
    id: 'instant-search',
    label: 'Instant Search',
    shortDesc: 'Type a name, check live availability',
    description: 'Live debounced availability matrix and registrar price comparison',
  },
  {
    id: 'ai-name-studio',
    label: 'AI Name Studio',
    shortDesc: 'Generate brandable domain ideas',
    description: 'Brandable name synthesis, phonetic clustering, and availability scoring',
  },
  {
    id: 'bulk-scanner',
    label: 'Bulk Scanner',
    shortDesc: 'Paste a list, check renewals in batch',
    description: 'Multi-line domain list availability, renewal TCO, and CSV export',
  },
  {
    id: 'aftermarket',
    label: 'Aftermarket & Expiring',
    shortDesc: 'Catch drops & premium listings',
    description: 'Pending-delete drop lists, auction feeds, and brokerage estimates',
  },
];

export const DomainIntelligenceSuite: React.FC<DomainIntelligenceSuiteProps> = ({
  activeTab: controlledTab,
  onTabChange,
  onBackToLedger,
  onOpenWatchlist,
  watchlistCount = 0,
  onAddToLedger,
  isDomainInLedger,
  onInspectDomain,
  initialQuery,
}) => {
  const [internalTab, setInternalTab] = useState<IntelligenceTabId>('instant-search');
  const [inspectedItem, setInspectedItem] = useState<DomainAvailabilityResult | null>(null);

  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (next: IntelligenceTabId) => {
    setInternalTab(next);
    onTabChange?.(next);
  };

  const handleInspect = (item: DomainAvailabilityResult) => {
    setInspectedItem(item);
    onInspectDomain?.(item);
  };

  return (
    <section
      id="intelligence"
      aria-labelledby="intelligence-heading"
      className="pt-2 pb-12"
    >
      {/* Top Breadcrumb / Back Navigation Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {onBackToLedger ? (
          <button
            type="button"
            onClick={onBackToLedger}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:text-slate-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to DomainLedger</span>
          </button>
        ) : (
          <span />
        )}

        {onOpenWatchlist && (
          <button
            type="button"
            onClick={onOpenWatchlist}
            className="text-xs font-medium text-slate-600 underline decoration-slate-300 underline-offset-4 transition-colors hover:text-blue-600 hover:decoration-blue-500 whitespace-nowrap shrink-0 dark:text-slate-400 dark:decoration-slate-700 dark:hover:text-blue-400"
          >
            View Ledger Watchlist ({watchlistCount})
          </button>
        )}
      </div>

      {/* Page Heading */}
      <div className="mt-4 max-w-2xl">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Domain Discovery &amp; Intelligence Suite · Synced with Your Ledger
        </p>
        <h1
          id="intelligence-heading"
          className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 text-balance sm:text-4xl dark:text-slate-50"
        >
          Discover available domains, compare registrar rates, and add to your ledger.
        </h1>
      </div>

      {/* Unified Suite Card */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {/* Segmented Tab Bar */}
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
          <div
            role="tablist"
            aria-label="Domain Intelligence tools"
            className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 dark:bg-slate-950"
          >
            {INTELLIGENCE_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-selected={isActive}
                  aria-controls={`panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            {INTELLIGENCE_TABS.find((t) => t.id === activeTab)?.description}
          </p>
        </div>

        {/* Research Drawer Placeholder Notification (when Inspect is clicked) */}
        {inspectedItem && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs sm:px-5 dark:border-slate-800 dark:bg-slate-950/70">
            <div className="flex flex-wrap items-center gap-2 text-slate-700 dark:text-slate-300">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Research Drawer Preview
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                {inspectedItem.domain}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Deep DNS, trademark &amp; historical WHOIS inspection drawer will connect here.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setInspectedItem(null)}
              aria-label="Dismiss inspection preview"
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dismiss</span>
            </button>
          </div>
        )}

        {/* Active Tab Panel */}
        <div className="p-4 sm:p-6">
          {activeTab === 'instant-search' && (
            <div
              id="panel-instant-search"
              role="tabpanel"
              aria-labelledby="tab-instant-search"
            >
              <InstantSearchTab
                onAddToLedger={onAddToLedger}
                isDomainInLedger={isDomainInLedger}
                onInspectDomain={handleInspect}
                initialQuery={initialQuery}
              />
            </div>
          )}

          {activeTab === 'ai-name-studio' && (
            <PlaceholderTabPanel
              id="panel-ai-name-studio"
              labelledBy="tab-ai-name-studio"
              icon={<Sparkles className="h-5 w-5 text-slate-400" aria-hidden="true" />}
              title="AI Name Studio"
              subtitle="Planned module for generating brandable domain candidates from your product brief, checking availability in batch, and saving winners directly into your ledger."
              onReturnToSearch={() => setActiveTab('instant-search')}
            />
          )}

          {activeTab === 'bulk-scanner' && (
            <PlaceholderTabPanel
              id="panel-bulk-scanner"
              labelledBy="tab-bulk-scanner"
              icon={<Layers className="h-5 w-5 text-slate-400" aria-hidden="true" />}
              title="Bulk Scanner"
              subtitle="Planned module for pasting up to 100 domain names or uploading CSV lists to verify RDAP status, compare 5-year renewal TCO, and batch-add domains to your ledger."
              onReturnToSearch={() => setActiveTab('instant-search')}
            />
          )}

          {activeTab === 'aftermarket' && (
            <PlaceholderTabPanel
              id="panel-aftermarket"
              labelledBy="tab-aftermarket"
              icon={<Clock className="h-5 w-5 text-slate-400" aria-hidden="true" />}
              title="Aftermarket & Expiring"
              subtitle="Planned module for monitoring pending-delete drops, expiring auction feeds, and buy-now aftermarket inventory with target bid alerts."
              onReturnToSearch={() => setActiveTab('instant-search')}
            />
          )}
        </div>
      </div>
    </section>
  );
};

interface PlaceholderTabPanelProps {
  id: string;
  labelledBy: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onReturnToSearch: () => void;
}

const PlaceholderTabPanel: React.FC<PlaceholderTabPanelProps> = ({
  id,
  labelledBy,
  icon,
  title,
  subtitle,
  onReturnToSearch,
}) => (
  <div
    id={id}
    role="tabpanel"
    aria-labelledby={labelledBy}
    className="rounded-lg border border-dashed border-slate-300 bg-slate-50/50 px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-950/40"
  >
    <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      {icon}
    </div>
    <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
      {title}
    </h3>
    <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-slate-500 dark:text-slate-400">
      {subtitle}
    </p>
    <button
      type="button"
      onClick={onReturnToSearch}
      className="mt-5 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
    >
      <Search className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Back to Instant Search</span>
    </button>
  </div>
);
