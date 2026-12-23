import React, { useEffect, useState } from 'react';
import { ExternalLink, FileSearch, X } from 'lucide-react';
import { ExpiryLifecycleBadge, type ExpiryData } from './ExpiryLifecycleBadge';

interface WhoisModalProps {
  domain: string | null;
  onClose: () => void;
}

interface WhoisRecordResponse {
  domain: string;
  source: 'RDAP' | 'WHOIS';
  status: string;
  registrar?: string;
  registeredAt?: string;
  expiresAt?: string;
  nameservers: string[];
  rdapStatuses: string[];
  whoIsUrl: string;
  rawText: string;
}

export const WhoisModal: React.FC<WhoisModalProps> = ({ domain, onClose }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<WhoisRecordResponse | null>(null);
  const [expiryData, setExpiryData] = useState<ExpiryData | null>(null);

  useEffect(() => {
    if (!domain) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setData(null);
    setExpiryData(null);

    Promise.all([
      fetch(`/api/whois?domain=${encodeURIComponent(domain)}`).then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error || 'Failed to fetch WHOIS record.');
        return json as WhoisRecordResponse;
      }),
      fetch(`/api/expiry?domain=${encodeURIComponent(domain)}`).then(async (res) => {
        const json = await res.json();
        return json as ExpiryData;
      }).catch(() => null),
    ])
      .then(([whoisRes, expiryRes]) => {
        if (!cancelled) {
          setData(whoisRes);
          if (expiryRes) setExpiryData(expiryRes);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to fetch WHOIS.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [domain]);

  useEffect(() => {
    if (!domain) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [domain, onClose]);

  if (!domain) return null;

  const fallbackWhoIsUrl = `https://who.is/whois/${encodeURIComponent(domain)}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="whois-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <FileSearch className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <div>
              <h2
                id="whois-modal-title"
                className="font-mono text-base font-bold text-slate-900 dark:text-slate-50"
              >
                {domain}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Authoritative Registry WHOIS / RDAP Record & Drop-Lifecycle
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={data?.whoIsUrl || fallbackWhoIsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <span>Verify on Who.is</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close WHOIS modal"
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5">
          {loading && (
            <div className="space-y-3 py-6">
              <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-40 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/60" />
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </div>
          )}

          {data && (
            <div className="space-y-4">
              {/* Expiry & Lifecycle Intelligence */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
                <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Domain Expiry & Drop-Lifecycle Intelligence
                </div>
                <ExpiryLifecycleBadge data={expiryData || undefined} isLoading={loading} />
              </div>

              <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-950/40">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Status</dt>
                  <dd className="mt-1 font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {data.status}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Source</dt>
                  <dd className="mt-1 font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {data.source}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Registrar</dt>
                  <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                    {data.registrar || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Expires</dt>
                  <dd className="mt-1 font-mono text-slate-900 dark:text-slate-100">
                    {data.expiresAt || '—'}
                  </dd>
                </div>
              </dl>

              {data.nameservers.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Nameservers
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-2 font-mono text-xs text-slate-600 dark:text-slate-400">
                    {data.nameservers.map((ns) => (
                      <span key={ns}>{ns}</span>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="mb-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Raw Registry Response
                </div>
                <pre className="max-h-72 overflow-auto rounded-lg border border-slate-200 bg-slate-950 p-3.5 font-mono text-[11px] leading-relaxed text-slate-200 dark:border-slate-800">
                  {data.rawText}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
