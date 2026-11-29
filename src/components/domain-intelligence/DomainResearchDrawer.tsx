import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ExternalLink,
  Globe,
  Loader2,
  Plus,
  Search,
  Shield,
  X,
} from 'lucide-react';
import {
  buildRegistrarQuotesForDomain,
  normalizeDomainQuery,
  type DiscoveredDomainData,
} from '../../services/domainApi';

interface WhoisApiResponse {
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

interface DomainResearchDrawerProps {
  open: boolean;
  initialDomain?: string;
  onClose: () => void;
  onAddToLedger: (domainData: DiscoveredDomainData) => void;
  isDomainInLedger: (domain: string) => boolean;
}

export const DomainResearchDrawer: React.FC<DomainResearchDrawerProps> = ({
  open,
  initialDomain = '',
  onClose,
  onAddToLedger,
  isDomainInLedger,
}) => {
  const [domainInput, setDomainInput] = useState(initialDomain);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [record, setRecord] = useState<WhoisApiResponse | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const runResearch = useCallback(async (raw: string) => {
    const cleaned = raw
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0]
      .trim();

    if (!cleaned || !cleaned.includes('.')) {
      setError('Enter a full domain with extension (e.g., northstar.io).');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/whois?domain=${encodeURIComponent(cleaned)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Unable to inspect WHOIS/RDAP record.');
        setRecord(null);
        return;
      }
      setRecord(data as WhoisApiResponse);
    } catch {
      setError('Network error while querying registry WHOIS/RDAP data.');
      setRecord(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;

    if (initialDomain) {
      setDomainInput(initialDomain);
      void runResearch(initialDomain);
    } else {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open, initialDomain, runResearch]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeDomain = record?.domain || domainInput.trim().toLowerCase();
  const parsed = normalizeDomainQuery(activeDomain);
  const tld = parsed.explicitTld || '.com';
  const tracked = Boolean(activeDomain && isDomainInLedger(activeDomain));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runResearch(domainInput);
  };

  const handleToggleLedger = () => {
    if (!activeDomain || !activeDomain.includes('.')) return;
    const quotes = buildRegistrarQuotesForDomain(activeDomain, tld);
    const minReg = Math.min(...quotes.map((q) => q.regPrice));
    const minRenew = Math.min(...quotes.map((q) => q.renewPrice));
    const isAvail = record?.status === 'available';

    onAddToLedger({
      domain: activeDomain,
      tld,
      status: isAvail ? 'available' : 'taken',
      estimatedRegPrice: minReg,
      estimatedRenewPrice: minRenew,
      registrar: record?.registrar,
      expiresAt: record?.expiresAt,
      source: record?.source === 'WHOIS' ? 'WHOIS' : 'RDAP',
    });
  };

  const domainAgeYears = (() => {
    if (!record?.registeredAt) return null;
    const createdMs = new Date(record.registeredAt).getTime();
    if (!Number.isFinite(createdMs)) return null;
    const diffYears = (Date.now() - createdMs) / (365.25 * 24 * 60 * 60 * 1000);
    return diffYears >= 0 ? diffYears.toFixed(1) : null;
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="domain-research-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Domain Intelligence · Research Drawer
            </p>
            <h2
              id="domain-research-drawer-title"
              className="mt-0.5 font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50"
            >
              Domain Research &amp; WHOIS Inspector
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close research drawer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Quick Domain Input */}
        <form
          onSubmit={handleSubmit}
          className="border-b border-slate-200 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950/60"
        >
          <label
            htmlFor="research-drawer-input"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Inspect any domain name
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                id="research-drawer-input"
                type="text"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                placeholder="e.g., stripe.com or northstar.io"
                autoComplete="off"
                spellCheck={false}
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              <span>{loading ? 'Inspecting' : 'Inspect'}</span>
            </button>
          </div>
          {error && (
            <p className="mt-2 text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
          )}
        </form>

        {/* Drawer Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {!record && !loading && (
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/50 px-5 py-10 text-center dark:border-slate-700 dark:bg-slate-950/40">
              <Globe className="mx-auto h-5 w-5 text-slate-400" aria-hidden="true" />
              <h3 className="mt-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Enter a domain to inspect its registry record
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Query live IANA RDAP and WHOIS records for registration age, expiry dates, nameservers, and brand safety links.
              </p>
            </div>
          )}

          {loading && !record && (
            <div className="space-y-3" aria-busy="true">
              <div className="h-16 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
              <div className="h-28 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
              <div className="h-36 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
            </div>
          )}

          {record && (
            <>
              {/* Summary Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                <div className="min-w-0">
                  <div className="truncate font-mono text-base font-bold text-slate-900 dark:text-slate-50">
                    {record.domain}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="capitalize font-medium text-slate-800 dark:text-slate-200">
                      {record.status}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Source: {record.source}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {parsed.label.length} chars
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleToggleLedger}
                  className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    tracked
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-400'
                      : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500'
                  }`}
                >
                  {tracked ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>In Ledger</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add to Ledger</span>
                    </>
                  )}
                </button>
              </div>

              {/* Key Registry Facts */}
              <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 p-4 text-xs dark:border-slate-800">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Registrar</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                    {record.registrar || 'Not listed / Available'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Domain Age</dt>
                  <dd className="mt-0.5 font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                    {domainAgeYears ? `${domainAgeYears} yrs` : 'Unregistered / N/A'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Created</dt>
                  <dd className="mt-0.5 font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {record.registeredAt || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Expires</dt>
                  <dd className="mt-0.5 font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {record.expiresAt || '—'}
                  </dd>
                </div>
              </dl>

              {/* Nameservers & Brand Safety Links */}
              {record.nameservers.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Active Nameservers
                  </h3>
                  <ul className="mt-1.5 space-y-1 rounded-lg border border-slate-200 bg-slate-50/50 p-3 font-mono text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300">
                    {record.nameservers.map((ns) => (
                      <li key={ns}>{ns}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <Shield className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>External Brand Safety &amp; History Checks</span>
                </h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  <a
                    href={record.whoIsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <span>Who.is Record</span>
                    <ExternalLink className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  </a>
                  <a
                    href={`https://web.archive.org/web/*/${encodeURIComponent(record.domain)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <span>Wayback History</span>
                    <ExternalLink className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  </a>
                  <a
                    href={`https://tmsearch.uspto.gov/search/search-information`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <span>USPTO Trademark</span>
                    <ExternalLink className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  </a>
                </div>
              </div>

              {/* Raw RDAP / WHOIS Payload */}
              <div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Raw {record.source} Excerpt
                </h3>
                <pre className="mt-1.5 max-h-56 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-700 whitespace-pre-wrap break-all dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                  {record.rawText}
                </pre>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
