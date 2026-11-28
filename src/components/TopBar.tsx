import React from 'react';

interface TopBarProps {
  watchlistCount: number;
  onJumpToSection: (sectionId: string) => void;
  onOpenTrackAction: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  watchlistCount,
  onJumpToSection,
  onOpenTrackAction,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        <a
          href="#search"
          onClick={(e) => {
            e.preventDefault();
            onJumpToSection('search');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-50"
        >
          DomainLedger
        </a>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
        >
          <a
            href="#search"
            onClick={(e) => {
              e.preventDefault();
              onJumpToSection('search');
            }}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 dark:hover:text-white"
          >
            Search
          </a>
          <a
            href="#directory"
            onClick={(e) => {
              e.preventDefault();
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
              onJumpToSection('watchlist');
            }}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 dark:hover:text-white"
          >
            Watchlist ({watchlistCount})
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenTrackAction}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            Track Domain
          </button>
        </div>
      </div>
    </header>
  );
};
