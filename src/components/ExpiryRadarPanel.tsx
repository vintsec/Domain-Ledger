import React, { useState, useEffect } from 'react';
import { Search, ShieldAlert, Calendar, Lock, RefreshCw, Trash2, Globe, Bookmark, CheckCircle2, Server, KeyRound, Bell, Webhook, ExternalLink, Copy, Check, Send } from 'lucide-react';
import { ExpiryLifecycleBadge, type ExpiryData } from './ExpiryLifecycleBadge';

interface WatchlistItem {
  id: string;
  domain: string;
  tld: string;
  estReg: number;
  estRenew: number;
  lastStatus: string;
  addedAt: string;
}

interface WebhookConfig {
  url: string;
  label: string;
  events: {
    stageChanged: boolean;
    expiryThreshold: boolean;
    transferLockChanged: boolean;
    weeklyDigest: boolean;
  };
  enabled: boolean;
}

interface StageAlertRule {
  stage: ExpiryData['lifecycleStage'];
  daysThreshold: number;
  alertEnabled: boolean;
}

const WATCHLIST_STORAGE_KEY = 'domainledger_watchlist_v1';
const WEBHOOK_STORAGE_KEY = 'domainledger_expiry_webhook_v1';
const STAGE_RULES_STORAGE_KEY = 'domainledger_expiry_stagerules_v1';
const CURRENT_USER_ID = 'athletic-shade-bg33w';

const DEFAULT_STAGE_RULES: StageAlertRule[] = [
  { stage: 'registered', daysThreshold: 30, alertEnabled: false },
  { stage: 'grace_period', daysThreshold: 14, alertEnabled: true },
  { stage: 'redemption', daysThreshold: 7, alertEnabled: true },
  { stage: 'pending_delete', daysThreshold: 3, alertEnabled: true },
  { stage: 'final_countdown', daysThreshold: 0, alertEnabled: true },
  { stage: 'available', daysThreshold: 0, alertEnabled: true },
];

const LIFECYCLE_STAGES: Array<{ id: ExpiryData['lifecycleStage']; label: string; desc: string }> = [
  { id: 'registered', label: '1. Registered', desc: 'Active registration (Monitoring only by default)' },
  { id: 'grace_period', label: '2. Grace Period', desc: 'Auto-renew grace period (1-45 days post-expiry)' },
  { id: 'redemption', label: '3. Redemption', desc: 'Registry hold / redemption grace period (30 days)' },
  { id: 'pending_delete', label: '4. Pending Delete', desc: 'Registry purging before drop release (5 days)' },
  { id: 'final_countdown', label: '5. Final 24h Drop', desc: 'Expiring today or dropping momentarily' },
  { id: 'available', label: '6. Available', desc: 'Open for fresh public registration' },
];

