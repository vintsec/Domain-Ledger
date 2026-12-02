import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Compass,
  Loader2,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import type { AiProviderMetadata, AiRoutingMode } from '../../types';
import {
  checkDomainAvailability,
  type DiscoveredDomainData,
  type DomainAvailabilityResult,
} from '../../services/domainApi';

type StudioMode = 'generate' | 'brandability' | 'tld-compare';

interface AiChatAttempt {
  provider: string;
  model: string;
  billingTier: 'FREE_TIER' | 'TRIAL_CREDITS';
  status: string;
  httpStatus?: number | null;
  latencyMs: number;
}

interface AiChatApiResponse {
  ok: boolean;
  reply?: string;
  provider?: string;
  model?: string;
  latencyMs?: number;
  error?: string;
  httpStatus?: number;
  aiMeta?: AiProviderMetadata;
  attempts?: AiChatAttempt[];
}

interface GeneratedCandidate {
  domain: string;
  rationale: string;
  availability?: DomainAvailabilityResult;
}

interface AiNameStudioPageProps {
  onAddToLedger: (domainData: DiscoveredDomainData) => void;
  isDomainInLedger: (domain: string) => boolean;
  onInspectDomain: (domain: string) => void;
}

const MODE_OPTIONS: Array<{
  id: StudioMode;
  label: string;
  placeholder: string;
  examples: string[];
}> = [
  {
    id: 'generate',
    label: 'Name Generator',
    placeholder: 'Describe your product or niche (e.g. "developer API observability platform")',
    examples: [
      'developer API observability platform',
      'minimalist specialty coffee roaster',
      'B2B payroll automation for remote teams',
    ],
  },
  {
    id: 'brandability',
    label: 'Brandability & Valuation',
    placeholder: 'Enter a domain to evaluate (e.g. "northstar.io" or "velox.ai")',
    examples: ['northstar.io', 'velox.ai', 'ledgerflow.com'],
  },
  {
    id: 'tld-compare',
    label: 'TLD Comparison',
    placeholder: 'Enter a brand name & venture type (e.g. "kestrel for an AI security startup")',
    examples: [
      'kestrel for an AI security startup',
      'harbor for a fintech treasury app',
      'cinder for an open-source build tool',
    ],
  },
];

function extractCandidateDomains(rawReply: string): GeneratedCandidate[] {
  const candidates: GeneratedCandidate[] = [];
  const seen = new Set<string>();

  try {
    const cleaned = rawReply.replace(/```(?:json)?\s*([\s\S]*?)```/i, '$1').trim();
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    const jsonText = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;
    const parsed = JSON.parse(jsonText) as {
      candidates?: Array<{ domain?: unknown; rationale?: unknown }>;
    };
    if (Array.isArray(parsed.candidates)) {
      for (const item of parsed.candidates) {
        const domain =
          typeof item?.domain === 'string' ? item.domain.trim().toLowerCase() : '';
        if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.[a-z]{2,16}$/.test(domain)) continue;
        if (seen.has(domain)) continue;
        seen.add(domain);
        candidates.push({
          domain,
          rationale:
            typeof item?.rationale === 'string' ? item.rationale.trim() : 'Brandable candidate',
        });
      }
    }
  } catch {
    const regex = /\b([a-z0-9][a-z0-9-]{1,40}\.(?:com|ai|io|dev|app|co|org|net|xyz))\b/gi;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(rawReply)) !== null) {
      const domain = m[1].toLowerCase();
      if (seen.has(domain)) continue;
      seen.add(domain);
      candidates.push({ domain, rationale: 'Suggested by AI Name Studio' });
      if (candidates.length >= 10) break;
    }
  }

  return candidates.slice(0, 10);
}

