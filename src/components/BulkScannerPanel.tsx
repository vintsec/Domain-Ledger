import React, { useState } from 'react';
import {
  Layers,
  Search,
  Download,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ArrowRight,
  Trash2
} from 'lucide-react';
import type { DomainAvailabilityItem } from '../types';

interface BulkScannerPanelProps {
  onSelectDomainForSearch: (domain: string) => void;
  initialDomains?: string;
}

const SAMPLE_DOMAINS = [
  'vintech.io',
  'cloudledger.ai',
  'payvault.dev',
  'cryptotax.tech',
  'aiagent.app',
  'solardao.xyz',
  'neuralsync.co',
  'datametric.net'
].join('\n');

export const BulkScannerPanel: React.FC<BulkScannerPanelProps> = ({
  onSelectDomainForSearch,
  initialDomains,
}) => {
  const [inputContent, setInputContent] = useState(initialDomains || SAMPLE_DOMAINS);

  React.useEffect(() => {
    if (initialDomains) {
      setInputContent(initialDomains);
    }
  }, [initialDomains]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<DomainAvailabilityItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'available' | 'taken' | 'unknown'>('all');

  const rawLines = inputContent
    .split(/[\n,\r\s;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  const domainCount = Math.min(100, rawLines.length);

  const handleClear = () => {
    setInputContent('');
    setResults([]);
    setError(null);
    setFilter('all');
  };

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rawLines.length === 0) {
      setError('Please enter at least one domain name or keyword.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/bulk-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domains: rawLines,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to complete bulk availability scan.');
      }

      if (data && Array.isArray(data.results)) {
        setResults(data.results);
      } else {
        throw new Error('Unexpected response format from bulk availability service.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleExportCsv = () => {
    if (results.length === 0) return;
    const header = 'Domain,Status,Source,Registrar,ExpiresAt,LatencyMs\n';
    const rows = results
      .map(
        (r) =>
          `"${r.domain}","${r.status}","${r.source}","${r.registrar || ''}","${r.expiresAt || ''}",${r.latencyMs}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `domainledger_bulk_scan_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredResults = results.filter((item) => {
    if (filter === 'available') return item.status === 'available';
    if (filter === 'taken') return item.status === 'registered';
    if (filter === 'unknown') return item.status === 'unknown';
    return true;
  });

  const availableCount = results.filter((r) => r.status === 'available').length;
  const takenCount = results.filter((r) => r.status === 'registered').length;
  const unknownCount = results.filter((r) => r.status === 'unknown').length;

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Input Form Card */}
      <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white via-slate-50/50 to-emerald-50/30 p-6 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-900/90 dark:to-emerald-950/20 sm:p-8">
        <div className="space-y-2 mb-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 border border-emerald-500/20 dark:text-emerald-400">
            <Layers className="h-3.5 w-3.5" />
            <span>Batch Processing Engine</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
            Bulk Domain Availability Scanner
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Paste a list of up to 100 domain names or keywords separated by newlines, commas, or spaces. Check live RDAP availability and perform direct click-to-search verification instantly.
          </p>
        </div>

        <form onSubmit={handleScan} className="space-y-6">
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Domains or Keywords List ({domainCount} / 100 loaded)
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </button>
              </div>
            </div>
            <textarea
              rows={6}
              value={inputContent}
              onChange={(e) => setInputContent(e.target.value)}
              placeholder="Enter domain names here (e.g. vintech.io, cloudledger.ai)..."
              className="w-full rounded-xl border border-slate-200 bg-white p-4 font-mono text-xs text-slate-900 placeholder-slate-400 shadow-2xs focus:border-emerald-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 leading-relaxed"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-4">
            <button
              type="submit"
              disabled={loading || domainCount === 0}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-xs font-semibold text-white shadow-md transition-all hover:bg-emerald-500 disabled:opacity-50"
            >
              <Search className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? `Scanning ${domainCount} Domains...` : `Scan ${domainCount} Domains`}</span>
            </button>
          </div>
        </form>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Results Section */}
      {results.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Scan Results ({results.length})
              </h2>
              <div className="flex items-center gap-1.5 ml-3">
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    filter === 'all'
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700'
                  }`}
                >
                  All ({results.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilter('available')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    filter === 'available'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60'
                  }`}
                >
                  Available ({availableCount})
                </button>
                <button
                  type="button"
                  onClick={() => setFilter('taken')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    filter === 'taken'
                      ? 'bg-amber-600 text-white'
                      : 'bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60'
                  }`}
                >
                  Taken ({takenCount})
                </button>
                {unknownCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setFilter('unknown')}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      filter === 'unknown'
                        ? 'bg-slate-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    Unknown ({unknownCount})
                  </button>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    <th className="py-3 px-4">Domain Name</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Registry Source</th>
                    <th className="py-3 px-4">Registrar / Expiry</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                  {filteredResults.map((item) => {
                    const isAvail = item.status === 'available';
                    const isTaken = item.status === 'registered';

                    return (
                      <tr
                        key={item.domain}
                        onClick={() => onSelectDomainForSearch(item.domain)}
                        className="group transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/50 cursor-pointer"
                      >
                        <td className="py-3 px-4 font-mono font-bold text-slate-900 group-hover:text-emerald-600 dark:text-slate-100 dark:group-hover:text-emerald-400">
                          {item.domain}
                        </td>
                        <td className="py-3 px-4">
                          {isAvail ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-500/20 dark:text-emerald-300">
                              <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                              <span>Available</span>
                            </span>
                          ) : isTaken ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 border border-amber-500/20 dark:text-amber-300">
                              <XCircle className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                              <span>Taken</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 border border-slate-500/20 dark:text-slate-300">
                              <HelpCircle className="h-3 w-3" />
                              <span>Unknown</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-500 dark:text-slate-400">
                          {item.source} ({item.latencyMs}ms)
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                          {isTaken ? (
                            <span className="truncate max-w-[200px] block">
                              {item.registrar || 'Registered'} {item.expiresAt ? `· ${item.expiresAt}` : ''}
                            </span>
                          ) : (
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium">Ready to register</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectDomainForSearch(item.domain);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors dark:bg-indigo-950/60 dark:text-indigo-400 dark:group-hover:bg-indigo-600 dark:group-hover:text-white"
                          >
                            <span>Verify &amp; Price</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
