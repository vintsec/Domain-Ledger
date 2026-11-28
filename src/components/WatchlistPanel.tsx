import React, { useState } from 'react';
import { Bell, CheckCircle2, ExternalLink, Plus, RefreshCw, Trash2, XCircle } from 'lucide-react';
import { TLD_MAP, getCheapestFromQuotes, mergeLiveQuotes } from '../data/domainData';
import { LiveTldPricesResponse, WatchlistItem } from '../types';

interface WatchlistPanelProps {
  items: WatchlistItem[];
  livePricesByTld?: Record<string, LiveTldPricesResponse>;
  onAddManual: (domain: string, targetPrice: number) => Promise<void>;
  onRemove: (id: string) => void;
  onUpdateTarget: (id: string, targetPrice: number) => void;
  onRefreshAll: () => Promise<void>;
  refreshing: boolean;
  onSelectForSearch: (domain: string) => void;
}

export const WatchlistPanel: React.FC<WatchlistPanelProps> = ({
  items,
  livePricesByTld,
  onAddManual,
  onRemove,
  onUpdateTarget,
  onRefreshAll,
  refreshing,
  onSelectForSearch,
}) => {
  const [newDomain, setNewDomain] = useState('');
  const [newTarget, setNewTarget] = useState('15.00');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newDomain.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('.')) {
      setFormError('Enter a full domain name with extension (e.g., mybrand.com).');
      return;
    }
    const parsedTarget = Number(newTarget);
    if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
      setFormError('Target price must be a positive dollar amount.');
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      await onAddManual(cleaned, parsedTarget);
      setNewDomain('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to add domain.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="watchlist"
      aria-labelledby="watchlist-heading"
      className="border-t border-slate-200 pt-10 pb-12 dark:border-slate-800"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Drop &amp; Renewal Alert Watchlist · Saved Locally
          </p>
          <h2
            id="watchlist-heading"
            className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50"
          >
            Tracked Domains &amp; Price Alerts
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={refreshing || items.length === 0}
            onClick={onRefreshAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{refreshing ? 'Re-checking RDAP...' : 'Re-check All Statuses'}</span>
          </button>
        </div>
      </div>

      {/* Add Domain Alert Form */}
      <form
        onSubmit={handleAdd}
        className="mt-5 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-end dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex-1">
          <label
            htmlFor="watchlist-domain-input"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Domain to track
          </label>
          <input
            id="watchlist-domain-input"
            type="text"
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
            placeholder="e.g., studioframe.io"
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div className="w-full sm:w-44">
          <label
            htmlFor="watchlist-target-input"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Target Max Renewal ($/yr)
          </label>
          <input
            id="watchlist-target-input"
            type="number"
            step="0.5"
            min="1"
            value={newTarget}
            onChange={(e) => setNewTarget(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{submitting ? 'Checking...' : 'Add Alert'}</span>
        </button>
      </form>

      {formError && (
        <p className="mt-2 text-xs font-medium text-red-600 dark:text-red-400">{formError}</p>
      )}

      {/* Watchlist Table / Empty State */}
      {items.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
          <Bell className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
          <h3 className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            No domains in your watchlist yet
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            Search any domain above and click &ldquo;Track Price&rdquo; or add a domain here to monitor availability drops and renewal targets.
          </p>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[740px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                <th className="px-4 py-3">Domain</th>
                <th className="px-4 py-3">Live Status</th>
                <th className="px-4 py-3 text-right">Current Best Reg</th>
                <th className="px-4 py-3 text-right">Current Best Renew</th>
                <th className="px-4 py-3 text-right">Target Renew Max</th>
                <th className="px-4 py-3">Alert State</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {items.map((item) => {
                const tldRec = TLD_MAP[item.tld];
                const merged = tldRec
                  ? mergeLiveQuotes(tldRec.quotes, livePricesByTld?.[item.tld]?.quotes)
                  : [];
                const bestReg = merged.length > 0 ? getCheapestFromQuotes(merged, 'reg').regPrice : null;
                const bestRenew = merged.length > 0 ? getCheapestFromQuotes(merged, 'renew').renewPrice : null;
                const priceMet = bestRenew !== null && bestRenew <= item.targetMaxRenewPrice;

                return (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onSelectForSearch(item.domain)}
                        className="font-mono text-sm font-semibold text-slate-900 hover:text-blue-600 hover:underline dark:text-slate-100 dark:hover:text-blue-400"
                      >
                        {item.domain}
                      </button>
                      {item.lastRegistrar && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.lastRegistrar}
                          {item.lastExpiresAt ? ` · Exp ${item.lastExpiresAt}` : ''}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      {item.lastStatus === 'available' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Available</span>
                        </span>
                      ) : item.lastStatus === 'registered' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Registered</span>
                        </span>
                      ) : (
                        <span className="text-xs text-amber-600 dark:text-amber-400">Unverified</span>
                      )}
                    </td>

                    <td className="px-4 py-3 text-right font-mono text-sm tabular-nums text-slate-900 dark:text-slate-100">
                      {item.lastStatus === 'registered' ? (
                        <span className="font-sans text-xs font-normal text-slate-400 dark:text-slate-500">
                          Taken
                        </span>
                      ) : bestReg !== null ? (
                        `$${bestReg.toFixed(2)}`
                      ) : (
                        '—'
                      )}
                    </td>

                    <td className="px-4 py-3 text-right font-mono text-sm tabular-nums text-slate-900 dark:text-slate-100">
                      {bestRenew !== null ? `$${bestRenew.toFixed(2)}` : '—'}
                    </td>

                    <td className="px-4 py-3 text-right">
                      <input
                        type="number"
                        step="0.5"
                        min="1"
                        aria-label={`Target renewal price for ${item.domain}`}
                        value={item.targetMaxRenewPrice}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          if (Number.isFinite(val) && val > 0) {
                            onUpdateTarget(item.id, val);
                          }
                        }}
                        className="w-24 rounded-md border border-slate-200 bg-white px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </td>

                    <td className="px-4 py-3 text-xs">
                      {item.lastStatus === 'available' && priceMet ? (
                        <span className="font-medium text-emerald-700 dark:text-emerald-400">
                          Available &amp; under target
                        </span>
                      ) : item.lastStatus === 'available' ? (
                        <span className="font-medium text-blue-700 dark:text-blue-400">
                          Available (above target)
                        </span>
                      ) : priceMet ? (
                        <span className="text-slate-600 dark:text-slate-300">
                          Watching for domain drop
                        </span>
                      ) : (
                        <span className="text-amber-700 dark:text-amber-400">
                          Monitoring drop &amp; price
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <a
                          href={`https://who.is/whois/${encodeURIComponent(item.domain)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Verify ${item.domain} on Who.is`}
                          aria-label={`Verify ${item.domain} on Who.is`}
                          className="inline-flex items-center justify-center rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                        <button
                          type="button"
                          onClick={() => onRemove(item.id)}
                          aria-label={`Remove ${item.domain} from watchlist`}
                          className="inline-flex items-center justify-center rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
