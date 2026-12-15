import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  ChevronDown,
  Clock,
  Globe,
  Grid2x2,
  Layers,
  Microscope,
  Search,
  Sparkles,
  Table2,
  Tag,
  TrendingUp,
} from 'lucide-react';

export type ProductRoutePath =
  | '/search'
  | '/tld-directory'
  | '/price-history'
  | '/watchlist'
  | '/ai-name-studio'
  | '/ai-suggestions'
  | '/ai-domain-finder'
  | '/bulk-scanner'
  | '/domain-extensions'
  | '/premium-domains'
  | '/expired-domains'
  | '/domain-research'
  | '/market-demand';

export type AppRoutePath = '/' | ProductRoutePath;

export interface ProductNavItem {
  path: ProductRoutePath;
  column: 'left' | 'right';
  title: string;
  subtitle: string;
  iconBgClass: string;
  icon: React.ReactNode;
  showWatchlistCount?: boolean;
}

export const PRODUCT_NAV_ITEMS: readonly ProductNavItem[] = [
  // Left Column (Core Ledger + Discovery Tools)
  {
    path: '/search',
    column: 'left',
    title: 'Domain Search',
    subtitle: 'Type a name, see live availability across TLDs',
    iconBgClass:
      'border-blue-200/80 bg-blue-50 text-blue-600 dark:border-blue-900/60 dark:bg-blue-950/60 dark:text-blue-400',
    icon: <Search className="h-4 w-4" aria-hidden="true" />,
  },
  {
    path: '/tld-directory',
    column: 'left',
    title: 'TLD Directory',
    subtitle: 'Browse 42+ extensions and compare registrar pricing',
    iconBgClass:
      'border-cyan-200/80 bg-cyan-50 text-cyan-700 dark:border-cyan-900/60 dark:bg-cyan-950/60 dark:text-cyan-400',
    icon: <Table2 className="h-4 w-4" aria-hidden="true" />,
  },
  {
    path: '/price-history',
    column: 'left',
    title: 'Price History',
    subtitle: 'Track 2018–2026 registration and renewal trends',
    iconBgClass:
      'border-violet-200/80 bg-violet-50 text-violet-600 dark:border-violet-900/60 dark:bg-violet-950/60 dark:text-violet-400',
    icon: <TrendingUp className="h-4 w-4" aria-hidden="true" />,
  },
  {
    path: '/watchlist',
    column: 'left',
    title: 'Watchlist',
    subtitle: 'Monitor your saved domains and ledger entries',
    iconBgClass:
      'border-emerald-200/80 bg-emerald-50 text-emerald-600 dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-400',
    icon: <Bell className="h-4 w-4" aria-hidden="true" />,
    showWatchlistCount: true,
  },
  {
    path: '/ai-name-studio',
    column: 'left',
    title: 'AI Name Studio',
    subtitle: 'Turn any phrase into brandable domain ideas',
    iconBgClass:
      'border-indigo-200/80 bg-indigo-50 text-indigo-600 dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-400',
    icon: <Sparkles className="h-4 w-4" aria-hidden="true" />,
  },
  {
    path: '/ai-suggestions',
    column: 'left',
    title: 'AI Domain Suggestions',
    subtitle: 'Namelix-style brandable name generator',
    iconBgClass:
      'border-purple-200/80 bg-purple-50 text-purple-600 dark:border-purple-900/60 dark:bg-purple-950/60 dark:text-purple-400',
    icon: <Sparkles className="h-4 w-4" aria-hidden="true" />,
  },
  {
    path: '/ai-domain-finder',
    column: 'left',
    title: 'AI Domain Finder',
    subtitle: 'Submit business ideas for AI semantic search',
    iconBgClass:
      'border-blue-200/80 bg-blue-50 text-blue-600 dark:border-blue-900/60 dark:bg-blue-950/60 dark:text-blue-400',
    icon: <Globe className="h-4 w-4" aria-hidden="true" />,
  },
  {
    path: '/bulk-scanner',
    column: 'left',
    title: 'Bulk Scanner',
    subtitle: 'Paste a list or CSV, check hundreds at once',
    iconBgClass:
      'border-lime-200/80 bg-lime-50 text-lime-700 dark:border-lime-900/60 dark:bg-lime-950/60 dark:text-lime-400',
    icon: <Layers className="h-4 w-4" aria-hidden="true" />,
  },
  // Right Column (Specialized Intelligence Tools)
  {
    path: '/domain-extensions',
    column: 'right',
    title: 'Domain Extensions',
    subtitle: 'Compare .com, .ai, .io, and niche TLDs',
    iconBgClass:
      'border-teal-200/80 bg-teal-50 text-teal-600 dark:border-teal-900/60 dark:bg-teal-950/60 dark:text-teal-400',
    icon: <Grid2x2 className="h-4 w-4" aria-hidden="true" />,
  },
  {
    path: '/premium-domains',
    column: 'right',
    title: 'Premium Domains',
    subtitle: 'Browse aftermarket names listed for sale',
    iconBgClass:
      'border-amber-200/80 bg-amber-50 text-amber-600 dark:border-amber-900/60 dark:bg-amber-950/60 dark:text-amber-400',
    icon: <Tag className="h-4 w-4" aria-hidden="true" />,
  },
  {
    path: '/expired-domains',
    column: 'right',
    title: 'Expired Domains',
    subtitle: 'Catch high-value names as they drop',
    iconBgClass:
      'border-rose-200/80 bg-rose-50 text-rose-600 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-400',
    icon: <Clock className="h-4 w-4" aria-hidden="true" />,
  },
  {
    path: '/domain-research',
    column: 'right',
    title: 'Domain Research',
    subtitle: 'Inspect value, WHOIS history, and brand safety',
    iconBgClass:
      'border-sky-200/80 bg-sky-50 text-sky-600 dark:border-sky-900/60 dark:bg-sky-950/60 dark:text-sky-400',
    icon: <Microscope className="h-4 w-4" aria-hidden="true" />,
  },
  {
    path: '/market-demand',
    column: 'right',
    title: 'Market Demand (DotDB)',
    subtitle: 'Check registered TLD saturation & active sites',
    iconBgClass:
      'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
    icon: <Activity className="h-4 w-4" aria-hidden="true" />,
  },
];