export const ExpiryRadarPanel: React.FC = () => {
  const [query, setQuery] = useState('');
  const [bulkInput, setBulkInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [singleResult, setSingleResult] = useState<ExpiryData | null>(null);
  const [bulkResults, setBulkResults] = useState<ExpiryData[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);

  // Alert & Webhook State
  const [liveArmed, setLiveArmed] = useState(false);
  const [stageRules, setStageRules] = useState<StageAlertRule[]>(DEFAULT_STAGE_RULES);
  const [webhook, setWebhook] = useState<WebhookConfig>({
    url: '',
    label: 'Pabbly Connect / Zapier Webhook',
    events: { stageChanged: true, expiryThreshold: true, transferLockChanged: false, weeklyDigest: true },
    enabled: false,
  });
  const [testPayloadStatus, setTestPayloadStatus] = useState<string | null>(null);
  const [copiedQuery, setCopiedQuery] = useState(false);
  const [rssFeedUrl, setRssFeedUrl] = useState('');

  useEffect(() => {
    try {
      const rawW = localStorage.getItem(`${WATCHLIST_STORAGE_KEY}_${CURRENT_USER_ID}`) || localStorage.getItem(WATCHLIST_STORAGE_KEY);
      if (rawW) setWatchlist(JSON.parse(rawW));

      const rawWh = localStorage.getItem(`${WEBHOOK_STORAGE_KEY}_${CURRENT_USER_ID}`);
      if (rawWh) setWebhook(JSON.parse(rawWh));

      const rawRules = localStorage.getItem(`${STAGE_RULES_STORAGE_KEY}_${CURRENT_USER_ID}`);
      if (rawRules) setStageRules(JSON.parse(rawRules));
    } catch {
      // Ignore
    }
  }, []);

  const saveWatchlist = (updated: WatchlistItem[]) => {
    setWatchlist(updated);
    try {
      localStorage.setItem(`${WATCHLIST_STORAGE_KEY}_${CURRENT_USER_ID}`, JSON.stringify(updated));
      localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore
    }
  };

  const saveWebhook = (cfg: WebhookConfig) => {
    setWebhook(cfg);
    try {
      localStorage.setItem(`${WEBHOOK_STORAGE_KEY}_${CURRENT_USER_ID}`, JSON.stringify(cfg));
    } catch {
      // Ignore
    }
  };

  const saveStageRules = (rules: StageAlertRule[]) => {
    setStageRules(rules);
    try {
      localStorage.setItem(`${STAGE_RULES_STORAGE_KEY}_${CURRENT_USER_ID}`, JSON.stringify(rules));
    } catch {
      // Ignore
    }
  };

  const isTracked = (domain: string) => watchlist.some((w) => w.domain === domain);

  const toggleWatchlist = (data: ExpiryData) => {
    if (isTracked(data.domain)) {
      saveWatchlist(watchlist.filter((w) => w.domain !== data.domain));
    } else {
      const newItem: WatchlistItem = {
        id: `${data.domain}-${Date.now()}`,
        domain: data.domain,
        tld: `.${data.domain.split('.').pop() || 'com'}`,
        estReg: 12.99,
        estRenew: 14.99,
        lastStatus: data.lifecycleStage,
        addedAt: new Date().toISOString(),
      };
      saveWatchlist([newItem, ...watchlist]);
    }
  };

  const handleLookupSingle = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const domain = query.trim().toLowerCase();
    if (!domain) return;

    setLoading(true);
    setError(null);
    setSingleResult(null);

    try {
      const res = await fetch(`/api/expiry?domain=${encodeURIComponent(domain)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Failed to lookup domain expiry.');
      setSingleResult(json as ExpiryData);
      setRssFeedUrl(`https://news.google.com/rss/search?q=${encodeURIComponent(domain + " expired OR redemption OR \"pending delete\"")}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to query expiry record.');
    } finally {
      setLoading(false);
    }
  };

  const handleLookupBulk = async () => {
    const lines = bulkInput
      .split(/[\n,]+/)
      .map((l) => l.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 100);

    if (lines.length === 0) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/expiry/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domains: lines }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Bulk expiry check failed.');
      setBulkResults(json.results || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete bulk expiry check.');
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setQuery('');
    setBulkInput('');
    setSingleResult(null);
    setBulkResults([]);
    setError(null);
  };

  const handleTestWebhook = async () => {
    if (!webhook.url || !webhook.url.startsWith('https://')) {
      setTestPayloadStatus('Error: Valid HTTPS Webhook URL required for testing.');
      return;
    }
    setTestPayloadStatus('Sending test payload...');
    try {
      const payload = {
        event: 'test_dispatch',
        domain: singleResult?.domain || 'example.com',
        lifecycleStage: singleResult?.lifecycleStage || 'grace_period',
        daysRemaining: singleResult?.daysRemaining ?? 14,
        secretLabel: webhook.label,
      };
      const res = await fetch(webhook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(webhook.label ? { 'X-Webhook-Label': webhook.label } : {}),
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setTestPayloadStatus(`Success! Webhook responded with HTTP ${res.status}`);
      } else {
        setTestPayloadStatus(`Warning: Webhook responded with HTTP ${res.status}`);
      }
    } catch (err) {
      setTestPayloadStatus(`Failed to send test payload: ${err instanceof Error ? err.message : 'Network error'}`);
    }
  };

  const copyGoogleQuery = (domain: string) => {
    const q = `"${domain}" expired OR redemption OR "pending delete" OR registrar`;
    navigator.clipboard.writeText(q);
    setCopiedQuery(true);
    setTimeout(() => setCopiedQuery(false), 2000);
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Expiry Radar Header & Status Pill */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Globe className="h-5 w-5 text-emerald-500" />
              <span>Domain Expiry & Drop Lifecycle Radar</span>
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Authoritative RDAP/WHOIS intelligence, stage-based alerts, and webhook dispatcher.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setLiveArmed(!liveArmed)}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                liveArmed
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40 animate-pulse'
                  : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{liveArmed ? 'Live Dispatch: Armed' : 'Live Dispatch: Local / Paused'}</span>
            </button>
            <span className="text-[11px] font-mono text-slate-400 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full border border-slate-200 dark:border-slate-700">
              User: {CURRENT_USER_ID}
            </span>
          </div>
        </div>

        <form onSubmit={handleLookupSingle} className="mt-5 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter domain name (e.g., stripe.com, example.in)"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-3 pl-10 pr-4 text-sm text-slate-900 focus:border-emerald-500 focus:outline-hidden dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 font-mono"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-xs hover:bg-emerald-500 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              <span>Inspect Expiry</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </div>
        )}

        {singleResult && (
          <div className="mt-6 space-y-6">
            {/* Domain Header + Chips */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950/80 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <span className="font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
                    {singleResult.domain}
                  </span>
                  <div className="mt-1">
                    <ExpiryLifecycleBadge data={singleResult} />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleWatchlist(singleResult)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    isTracked(singleResult.domain)
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{isTracked(singleResult.domain) ? 'In Ledger Watchlist' : 'Save to Watchlist'}</span>
                </button>
              </div>

              {/* Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="text-slate-500 dark:text-slate-400 font-medium">Registrar</div>
                  <div className="mt-1 font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {singleResult.registrar}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="text-slate-500 dark:text-slate-400 font-medium">Expiration Date</div>
                  <div className="mt-1 font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {singleResult.expiryDate}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1">
                    <Server className="w-3.5 h-3.5 text-blue-400" />
                    <span>Nameservers</span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-700 dark:text-slate-300 truncate">
                    {singleResult.nameservers.join(', ') || 'None reported'}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1">
                    <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                    <span>EPP Status / Lock</span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                    {singleResult.transferLock ? 'clientTransferProhibited (Locked)' : 'Unlocked'}
                  </div>
                </div>
              </div>

              {/* 6-Stage Drop-Lifecycle Tracker */}
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-2.5">
                  Domain Drop Lifecycle Progression
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                  {LIFECYCLE_STAGES.map((st) => {
                    const active = st.id === singleResult.lifecycleStage;
                    return (
                      <div
                        key={st.id}
                        className={`rounded-xl border p-3 text-left transition-all ${
                          active
                            ? 'border-emerald-500 bg-emerald-500/10 text-emerald-300 shadow-sm'
                            : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 opacity-70'
                        }`}
                      >
                        <div className="font-semibold text-xs flex items-center justify-between">
                          <span>{st.label}</span>
                          {active && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                        </div>
                        <p className="mt-1 text-[10px] leading-tight opacity-80">{st.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Google Alerts Stage Helper */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950/80 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Google Alerts Stage Helper
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Generate stage-aware search queries for {singleResult.domain} to track drops via Google Alerts & RSS feeds.
                  </p>
                </div>
                <a
                  href="https://www.google.com/alerts"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
                >
                  <span>Open Google Alerts</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={`"${singleResult.domain}" expired OR redemption OR "pending delete" OR registrar`}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 px-3 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                />
                <button
                  type="button"
                  onClick={() => copyGoogleQuery(singleResult.domain)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 transition-colors whitespace-nowrap cursor-pointer w-full sm:w-auto justify-center"
                >
                  {copiedQuery ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedQuery ? 'Copied Query!' : 'Copy Query'}</span>
                </button>
              </div>

              {rssFeedUrl && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Feed URL:</span> {rssFeedUrl}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Per-Stage Alert Matrix & Webhook Configurator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Per-Stage Alert Matrix */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Bell className="h-4 w-4 text-amber-500" />
              <span>Per-Stage Alert Matrix (Stages 1–6)</span>
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Configure day thresholds and alert triggers per lifecycle stage. Stage 1 is monitoring-only by default.
            </p>
          </div>

          <div className="space-y-2.5">
            {stageRules.map((rule, idx) => {
              const isRegistered = rule.stage === 'registered';
              return (
                <div key={rule.stage} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                  <div>
                    <div className="font-semibold text-xs text-slate-900 dark:text-slate-100 capitalize">
                      {idx + 1}. {rule.stage.replace('_', ' ')}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {isRegistered ? 'Monitoring only (no alerts) unless enabled' : `Alert at ${rule.daysThreshold} days remaining`}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {!isRegistered && (
                      <select
                        value={rule.daysThreshold}
                        onChange={(e) => {
                          const val = Number.parseInt(e.target.value, 10);
                          const updated = [...stageRules];
                          updated[idx].daysThreshold = val;
                          saveStageRules(updated);
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-mono text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        <option value={30}>30 days</option>
                        <option value={14}>14 days</option>
                        <option value={7}>7 days</option>
                        <option value={3}>3 days</option>
                        <option value={1}>1 day</option>
                        <option value={0}>0 days (Drop)</option>
                      </select>
                    )}

                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rule.alertEnabled}
                        onChange={(e) => {
                          const updated = [...stageRules];
                          updated[idx].alertEnabled = e.target.checked;
                          saveStageRules(updated);
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-300 peer-focus:outline-hidden rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-emerald-600"></div>
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Webhook Configurator */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Webhook className="h-4 w-4 text-blue-500" />
              <span>Webhook Configurator (Pabbly / Zapier)</span>
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Configure secure HTTPS webhooks and event triggers for automated drop notifications.
            </p>
          </div>

          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Webhook URL (HTTPS Required)
              </label>
              <input
                type="url"
                value={webhook.url}
                onChange={(e) => saveWebhook({ ...webhook, url: e.target.value })}
                placeholder="https://connect.pabbly.com/workflow/sendwebhookdata/..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 px-3.5 text-xs text-slate-900 focus:border-emerald-500 focus:outline-hidden dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Secret / Header Reference Label
              </label>
              <input
                type="text"
                value={webhook.label}
                onChange={(e) => saveWebhook({ ...webhook, label: e.target.value })}
                placeholder="e.g., Pabbly Production Webhook"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 px-3.5 text-xs text-slate-900 focus:border-emerald-500 focus:outline-hidden dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Trigger Events
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={webhook.events.stageChanged}
                    onChange={(e) => saveWebhook({ ...webhook, events: { ...webhook.events, stageChanged: e.target.checked } })}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Stage Changed</span>
                </label>
                <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={webhook.events.expiryThreshold}
                    onChange={(e) => saveWebhook({ ...webhook, events: { ...webhook.events, expiryThreshold: e.target.checked } })}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Expiry Threshold</span>
                </label>
                <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={webhook.events.transferLockChanged}
                    onChange={(e) => saveWebhook({ ...webhook, events: { ...webhook.events, transferLockChanged: e.target.checked } })}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Transfer Lock Changed</span>
                </label>
                <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={webhook.events.weeklyDigest}
                    onChange={(e) => saveWebhook({ ...webhook, events: { ...webhook.events, weeklyDigest: e.target.checked } })}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Weekly Digest</span>
                </label>
              </div>
            </div>

            <div className="pt-3 flex items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={handleTestWebhook}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Test Payload</span>
              </button>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Enable Webhook</span>
                <input
                  type="checkbox"
                  checked={webhook.enabled}
                  onChange={(e) => saveWebhook({ ...webhook, enabled: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-300 peer-focus:outline-hidden rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-emerald-600 relative"></div>
              </label>
            </div>

            {testPayloadStatus && (
              <div className="rounded-lg bg-slate-100 p-2.5 text-[11px] font-mono text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                {testPayloadStatus}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bulk Expiry Scanner (100-domain cap + Clear) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Bulk Expiry Scanner (Up to 100 Domains)
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Check multiple domain expiration timelines and lifecycle stages simultaneously.
            </p>
          </div>
          <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400 border border-emerald-500/20 w-fit">
            Strict 100-Domain Cap
          </span>
        </div>

        <div className="mt-4 space-y-3">
          <textarea
            rows={4}
            value={bulkInput}
            onChange={(e) => setBulkInput(e.target.value)}
            placeholder="example.com&#10;startup.io&#10;ledger.ai"
            className="w-full rounded-xl border border-slate-300 bg-slate-50 p-4 text-xs font-mono text-slate-900 focus:border-emerald-500 focus:outline-hidden dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={handleLookupBulk}
              disabled={loading || !bulkInput.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              <span>Run Bulk Expiry Scan</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        {bulkResults.length > 0 && (
          <div className="mt-6 space-y-3">
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Bulk Expiry Results ({bulkResults.length} domains inspected)
            </div>
            <div className="max-h-[420px] overflow-y-auto space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
              {bulkResults.map((item) => (
                <div key={item.domain} className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                      {item.domain}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleWatchlist(item)}
                      className={`p-1.5 rounded-lg border transition-colors ${
                        isTracked(item.domain)
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                      title="Save to user-scoped watchlist"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <ExpiryLifecycleBadge data={item} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
