import React from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import type { ProductRoutePath } from './ProductsMegaMenu';

interface ProductPageLayoutProps {
  title: string;
  subtitle: string;
  categoryLabel?: string;
  watchlistCount: number;
  hideWatchlistShortcut?: boolean;
  onNavigateHome: () => void;
  onNavigateWatchlist: () => void;
  children: React.ReactNode;
}

export const ProductPageLayout: React.FC<ProductPageLayoutProps> = ({
  title,
  subtitle,
  categoryLabel = 'DomainLedger Product',
  watchlistCount,
  hideWatchlistShortcut = false,
  onNavigateHome,
  onNavigateWatchlist,
  children,
}) => {
  return (
    <section aria-labelledby="standalone-product-heading" className="pt-2 pb-12">
      {/* Top Breadcrumb / Back Navigation Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a
          href="/"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            onNavigateHome();
          }}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to DomainLedger</span>
        </a>

        {!hideWatchlistShortcut && (
          <a
            href="/watchlist"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              onNavigateWatchlist();
            }}
            className="text-xs font-medium text-slate-600 underline decoration-slate-300 underline-offset-4 transition-colors hover:text-blue-600 hover:decoration-blue-500 whitespace-nowrap shrink-0 dark:text-slate-400 dark:decoration-slate-700 dark:hover:text-blue-400"
          >
            View Watchlist ({watchlistCount})
          </a>
        )}
      </div>

      {/* Focused Page Header */}
      <div className="mt-4 max-w-2xl">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {categoryLabel}
        </p>
        <h1
          id="standalone-product-heading"
          className="mt-1.5 font-display text-3xl font-bold tracking-tight text-slate-900 text-balance sm:text-4xl dark:text-slate-50"
        >
          {title}
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          {subtitle}
        </p>
      </div>

      {/* Standalone Workspace Content */}
      <div className="mt-6">{children}</div>
    </section>
  );
};

interface StandalonePlaceholderCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  onNavigateProduct: (path: ProductRoutePath) => void;
}

export const StandalonePlaceholderCard: React.FC<StandalonePlaceholderCardProps> = ({
  icon,
  title,
  description,
  onNavigateProduct,
}) => (
  <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-10 dark:border-slate-800 dark:bg-slate-900">
    <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/50 px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-950/40">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {icon}
      </div>
      <h2 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </h2>
      <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        {description}
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        <a
          href="/search"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            onNavigateProduct('/search');
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Open Domain Search</span>
        </a>
        <a
          href="/tld-directory"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            onNavigateProduct('/tld-directory');
          }}
          className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Browse TLD Directory
        </a>
      </div>
    </div>
  </div>
);
