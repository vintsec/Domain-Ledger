import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, Clock, Layers, Search, Sparkles } from 'lucide-react';
import {
  INTELLIGENCE_TABS,
  type IntelligenceTabId,
} from './domain-intelligence/DomainIntelligenceSuite';

interface TopBarProps {
  watchlistCount: number;
  activePage: 'ledger' | 'intelligence';
  activeIntelligenceTab: IntelligenceTabId;
  onJumpToSection: (sectionId: string) => void;
  onOpenIntelligence: (tab?: IntelligenceTabId) => void;
  onOpenTrackAction: () => void;
}

const TOOL_ICONS: Record<IntelligenceTabId, React.ReactNode> = {
  'instant-search': <Search className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />,
  'ai-name-studio': <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />,
  'bulk-scanner': <Layers className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />,
  aftermarket: <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />,
};

export const TopBar: React.FC<TopBarProps> = ({
  watchlistCount,
  activePage,
  activeIntelligenceTab,
  onJumpToSection,
  onOpenIntelligence,
  onOpenTrackAction,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const handleSelectTool = (tab: IntelligenceTabId) => {
    setMenuOpen(false);
    onOpenIntelligence(tab);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        <a
          href="#search"
          onClick={(e) => {
            e.preventDefault();
            setMenuOpen(false);
            onJumpToSection('search');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-50"
        >
          DomainLedger
        </a>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
        >
          <a
            href="#search"
            onClick={(e) => {
              e.preventDefault();
              setMenuOpen(false);
              onJumpToSection('search');
            }}
            className={`hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 dark:hover:text-white ${
              activePage === 'ledger' ? 'text-slate-900 dark:text-white' : ''
            }`}
          >
            Search
          </a>
          <a
            href="#directory"
            onClick={(e) => {
              e.preventDefault();
              setMenuOpen(false);
              onJumpToSection('directory');
            }}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 dark:hover:text-white"
          >
            TLD Directory
          </a>
          <a
            href="#history"
            onClick={(e) => {
              e.preventDefault();
              setMenuOpen(false);
              onJumpToSection('history');
            }}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 dark:hover:text-white"
          >
            Price History
          </a>
          <a
            href="#watchlist"
            onClick={(e) => {
              e.preventDefault();
              setMenuOpen(false);
              onJumpToSection('watchlist');
            }}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 dark:hover:text-white"
          >
            Watchlist ({watchlistCount})
          </a>

          {/* Domain Intelligence Mega-Menu Launcher */}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className={`inline-flex items-center gap-1 transition-colors hover:text-slate-900 whitespace-nowrap shrink-0 dark:hover:text-white ${
                activePage === 'intelligence' || menuOpen
                  ? 'text-blue-600 dark:text-blue-400'
                  : ''
              }`}
            >
              <span>Domain Intelligence</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${menuOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {menuOpen && (
              <div
                role="menu"
                aria-label="Domain Intelligence tools"
                className="absolute right-0 z-50 mt-3 w-[520px] max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {INTELLIGENCE_TABS.map((tool) => {
                    const isCurrent =
                      activePage === 'intelligence' && activeIntelligenceTab === tool.id;
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        role="menuitem"
                        onClick={() => handleSelectTool(tool.id)}
                        className={`flex items-start gap-3 rounded-lg p-2.5 text-left transition-colors ${
                          isCurrent
                            ? 'bg-slate-100 dark:bg-slate-800'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950">
                          {TOOL_ICONS[tool.id]}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {tool.label}
                          </div>
                          <div className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                            {tool.shortDesc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2.5 px-1 text-[11px] dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">
                    Synced with your DomainLedger watchlist
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSelectTool('instant-search')}
                    className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline whitespace-nowrap shrink-0 dark:text-blue-400"
                  >
                    <span>Open Suite Page</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onOpenTrackAction();
            }}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            Track Domain
          </button>
        </div>
      </div>
    </header>
  );
};
