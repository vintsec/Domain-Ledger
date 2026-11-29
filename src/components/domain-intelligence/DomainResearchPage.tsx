import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  Globe,
  Loader2,
  Plus,
  Search,
  Shield,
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

interface DomainResearchPageProps {
  initialDomain?: string;
  onAddToLedger: (domainData: DiscoveredDomainData) => void;
  isDomainInLedger: (domain: string) => boolean;
}

const SAMPLE_DOMAINS = ['stripe.com', 'cloudflare.com', 'northstar.io', 'vinaytsec.com'];

export const DomainResearchPage: React.FC<DomainResearchPageProps> = ({
  initialDomain = 'stripe.com',
  onAddToLedger,
  isDomainInLedger,
}) => {
  const [domainInput, setDomainInput] = useState(initialDomain);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [record, setRecord] = useState<WhoisApiResponse | null>(null);

  const runResearch = useCallback(async (raw: string) => {
    const cleaned = raw
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0]
      .trim();

    if (!cleaned || !cleaned.includes('.')) {
      setError('Enter a full domain name with extension (e.g., stripe.com).');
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
    if (initialDomain) {
      setDomainInput(initialDomain);
      void runResearch(initialDomain);
    }
  }, [initialDomain, runResearch]);

  const activeDomain = record?.domain || domainInput.trim().toLowerCase();
  const parsed = normalizeDomainQuery(activeDomain);
  const tld = parsed.explicitTld || '.com';
  const tracked = Boolean(activeDomain && isDomainInLedger(activeDomain));

  const domainAgeYears = (() => {
    if (!record?.registeredAt) return null;
    const createdMs = new Date(record.registeredAt).getTime();
    if (!Number.isFinite(createdMs)) return null;
    const diffYears = (Date.now() - createdMs) / (365.25 * 24 * 60 * 60 * 1000);
    return diffYears >= 0 ? diffYears.toFixed(1) : null;
  })();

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

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      {/* Search Bar */}
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="standalone-research-input"
              type="text"
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder="Enter any domain to inspect (e.g., stripe.com, northstar.io)..."
              aria-label="Domain to research"
              autoComplete="off"
              spellCheck={false}
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-4 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>{loading ? 'Inspecting...' : 'Run Inspection'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Try:</span>
          {SAMPLE_DOMAINS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setDomainInput(sample);
                void runResearch(sample);
              }}
              className="font-mono text-xs text-slate-700 underline decoration-slate-300 underline-offset-4 transition-colors hover:text-blue-600 hover:decoration-blue-500 whitespace-nowrap shrink-0 dark:text-slate-300 dark:decoration-slate-700 dark:hover:text-blue-400"
            >
              {sample}
            </button>
          ))}
        </div>

        {error && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
        )}
      </form>

      {/* Results Area */}
      <div className="mt-6 border-t border-slate-100 pt-6 dark:border-slate-800">
        {loading && !record && (
          <div className="space-y-4" aria-busy="true">
            <div className="h-20 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-16 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70"
                />
              ))}
            </div>
            <div className="h-48 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
          </div>
        )}

        {!loading && !record && (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/50 px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-950/40">
            <Globe className="mx-auto h-5 w-5 text-slate-400" aria-hidden="true" />
            <h2 className="mt-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Enter a domain above to inspect its registry record
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Pulls live IANA RDAP and authoritative WHOIS ownership metadata, nameservers, and brand safety links.
            </p>
          </div>
        )}

        {record && (
          <div className="space-y-5">
            {/* Domain Summary Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="min-w-0">
                <div className="truncate font-mono text-lg font-bold text-slate-900 dark:text-slate-50">
                  {record.domain}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="capitalize font-semibold text-slate-800 dark:text-slate-200">
                    {record.status}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Verified via {record.source}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{parsed.label.length} chars</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleToggleLedger}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  tracked
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-400'
                    : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500'
                }`}
              >
                {tracked ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>In Watchlist</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add to Watchlist</span>
                  </>
                )}
              </button>
            </div>

            {/* 4-Column Registry Facts */}
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">Registrar</dt>
                <dd className="mt-1 truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {record.registrar || 'Available / Unlisted'}
                </dd>
              </div>
              <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">Domain Age</dt>
                <dd className="mt-1 font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {domainAgeYears ? `${domainAgeYears} years` : 'Unregistered'}
                </dd>
              </div>
              <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">Created Date</dt>
                <dd className="mt-1 font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {record.registeredAt || '—'}
                </dd>
              </div>
              <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">Expiration Date</dt>
                <dd className="mt-1 font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {record.expiresAt || '—'}
                </dd>
              </div>
            </dl>

            {/* Nameservers & Brand Safety Split */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Active Nameservers ({record.nameservers.length})
                </h3>
                {record.nameservers.length > 0 ? (
                  <ul className="mt-2 space-y-1 font-mono text-xs text-slate-700 dark:text-slate-300">
                    {record.nameservers.map((ns) => (
                      <li key={ns}>{ns}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    No active nameservers reported in registry response.
                  </p>
                )}
              </div>

              <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <Shield className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>Brand Safety &amp; Historical Verification</span>
                </h3>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <a
                    href={record.whoIsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <span>Who.is Record</span>
                    <ExternalLink className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  </a>
                  <a
                    href={`https://web.archive.org/web/*/${encodeURIComponent(record.domain)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <span>Wayback Archive</span>
                    <ExternalLink className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  </a>
                  <a
                    href="https://tmsearch.uspto.gov/search/search-information"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <span>USPTO Trademarks</span>
                    <ExternalLink className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>

            {/* Raw Registry Excerpt */}
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Raw {record.source} Excerpt
              </h3>
              <pre className="mt-1.5 max-h-64 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3.5 font-mono text-[11px] leading-relaxed text-slate-700 whitespace-pre-wrap break-all dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                {record.rawText}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