export const AiNameStudioPage: React.FC<AiNameStudioPageProps> = ({
  onAddToLedger,
  isDomainInLedger,
  onInspectDomain,
}) => {
  const [mode, setMode] = useState<StudioMode>('generate');
  const [routingMode, setRoutingMode] = useState<AiRoutingMode>('smart');
  const [promptInput, setPromptInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkingAvail, setCheckingAvail] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [candidates, setCandidates] = useState<GeneratedCandidate[]>([]);
  const [aiMeta, setAiMeta] = useState<AiProviderMetadata | null>(null);
  const [failureInfo, setFailureInfo] = useState<{
    httpStatus: number;
    provider: string;
    error: string;
    attempts: AiChatAttempt[];
  } | null>(null);

  const activeModeConfig = MODE_OPTIONS.find((m) => m.id === mode) ?? MODE_OPTIONS[0];

  const handleRun = async (overrideInput?: string) => {
    const query = (overrideInput ?? promptInput).trim();
    if (!query) return;

    setLoading(true);
    setFailureInfo(null);
    setReplyText('');
    setCandidates([]);
    setAiMeta(null);

    const systemPrompt =
      mode === 'generate'
        ? 'You are a domain naming strategist. Return ONLY valid JSON matching {"summary": string, "candidates": [{"domain": string, "rationale": string}]} with 8 short, brandable domains across .com, .ai, .io, .dev, and .app.'
        : mode === 'brandability'
          ? 'You are a domain brandability and valuation analyst. Without web search, evaluate the domain across memorability, pronunciation, spelling clarity, TLD fit, trademark risk cues, and renewal-value profile in 4 concise bullet points.'
          : 'You are a domain extension strategist. Compare .com, .ai, .io, .dev, and .app for the described brand across buyer trust, renewal cost predictability, and startup positioning in a crisp structured breakdown.';

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskType: mode === 'generate' ? 'fast_summary' : 'deep_analysis',
          routingMode,
          ...(mode === 'generate' ? { responseFormat: { type: 'json_object' } } : {}),
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: query },
          ],
        }),
      });

      const data = (await res.json().catch(() => null)) as AiChatApiResponse | null;
      if (!res.ok || !data?.ok) {
        const errStatus = data?.httpStatus ?? res.status;
        const errProvider = data?.provider || data?.aiMeta?.providerName || 'Cloudflare AI Gateway';
        const errMessage = data?.error || `HTTP ${res.status} error from AI gateway`;
        setAiMeta(
          data?.aiMeta ?? {
            timestamp: new Date().toISOString(),
            app: 'DomainLedger',
            ok: false,
            providerName: errProvider,
            routedModel: data?.model || 'custom/my-auto',
            billingTier: 'FREE_TIER',
            creditBurnAlert: false,
            fallbackStep: data?.attempts?.length ?? 1,
            cacheStatus: 'MISS',
            latencyMs: 0,
            logId: null,
            httpStatus: errStatus,
            error: errMessage,
          }
        );
        setFailureInfo({
          httpStatus: errStatus,
          provider: errProvider,
          error: errMessage,
          attempts: data?.attempts ?? [],
        });
        return;
      }

      const rawReply = data.reply ?? '';
      setAiMeta(data.aiMeta ?? null);

      if (mode === 'generate') {
        const extracted = extractCandidateDomains(rawReply);
        let summaryText = '';
        try {
          const parsed = JSON.parse(
            rawReply.replace(/```(?:json)?\s*([\s\S]*?)```/i, '$1').trim()
          ) as { summary?: unknown };
          if (typeof parsed.summary === 'string') {
            summaryText = parsed.summary;
          }
        } catch {
          summaryText = extracted.length === 0 ? rawReply : '';
        }
        setReplyText(summaryText);
        setCandidates(extracted);

        if (extracted.length > 0) {
          setCheckingAvail(true);
          try {
            const enriched = await Promise.all(
              extracted.map(async (item) => {
                const dotIdx = item.domain.indexOf('.');
                if (dotIdx <= 0) return item;
                const label = item.domain.slice(0, dotIdx);
                const tld = item.domain.slice(dotIdx);
                const avail = await checkDomainAvailability(label, [tld]);
                return {
                  ...item,
                  availability: avail.results[0],
                };
              })
            );
            setCandidates(enriched);
          } finally {
            setCheckingAvail(false);
          }
        }
      } else {
        setReplyText(rawReply);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error calling /api/ai/chat';
      setFailureInfo({
        httpStatus: 0,
        provider: 'Network',
        error: msg,
        attempts: [],
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="AI Name Studio modes"
            className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
          >
            {MODE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={mode === opt.id}
                onClick={() => {
                  setMode(opt.id);
                  setFailureInfo(null);
                  setReplyText('');
                  setCandidates([]);
                  setAiMeta(null);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  mode === opt.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-50'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Gateway Routing:
            </span>
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              {(['smart', 'preferred'] as const).map((rm) => (
                <button
                  key={rm}
                  type="button"
                  onClick={() => setRoutingMode(rm)}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium capitalize transition-colors ${
                    routingMode === rm
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {rm}
                </button>
              ))}
            </div>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleRun();
          }}
          className="mt-4 flex flex-col gap-2.5 sm:flex-row"
        >
          <div className="relative flex-1">
            <Sparkles
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder={activeModeConfig.placeholder}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !promptInput.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-55 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Compass className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{loading ? 'Running via AI Gateway...' : 'Run Analysis'}</span>
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <span>Try:</span>
          {activeModeConfig.examples.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                setPromptInput(ex);
                handleRun(ex);
              }}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              {ex}
            </button>
          ))}
        </div>
      </div>

      {/* Provider Status / Exact Failure Diagnostic Badge */}
      {(aiMeta || failureInfo) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-2">
            {failureInfo ? (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-300 bg-rose-50 px-2.5 py-1 font-mono text-xs font-medium text-rose-800 tabular-nums dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                <span>
                  HTTP {failureInfo.httpStatus || 'ERR'} · {failureInfo.provider} · {failureInfo.error}
                </span>
              </span>
            ) : aiMeta ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs font-medium tabular-nums ${
                  aiMeta.cloudflareNotConfigured || aiMeta.billingTier === 'TRIAL_CREDITS'
                    ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700/80 dark:bg-amber-950/50 dark:text-amber-300'
                    : 'border-emerald-200/90 bg-emerald-50/90 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300'
                }`}
              >
                {aiMeta.cloudflareNotConfigured || aiMeta.billingTier === 'TRIAL_CREDITS' ? (
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                )}
                <span>
                  {aiMeta.cloudflareNotConfigured ? 'Cloudflare not configured · ' : ''}
                  {aiMeta.providerName} · {aiMeta.routedModel} · Cache ({aiMeta.cacheStatus})
                </span>
              </span>
            ) : null}
          </div>
          {aiMeta && (
            <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
              {aiMeta.billingTier} · {aiMeta.latencyMs}ms
              {aiMeta.logId ? ` · Log ${aiMeta.logId}` : ''}
            </span>
          )}
        </div>
      )}

      {/* Detailed Fallback Attempt Trace when Cloudflare AI Gateway Fails */}
      {failureInfo && failureInfo.attempts.length > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 dark:border-rose-900/60 dark:bg-rose-950/20">
          <div className="text-xs font-semibold text-rose-900 dark:text-rose-200">
            Cloudflare AI Gateway Fallback Trace ({failureInfo.attempts.length} attempts logged to /api/ai-logs)
          </div>
          <div className="mt-2.5 divide-y divide-rose-200/60 rounded-lg border border-rose-200/80 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {failureInfo.attempts.map((att, idx) => (
              <div
                key={`${att.provider}-${att.model}-${idx}`}
                className="flex flex-col gap-1 px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-2 font-mono text-[11px] text-slate-800 dark:text-slate-200">
                  <span className="text-slate-400">#{idx}</span>
                  <span className="font-semibold">{att.provider}</span>
                  <span className="text-slate-500">{att.model}</span>
                </div>
                <div className="font-mono text-[11px] text-rose-700 tabular-nums dark:text-rose-300">
                  {att.status} ({att.latencyMs}ms)
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Text Analysis Output */}
      {replyText && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {replyText}
          </p>
        </div>
      )}

      {/* Generated Domain Candidates Grid */}
      {candidates.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Generated Domain Candidates ({candidates.length})
            </h2>
            {checkingAvail && (
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Checking live RDAP availability...
              </span>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {candidates.map((cand) => {
              const inLedger = isDomainInLedger(cand.domain);
              const avail = cand.availability;
              const status = avail?.status ?? 'available';
              return (
                <div
                  key={cand.domain}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {cand.domain}
                      </span>
                      {avail ? (
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[11px] font-medium ${
                            status === 'available'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : status === 'premium'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {status === 'available'
                            ? 'Available'
                            : status === 'premium'
                              ? 'Premium'
                              : 'Taken'}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {cand.rationale}
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => onInspectDomain(cand.domain)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Search className="h-3 w-3" aria-hidden="true" />
                      <span>Inspect</span>
                    </button>
                    <button
                      type="button"
                      disabled={inLedger}
                      onClick={() => {
                        const dotIdx = cand.domain.indexOf('.');
                        const tld = dotIdx >= 0 ? cand.domain.slice(dotIdx) : '.com';
                        onAddToLedger({
                          domain: cand.domain,
                          tld,
                          status: avail?.status ?? 'available',
                          estimatedRegPrice: avail?.estimatedRegPrice ?? 10.99,
                          estimatedRenewPrice: avail?.estimatedRenewPrice ?? 12.99,
                          premiumPrice: avail?.premiumPrice,
                          registrar: avail?.registrar,
                          expiresAt: avail?.expiresAt,
                          source: avail?.source ?? 'Fallback',
                        });
                      }}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                        inLedger
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500'
                      }`}
                    >
                      {inLedger ? (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Plus className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>{inLedger ? 'In Ledger' : 'Add to Ledger'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