export const VALID_PRODUCT_PATHS = new Set<string>(
  PRODUCT_NAV_ITEMS.map((item) => item.path)
);

const FOOTER_REGISTRARS = ['Spaceship', 'Namecheap', 'Dynadot', 'GoDaddy'] as const;

interface ProductsMegaMenuProps {
  currentPath: AppRoutePath;
  watchlistCount: number;
  onNavigate: (path: ProductRoutePath) => void;
}

export const ProductsMegaMenu: React.FC<ProductsMegaMenuProps> = ({
  currentPath,
  watchlistCount,
  onNavigate,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const itemRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const hoverCloseTimerRef = useRef<number | null>(null);

  const leftItems = PRODUCT_NAV_ITEMS.filter((item) => item.column === 'left');
  const rightItems = PRODUCT_NAV_ITEMS.filter((item) => item.column === 'right');
  const orderedItems = [...leftItems, ...rightItems];
  const isProductActive = currentPath !== '/';

  const cancelHoverClose = () => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  };

  const scheduleHoverClose = () => {
    cancelHoverClose();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 140);
  };

  useEffect(() => {
    return () => cancelHoverClose();
  }, []);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleSelect = (
    event: React.MouseEvent<HTMLAnchorElement>,
    path: ProductRoutePath
  ) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    cancelHoverClose();
    setOpen(false);
    onNavigate(path);
  };

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      requestAnimationFrame(() => itemRefs.current[0]?.focus());
    }
  };

  const handleItemKeyDown = (
    event: React.KeyboardEvent<HTMLAnchorElement>,
    index: number
  ) => {
    const total = orderedItems.length;
    const leftCount = leftItems.length;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      itemRefs.current[(index + 1) % total]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      itemRefs.current[(index - 1 + total) % total]?.focus();
    } else if (event.key === 'ArrowRight' && index < leftCount) {
      event.preventDefault();
      const target = Math.min(leftCount + index, total - 1);
      itemRefs.current[target]?.focus();
    } else if (event.key === 'ArrowLeft' && index >= leftCount) {
      event.preventDefault();
      itemRefs.current[index - leftCount]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      itemRefs.current[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      itemRefs.current[total - 1]?.focus();
    }
  };

  const renderDesktopItem = (item: ProductNavItem, flatIndex: number) => {
    const isCurrent = currentPath === item.path;
    return (
      <a
        key={item.path}
        ref={(el) => {
          itemRefs.current[flatIndex] = el;
        }}
        href={item.path}
        role="menuitem"
        onClick={(e) => handleSelect(e, item.path)}
        onKeyDown={(e) => handleItemKeyDown(e, flatIndex)}
        className={`group flex w-full items-start gap-3 rounded-lg p-2.5 text-left transition-colors focus:outline-none ${
          isCurrent
            ? 'bg-slate-100 dark:bg-slate-800/90'
            : 'hover:bg-slate-50 focus:bg-slate-50 dark:hover:bg-slate-800/70 dark:focus:bg-slate-800/70'
        }`}
      >
        <span
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${item.iconBgClass}`}
        >
          {item.icon}
        </span>
        <span className="min-w-0">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 group-hover:text-blue-600 dark:text-slate-100 dark:group-hover:text-blue-400">
            <span>{item.title}</span>
            {item.showWatchlistCount && (
              <span className="font-mono text-[11px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
                ({watchlistCount})
              </span>
            )}
          </span>
          <span className="mt-0.5 block truncate text-[11px] text-slate-500 dark:text-slate-400">
            {item.subtitle}
          </span>
        </span>
      </a>
    );
  };

  return (
    <div
      ref={containerRef}
      className="relative"
      onMouseEnter={() => {
        cancelHoverClose();
        setOpen(true);
      }}
      onMouseLeave={scheduleHoverClose}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleTriggerKeyDown}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls="products-mega-menu-panel"
        className={`inline-flex items-center gap-1 text-sm font-medium transition-colors hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 dark:hover:text-white ${
          isProductActive || open
            ? 'text-blue-600 dark:text-blue-400'
            : 'text-slate-600 dark:text-slate-300'
        }`}
      >
        <span>Products</span>
        <ChevronDown
          className={`h-3.5 w-3.5 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id="products-mega-menu-panel"
          role="menu"
          aria-label="DomainLedger Products"
          className="absolute left-1/2 z-50 mt-3 w-[640px] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
        >
          {/* 2-Column Tool Grid */}
          <div className="grid grid-cols-1 gap-x-3 gap-y-1 p-3 sm:grid-cols-2">
            <div className="space-y-1">
              {leftItems.map((item, idx) => renderDesktopItem(item, idx))}
            </div>
            <div className="space-y-1">
              {rightItems.map((item, idx) => renderDesktopItem(item, leftItems.length + idx))}
            </div>
          </div>

          {/* Slim Bottom Status Footer Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-xl border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 text-[11px] dark:border-slate-800 dark:bg-slate-950/60">
            <span className="font-medium text-slate-600 dark:text-slate-400">
              RDAP + DNS Live · Multi-Registrar Compare
            </span>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-500 dark:text-slate-400">Compare registrars:</span>
              {FOOTER_REGISTRARS.map((name) => (
                <span
                  key={name}
                  className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  {name}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface MobileProductsListProps {
  currentPath: AppRoutePath;
  watchlistCount: number;
  onNavigate: (path: ProductRoutePath) => void;
}

export const MobileProductsList: React.FC<MobileProductsListProps> = ({
  currentPath,
  watchlistCount,
  onNavigate,
}) => {
  return (
    <div className="space-y-1">
      {PRODUCT_NAV_ITEMS.map((item) => {
        const isCurrent = currentPath === item.path;
        return (
          <a
            key={item.path}
            href={item.path}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              onNavigate(item.path);
            }}
            className={`flex w-full items-start gap-3 rounded-lg p-2.5 text-left transition-colors ${
              isCurrent
                ? 'bg-slate-100 dark:bg-slate-800/90'
                : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/60'
            }`}
          >
            <span
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${item.iconBgClass}`}
            >
              {item.icon}
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                <span>{item.title}</span>
                {item.showWatchlistCount && (
                  <span className="font-mono text-[11px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
                    ({watchlistCount})
                  </span>
                )}
              </span>
              <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                {item.subtitle}
              </span>
            </span>
          </a>
        );
      })}

      <div className="mt-2.5 border-t border-slate-200/80 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <div>RDAP + DNS Live · Multi-Registrar Compare</div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span>Compare registrars:</span>
          {FOOTER_REGISTRARS.map((name) => (
            <span
              key={name}
              className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              {name}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
