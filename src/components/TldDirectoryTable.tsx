import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Search, TrendingUp } from 'lucide-react';
import {
  REGISTRAR_MAP,
  TLD_DATA,
  TldCategory,
  getBestTcoFromQuotes,
  getCheapestFromQuotes,
  getHistoricalRenewalChangePct,
  mergeLiveQuotes,
} from '../data/domainData';
import type { LiveTldPricesResponse } from '../types';

interface TldDirectoryTableProps {
  selectedHistoryTld: string;
  livePricesByTld?: Record<string, LiveTldPricesResponse>;
  onSelectTldForHistory: (tld: string) => void;
  onSearchWithTld: (tld: string) => void;
}

type SortKey = 'tld' | 'reg' | 'renew' | 'transfer' | 'tco5' | 'wholesale' | 'trend';

const CATEGORIES: Array<'All' | TldCategory> = [
  'All',
  'Popular',
  'Tech & AI',
  'Country',
  'Creative',
  'Budget',
];

export const TldDirectoryTable: React.FC<TldDirectoryTableProps> = ({
  selectedHistoryTld,
  livePricesByTld,
  onSelectTldForHistory,
  onSearchWithTld,
}) => {
  const [filterText, setFilterText] = useState('');
  const [category, setCategory] = useState<'All' | TldCategory>('All');
  const [onlyFreeWhois, setOnlyFreeWhois] = useState(false);
  const [onlyLowRenewalSpread, setOnlyLowRenewalSpread] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('tco5');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const rows = useMemo(() => {
    const query = filterText.trim().toLowerCase();

    const mapped = TLD_DATA.map((record) => {
      const mergedQuotes = mergeLiveQuotes(
        record.quotes,
        livePricesByTld?.[record.tld]?.quotes
      );
      const cheapestReg = getCheapestFromQuotes(mergedQuotes, 'reg');
      const cheapestRenew = getCheapestFromQuotes(mergedQuotes, 'renew');
      const cheapestTransfer = getCheapestFromQuotes(mergedQuotes, 'transfer');
      const best5Yr = getBestTcoFromQuotes(mergedQuotes, 5);
      const trendPct = getHistoricalRenewalChangePct(record);
      const hasFreeWhois = mergedQuotes.some((q) => q.whoisPrivacy);
      const spreadRatio = cheapestRenew.renewPrice / Math.max(cheapestReg.regPrice, 0.01);

      return {
        record,
        cheapestReg,
        cheapestRenew,
        cheapestTransfer,
        best5Yr,
        trendPct,
        hasFreeWhois,
        spreadRatio,
      };
    });

    const filtered = mapped.filter((row) => {
      if (category !== 'All' && row.record.category !== category) return false;
      if (onlyFreeWhois && !row.hasFreeWhois) return false;
      if (onlyLowRenewalSpread && row.spreadRatio > 1.75) return false;
      if (query) {
        const matchesTld = row.record.tld.toLowerCase().includes(query);
        const matchesRegistry = row.record.registry.toLowerCase().includes(query);
        const matchesDesc = row.record.description.toLowerCase().includes(query);
        if (!matchesTld && !matchesRegistry && !matchesDesc) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'tld':
          cmp = a.record.tld.localeCompare(b.record.tld);
          break;
        case 'reg':
          cmp = a.cheapestReg.regPrice - b.cheapestReg.regPrice;
          break;
        case 'renew':
          cmp = a.cheapestRenew.renewPrice - b.cheapestRenew.renewPrice;
          break;
        case 'transfer':
          cmp = a.cheapestTransfer.transferPrice - b.cheapestTransfer.transferPrice;
          break;
        case 'tco5':
          cmp = a.best5Yr.tco - b.best5Yr.tco;
          break;
        case 'wholesale':
          cmp = a.record.wholesale2026 - b.record.wholesale2026;
          break;
        case 'trend':
          cmp = a.trendPct - b.trendPct;
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return filtered;
  }, [category, filterText, onlyFreeWhois, onlyLowRenewalSpread, sortDir, sortKey]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="h-3 w-3 text-slate-400" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-blue-600 dark:text-blue-400" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3 w-3 text-blue-600 dark:text-blue-400" aria-hidden="true" />
    );
  };

  return (
    <section
      id="directory"
      aria-labelledby="directory-heading"
      className="border-t border-slate-200 pt-10 dark:border-slate-800"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            All-Extension Pricing Matrix · {TLD_DATA.length} Tracked TLDs
          </p>
          <h2
            id="directory-heading"
            className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50"
          >
            TLD Registration, Renewal &amp; Transfer Directory
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter .com, Verisign..."
              aria-label="Filter TLD directory"
              className="w-48 rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <button
            type="button"
            onClick={() => setOnlyFreeWhois((v) => !v)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              onlyFreeWhois
                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            Free WHOIS
          </button>

          <button
            type="button"
            onClick={() => setOnlyLowRenewalSpread((v) => !v)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              onlyLowRenewalSpread
                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            No Promo Bait
          </button>
        </div>
      </div>

      {/* Category Segmented Tabs */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter extensions by category"
          className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900"
        >
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              onClick={() => setCategory(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                category === cat
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
          Showing {rows.length} of {TLD_DATA.length} extensions
        </span>
      </div>

      {/* Dense Data Table */}
      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[820px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
              <th className="px-4 py-3">
                <button
                  type="button"
                  onClick={() => handleSort('tld')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>Extension</span>
                  {renderSortIcon('tld')}
                </button>
              </th>
              <th className="px-4 py-3">Registry</th>
              <th className="px-4 py-3 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('reg')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>Cheapest Reg</span>
                  {renderSortIcon('reg')}
                </button>
              </th>
              <th className="px-4 py-3 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('renew')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>Cheapest Renew</span>
                  {renderSortIcon('renew')}
                </button>
              </th>
              <th className="px-4 py-3 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('transfer')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>Transfer</span>
                  {renderSortIcon('transfer')}
                </button>
              </th>
              <th className="px-4 py-3 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('tco5')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>Best 5-Yr TCO</span>
                  {renderSortIcon('tco5')}
                </button>
              </th>
              <th className="px-4 py-3 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('wholesale')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>Wholesale</span>
                  {renderSortIcon('wholesale')}
                </button>
              </th>
              <th className="px-4 py-3 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('trend')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>2018–26 Δ</span>
                  {renderSortIcon('trend')}
                </button>
              </th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  No domain extensions match your current filter.
                  <button
                    type="button"
                    onClick={() => {
                      setFilterText('');
                      setCategory('All');
                      setOnlyFreeWhois(false);
                      setOnlyLowRenewalSpread(false);
                    }}
                    className="ml-2 font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Reset filters
                  </button>
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const isHistorySelected = row.record.tld === selectedHistoryTld;
                return (
                  <tr
                    key={row.record.tld}
                    onClick={() => onSelectTldForHistory(row.record.tld)}
                    className={`cursor-pointer transition-colors ${
                      isHistorySelected
                        ? 'bg-blue-50/50 dark:bg-blue-950/25'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-sm font-bold text-slate-900 dark:text-slate-50">
                          {row.record.tld}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {row.record.category}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                      {row.record.registry}
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="font-mono text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        ${row.cheapestReg.regPrice.toFixed(2)}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {REGISTRAR_MAP[row.cheapestReg.registrarId]?.shortName}
                      </div>
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        ${row.cheapestRenew.renewPrice.toFixed(2)}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {REGISTRAR_MAP[row.cheapestRenew.registrarId]?.shortName}
                      </div>
                    </td>

                    <td className="px-4 py-3 text-right font-mono text-sm tabular-nums text-slate-700 dark:text-slate-300">
                      ${row.cheapestTransfer.transferPrice.toFixed(2)}
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        ${row.best5Yr.tco.toFixed(2)}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {REGISTRAR_MAP[row.best5Yr.quote.registrarId]?.shortName}
                      </div>
                    </td>

                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                      ${row.record.wholesale2026.toFixed(2)}
                    </td>

                    <td className="px-4 py-3 text-right">
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          row.trendPct >= 25
                            ? 'text-amber-700 dark:text-amber-400'
                            : row.trendPct <= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {row.trendPct > 0 ? '+' : ''}
                        {row.trendPct}%
                      </span>
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div
                        className="inline-flex items-center justify-end gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectTldForHistory(row.record.tld)}
                          title={`View ${row.record.tld} price history`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          <TrendingUp className="h-3 w-3" aria-hidden="true" />
                          <span>History</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSearchWithTld(row.record.tld)}
                          className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
                        >
                          Compare
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
