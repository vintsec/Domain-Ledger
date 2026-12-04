import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw, CheckCircle2, XCircle, Activity, Server, Clock, AlertTriangle, ShieldCheck, Zap } from 'lucide-react';

interface ProviderTestResult {
  provider: string;
  model: string;
  ok: boolean;
  status: number;
  latencyMs: number;
  error?: string;
}

interface TestReport {
  ok: boolean;
  timestamp: string;
  results: ProviderTestResult[];
}

interface AiHealthDashboardProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AiHealthDashboard: React.FC<AiHealthDashboardProps> = ({ isOpen, onClose }) => {
  const [report, setReport] = useState<TestReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'operational' | 'errors'>('all');

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ai-test-providers');
      const data = await res.json();
      if (!res.ok) {
        throw new Error((data as { error?: string })?.error || 'Failed to run provider tests.');
      }
      setReport(data as TestReport);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      void fetchReport();
    }
  }, [isOpen, fetchReport]);

  if (!isOpen) return null;

  const results = report?.results || [];
  const workingCount = results.filter((r) => r.ok).length;
  const errorCount = results.filter((r) => !r.ok).length;
  const avgLatency = results.length > 0 
    ? Math.round(results.reduce((acc, r) => acc + r.latencyMs, 0) / results.length) 
    : 0;

  const filteredResults = results.filter((r) => {
    if (filter === 'operational') return r.ok;
    if (filter === 'errors') return !r.ok;
    return true;
  });

  const getErrorAdvice = (r: ProviderTestResult): string => {
    const errStr = (r.error || '').toLowerCase();
    if (r.status === 404 || errStr.includes('not found') || errStr.includes('does not exist')) {
      return 'Model name mismatch or deprecated. Update model ID in backend config.';
    }
    if (r.status === 402 || errStr.includes('billing') || errStr.includes('subscription')) {
      return 'API billing / subscription required for this tier. Add funds or switch to free model.';
    }
    if (r.status === 401 || errStr.includes('unauthorized') || errStr.includes('api key')) {
      return 'Invalid or missing API key for this provider in Wrangler secrets / environment.';
    }
    if (r.status === 405 || errStr.includes('method not allowed')) {
      return 'Incorrect gateway routing path suffix for this provider.';
    }
    return 'Check provider status page or verify API credentials.';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-md animate-fade-in">
      <div className="relative flex max-h-[92vh] w-full max-w-5xl flex-col rounded-2xl border border-slate-700/80 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-indigo-500/10 p-2.5 text-indigo-400 border border-indigo-500/20">
              <Activity className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-100">AI Gateway & Provider Health Dashboard</h2>
              <p className="text-xs text-slate-400">Live health diagnostic status across all configured fallback & BYOK providers</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void fetchReport()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Run Diagnostics</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors"
            >
              <XCircle className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Stats Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-800 bg-slate-800/40 p-4">
              <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
                <span>Total Providers</span>
                <Server className="h-4 w-4 text-indigo-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-100">{results.length}</p>
            </div>
            <div className="rounded-xl border border-emerald-900/50 bg-emerald-950/20 p-4">
              <div className="flex items-center justify-between text-emerald-400 text-xs font-medium">
                <span>Operational (Good)</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-emerald-300">{workingCount}</p>
            </div>
            <div className="rounded-xl border border-rose-900/50 bg-rose-950/20 p-4">
              <div className="flex items-center justify-between text-rose-400 text-xs font-medium">
                <span>Errors / Inactive</span>
                <AlertTriangle className="h-4 w-4 text-rose-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-rose-300">{errorCount}</p>
            </div>
            <div className="rounded-xl border border-indigo-900/50 bg-indigo-950/20 p-4">
              <div className="flex items-center justify-between text-indigo-400 text-xs font-medium">
                <span>Avg Latency</span>
                <Clock className="h-4 w-4 text-indigo-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-indigo-300">{avgLatency}ms</p>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
              <span>Filter Status:</span>
              <div className="inline-flex rounded-lg bg-slate-800 p-0.5 border border-slate-700">
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className={`rounded-md px-3 py-1 transition-colors ${filter === 'all' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  All ({results.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilter('operational')}
                  className={`rounded-md px-3 py-1 transition-colors ${filter === 'operational' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  Good / Operational ({workingCount})
                </button>
                <button
                  type="button"
                  onClick={() => setFilter('errors')}
                  className={`rounded-md px-3 py-1 transition-colors ${filter === 'errors' ? 'bg-rose-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  Errors ({errorCount})
                </button>
              </div>
            </div>
            {workingCount > 0 && (
              <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium bg-emerald-500/10 px-3 py-1 rounded-lg border border-emerald-500/20">
                <ShieldCheck className="h-4 w-4" />
                <span>Fallback chain active & routing successfully</span>
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-rose-800/80 bg-rose-950/40 p-4 text-sm text-rose-200">
              {error}
            </div>
          )}

          {loading && !report && (
            <div className="py-20 text-center text-slate-400">
              <RefreshCw className="mx-auto h-8 w-8 animate-spin text-indigo-400 mb-3" />
              <p>Testing live API endpoints across all providers...</p>
            </div>
          )}

          {/* Providers Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredResults.map((r) => {
              const advice = getErrorAdvice(r);
              return (
                <div
                  key={`${r.provider}-${r.model}`}
                  className={`rounded-xl border p-4 transition-all flex flex-col justify-between ${
                    r.ok
                      ? 'border-emerald-800/60 bg-emerald-950/10 hover:border-emerald-700'
                      : 'border-rose-900/60 bg-rose-950/10 hover:border-rose-800'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          {r.ok ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                          ) : (
                            <XCircle className="h-4 w-4 text-rose-400 shrink-0" />
                          )}
                          <h3 className="font-semibold text-slate-100 text-sm">{r.provider}</h3>
                        </div>
                        <p className="font-mono text-xs text-slate-400 pl-6">{r.model}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ${
                            r.ok
                              ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                              : 'bg-rose-500/10 text-rose-300 border border-rose-500/20'
                          }`}
                        >
                          HTTP {r.status}
                        </span>
                      </div>
                    </div>

                    {r.error && (
                      <div className="mt-3 rounded-lg bg-slate-950/90 p-3 font-mono text-[11px] text-rose-300 border border-rose-900/40 overflow-x-auto max-h-28 leading-relaxed">
                        <span className="text-rose-400 font-bold block mb-1">Error Response:</span>
                        {r.error}
                      </div>
                    )}

                    {!r.ok && advice && (
                      <div className="mt-2.5 rounded-lg bg-amber-950/20 p-2.5 text-xs text-amber-300 border border-amber-900/40 flex items-start gap-2">
                        <Zap className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold">Recommendation:</span> {advice}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs text-slate-400">
                    <span className="flex items-center gap-1 font-mono">
                      <Clock className="h-3 w-3 text-slate-500" />
                      {r.latencyMs}ms latency
                    </span>
                    <span className={r.ok ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                      {r.ok ? 'Operational (Good)' : 'Error / Failed'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {!loading && filteredResults.length === 0 && (
            <div className="py-16 text-center text-slate-400">
              <p>No providers match the selected filter.</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-800 bg-slate-900/90 px-6 py-4 flex items-center justify-between text-xs text-slate-400">
          <span>{report ? `Last tested at ${new Date(report.timestamp).toLocaleTimeString()}` : 'Ready to test'}</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-500 transition-colors"
          >
            Close Dashboard
          </button>
        </div>
      </div>
    </div>
  );
};
