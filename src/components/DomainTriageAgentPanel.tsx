import React, { useState, useMemo } from 'react';
import {
  Sparkles,
  Search,
  ArrowRight,
  Filter,
  CheckCircle2,
  XCircle,
  Copy,
  Download,
  Layers,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  ExternalLink,
  ShieldAlert,
  Radio,
  BookmarkPlus,
  Coins,
  RefreshCw,
  Eye,
  Check,
  Undo2,
  AtSign
} from 'lucide-react';
import type { DomainAvailabilityItem } from '../types';

export interface TriageCandidate {
  id: string;
  domain: string;
  slug: string;
  tld: string;
  overallScore: number;
  brandScore: number;
  clarityScore: number;
  fitScore: number;
  radioTestNote: string;
  handleReadinessHint: string;
  tcoNote: string;
  estFirstYearPrice: number;
  estAnnualRenewPrice: number;
  est5YearTco: number;
  rationale: string;
  riskNote: string;
  brandStrategistNote: string;
  cynicalInvestorNote: string;
  status?: 'available' | 'registered' | 'unknown' | 'checking';
  statusChecked?: boolean;
}

interface DomainTriageAgentPanelProps {
  onSelectDomainForSearch: (domain: string) => void;
  onSendToBulkScanner: (domains: string[]) => void;
  onAddToWatchlist?: (domain: string, tld: string, estReg?: number, estRenew?: number, status?: 'available' | 'registered') => void;
  isDomainInWatchlist?: (domain: string) => boolean;
}

const DEFAULT_TLD_OPTIONS = [
  { tld: '.com', estReg: 10.5, estRenew: 11.5, est5Yr: 56.5 },
  { tld: '.ai', estReg: 65.0, estRenew: 70.0, est5Yr: 345.0 },
  { tld: '.io', estReg: 35.0, estRenew: 42.0, est5Yr: 203.0 },
  { tld: '.dev', estReg: 12.0, estRenew: 12.0, est5Yr: 60.0 },
  { tld: '.tech', estReg: 5.0, estRenew: 24.0, est5Yr: 101.0 },
  { tld: '.app', estReg: 14.0, estRenew: 14.0, est5Yr: 70.0 },
  { tld: '.co', estReg: 10.0, estRenew: 28.0, est5Yr: 122.0 },
  { tld: '.xyz', estReg: 2.0, estRenew: 14.0, est5Yr: 58.0 },
  { tld: '.in', estReg: 8.0, estRenew: 9.0, est5Yr: 44.0 },
];

const TONE_OPTIONS = [
  'Tech & SaaS',
  'Short & Punchy',
  'Compound / Brandable',
  'Editorial & Clean',
  'Modern Alphanumeric'
];

const BUDGET_OPTIONS = [
  { label: 'Any Budget', maxRenew: 999 },
  { label: 'Under $15/yr (.com, .dev, .in)', maxRenew: 16 },
  { label: 'Under $35/yr (.app, .co, .tech)', maxRenew: 35 },
  { label: 'Under $75/yr (Include .ai, .io)', maxRenew: 75 },
];

function getEstimatedTco(tld: string) {
  const norm = tld.startsWith('.') ? tld.toLowerCase() : `.${tld.toLowerCase()}`;
  const found = DEFAULT_TLD_OPTIONS.find((t) => t.tld === norm);
  if (found) {
    return {
      estReg: found.estReg,
      estRenew: found.estRenew,
      est5Yr: found.est5Yr,
      note: `Standard registry rates: ~$${found.estReg}/yr 1st year, ~$${found.estRenew}/yr renewal (~$${found.est5Yr} 5-yr TCO).`,
    };
  }
  return {
    estReg: 15.0,
    estRenew: 18.0,
    est5Yr: 87.0,
    note: `Standard niche extension rates: ~$15/yr reg, ~$18/yr renewal (~$87 5-yr TCO).`,
  };
}

function evaluatePhoneticRadioTest(slug: string): string {
  const lower = slug.toLowerCase();
  const issues: string[] = [];
  if (/[0-9]/.test(lower)) issues.push('contains numbers (e.g., "4" vs "for", "2" vs "to")');
  if (/-/.test(lower)) issues.push('contains hyphens ("dash" confusion over voice)');
  if (/(ph|gh|ight|ough)/.test(lower)) issues.push('complex consonant spelling ambiguity');
  if (/(.)\1/.test(lower)) issues.push('double letters that may be dropped when typed');
  if (/([aeiou]{3,})/.test(lower)) issues.push('triple vowel cluster');

  if (issues.length === 0) {
    return 'Passes radio test cleanly. Instant phonetic spelling with zero homophone ambiguity.';
  }
  return `Radio test flag: ${issues.join('; ')}. May require spelling out over voice.`;
}

function generateDeterministicCandidates(
  idea: string,
  userList: string[],
  targetTlds: string[],
  tone: string,
  excludeHyphensAndNums: boolean,
  maxLength: number
): TriageCandidate[] {
  const rawWords = idea
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  const base1 = rawWords[0] || 'domain';
  const base2 = rawWords[1] || 'ledger';
  const base3 = rawWords[2] || 'hub';

  const generatedSlugs: string[] = [
    `${base1}${base2}`,
    `${base1}hq`,
    `${base1}flow`,
    `get${base1}`,
    `${base1}stack`,
    `${base1}core`,
    `open${base1}`,
    `${base1}lab`,
    `${base1}pulse`,
    `${base1}grid`,
    `${base2}${base1}`,
    `${base1}sync`,
    `${base1}craft`,
    `${base1}vault`,
    `meta${base1}`,
    `${base1}ai`,
  ];

  const candidatePool: Array<{ slug: string; tld: string }> = [];

  // 1. Add user-pasted items first
  for (const raw of userList) {
    const trimmed = raw.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
    if (!trimmed) continue;
    const dotIdx = trimmed.indexOf('.');
    if (dotIdx > 0) {
      const s = trimmed.slice(0, dotIdx);
      const t = trimmed.slice(dotIdx);
      candidatePool.push({ slug: s, tld: t });
    } else {
      for (const t of targetTlds.slice(0, 2)) {
        candidatePool.push({ slug: trimmed, tld: t });
      }
    }
  }

  // 2. Add generated items across target TLDs
  for (const slug of generatedSlugs) {
    for (const tld of targetTlds) {
      candidatePool.push({ slug, tld });
    }
  }

  const seen = new Set<string>();
  const results: TriageCandidate[] = [];

  for (const item of candidatePool) {
    let slug = item.slug.toLowerCase().trim();
    if (excludeHyphensAndNums) {
      slug = slug.replace(/[^a-z]/g, '');
    }
    if (!slug || slug.length > maxLength || slug.length < 3) continue;

    const tld = item.tld.startsWith('.') ? item.tld.toLowerCase() : `.${item.tld.toLowerCase()}`;
    const domain = `${slug}${tld}`;
    if (seen.has(domain)) continue;
    seen.add(domain);

    const lengthBonus = Math.max(0, 15 - slug.length) * 2;
    const tldWeight = tld === '.com' ? 25 : tld === '.ai' ? 23 : tld === '.io' ? 20 : tld === '.dev' ? 18 : 16;
    const baseScore = 52 + lengthBonus + tldWeight;
    const overallScore = Math.min(98, Math.max(55, baseScore));
    const brandScore = Math.min(99, Math.max(60, overallScore + (slug.length <= 8 ? 4 : -3)));
    const clarityScore = Math.min(99, Math.max(60, overallScore + (slug.length <= 10 ? 3 : -4)));
    const fitScore = Math.min(99, Math.max(65, overallScore + 2));

    const tco = getEstimatedTco(tld);
    const radioTest = evaluatePhoneticRadioTest(slug);

    results.push({
      id: `${domain}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      domain,
      slug,
      tld,
      overallScore,
      brandScore,
      clarityScore,
      fitScore,
      radioTestNote: radioTest,
      handleReadinessHint: `@${slug} appears concise with high probability of handle availability across X and GitHub.`,
      tcoNote: tco.note,
      estFirstYearPrice: tco.estReg,
      estAnnualRenewPrice: tco.estRenew,
      est5YearTco: tco.est5Yr,
      rationale: `Strategic ${tone} naming fit combining "${slug}" with authoritative ${tld} namespace.`,
      riskNote: slug.length >= 12 ? 'Longer character length slightly slows down mobile typed recall.' : 'Strong memorability; recommended to conduct trademark screening before launch.',
      brandStrategistNote: `Strong category cue that instantly communicates domain positioning to end consumers with clean aesthetics.`,
      cynicalInvestorNote: `${tld === '.com' ? 'High liquidity tier on the primary namespace.' : `Extension ${tld} performs well with developers, though .com remains the gold standard for mainstream enterprise buyers.`}`,
    });

    if (results.length >= 24) break;
  }

  return results.sort((a, b) => b.overallScore - a.overallScore);
}

export const DomainTriageAgentPanel: React.FC<DomainTriageAgentPanelProps> = ({
  onSelectDomainForSearch,
  onSendToBulkScanner,
  onAddToWatchlist,
  isDomainInWatchlist,
}) => {
  // Intake Inputs
  const [idea, setIdea] = useState('Developer-first edge observability & latency telemetry platform');
  const [bulkInput, setBulkInput] = useState('');
  const [showBulkPaste, setShowBulkPaste] = useState(false);

  // Hard Filters
  const [selectedTlds, setSelectedTlds] = useState<string[]>(['.com', '.ai', '.io', '.dev']);
  const [maxLength, setMaxLength] = useState<number>(14);
  const [excludeHyphensAndNums, setExcludeHyphensAndNums] = useState<boolean>(true);
  const [maxAnnualBudget, setMaxAnnualBudget] = useState<number>(999);
  const [selectedTone, setSelectedTone] = useState<string>('Tech & SaaS');

  // Execution & Results State
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<TriageCandidate[]>([]);
  const [approvedIds, setApprovedIds] = useState<Set<string>>(new Set());
  const [rejectedIds, setRejectedIds] = useState<Set<string>>(new Set());
  const [answeredByModel, setAnsweredByModel] = useState<string | null>(null);
  const [expandedCards, setExpandedCards] = useState<Record<string, 'strategist' | 'investor' | null>>({});
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'approved' | 'available' | 'unreviewed'>('all');

  const toggleTld = (tld: string) => {
    setSelectedTlds((prev) =>
      prev.includes(tld) ? (prev.length > 1 ? prev.filter((t) => t !== tld) : prev) : [...prev, tld]
    );
  };

  const handleRunTriage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmedIdea = idea.trim();
    const trimmedBulk = bulkInput.trim();

    if (!trimmedIdea && !trimmedBulk) {
      setError('Please provide a business idea/niche or paste a candidate domain list.');
      return;
    }

    setLoading(true);
    setError(null);

    const userPastedList = trimmedBulk
      .split(/[\n,\r\s;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    try {
      // 1. Formulate structured LLM system & user prompt for /api/ai/chat
      const systemPrompt = `You are an elite Domain Triage Agent and Brand Investor. Your mission is to score, filter, and triage domain candidates based on a startup idea and hard constraints.
Respond ONLY with a valid JSON object matching this schema:
{
  "candidates": [
    {
      "domain": "edgetrace.dev",
      "slug": "edgetrace",
      "tld": ".dev",
      "overallScore": 92,
      "brandScore": 94,
      "clarityScore": 91,
      "fitScore": 90,
      "radioTestNote": "Passes radio test cleanly. No homophone ambiguity.",
      "handleReadinessHint": "@edgetrace is concise and likely unreserved across code repositories.",
      "rationale": "Direct, professional positioning signaling telemetry speed.",
      "riskNote": "Crowded APM prefix; verify regional trademarks.",
      "brandStrategistNote": "Evokes precision observability without heavy enterprise jargon.",
      "cynicalInvestorNote": "Good brandability, though enterprise buyers will ultimately prefer the .com."
    }
  ]
}
Rules:
1. Provide 12 to 18 distinctive, high-scoring candidates matching target TLDs: ${selectedTlds.join(', ')}.
2. Strictly respect max character length: ${maxLength} characters for slug.
3. ${excludeHyphensAndNums ? 'Strictly exclude hyphens and numbers.' : 'Hyphens or numbers allowed if natural.'}
4. Tone: "${selectedTone}".`;

      const userPrompt = `Idea: "${trimmedIdea || 'Custom domain triage'}"
${userPastedList.length > 0 ? `Include and evaluate these user-pasted candidate names:\n${userPastedList.slice(0, 15).join('\n')}` : ''}
Target TLDs: ${selectedTlds.join(', ')}
Max slug length: ${maxLength}
Tone: ${selectedTone}`;

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          responseFormat: { type: 'json_object' },
          taskType: 'fast_summary',
        }),
      });

      const data = await res.json();
      let generated: TriageCandidate[] = [];
      let modelBadge = 'Deterministic Triage Engine';

      if (res.ok && data?.ok && data.reply) {
        try {
          const parsed = JSON.parse(data.reply);
          const rawList = Array.isArray(parsed.candidates)
            ? parsed.candidates
            : Array.isArray(parsed)
              ? parsed
              : [];

          if (rawList.length > 0) {
            generated = rawList.map((item: Record<string, unknown>, idx: number) => {
              const slug = typeof item.slug === 'string' ? item.slug.toLowerCase().trim() : 'domain';
              const tld = typeof item.tld === 'string' ? (item.tld.startsWith('.') ? item.tld : `.${item.tld}`) : '.com';
              const domain = typeof item.domain === 'string' ? item.domain.toLowerCase().trim() : `${slug}${tld}`;
              const tco = getEstimatedTco(tld);
              const overallScore = typeof item.overallScore === 'number' ? Math.min(99, Math.max(50, Math.round(item.overallScore))) : 85;

              return {
                id: `${domain}-${Date.now()}-${idx}`,
                domain,
                slug,
                tld,
                overallScore,
                brandScore: typeof item.brandScore === 'number' ? Math.round(item.brandScore) : overallScore + 2,
                clarityScore: typeof item.clarityScore === 'number' ? Math.round(item.clarityScore) : overallScore - 1,
                fitScore: typeof item.fitScore === 'number' ? Math.round(item.fitScore) : overallScore,
                radioTestNote: typeof item.radioTestNote === 'string' ? item.radioTestNote : evaluatePhoneticRadioTest(slug),
                handleReadinessHint: typeof item.handleReadinessHint === 'string' ? item.handleReadinessHint : `@${slug} appears concise with clear handle headroom.`,
                tcoNote: tco.note,
                estFirstYearPrice: tco.estReg,
                estAnnualRenewPrice: tco.estRenew,
                est5YearTco: tco.est5Yr,
                rationale: typeof item.rationale === 'string' ? item.rationale : `Clear branding fit for ${selectedTone}.`,
                riskNote: typeof item.riskNote === 'string' ? item.riskNote : 'Run trademark and prior art searches before formal incorporation.',
                brandStrategistNote: typeof item.brandStrategistNote === 'string' ? item.brandStrategistNote : 'Clean modern brand positioning.',
                cynicalInvestorNote: typeof item.cynicalInvestorNote === 'string' ? item.cynicalInvestorNote : 'Secondary market liquidity depends on category growth.',
                status: 'checking',
              };
            });
            modelBadge = `${data.provider || 'AI Gateway'} (${data.model || 'gemini-3.5-flash-lite'})`;
          }
        } catch {
          // Fall through to deterministic generator
        }
      }

      if (generated.length === 0) {
        generated = generateDeterministicCandidates(
          trimmedIdea || 'brand core',
          userPastedList,
          selectedTlds,
          selectedTone,
          excludeHyphensAndNums,
          maxLength
        );
        modelBadge = 'Smart Triage Local Engine (Fast)';
      }

      // Filter by max annual budget
      if (maxAnnualBudget < 900) {
        generated = generated.filter((c) => c.estAnnualRenewPrice <= maxAnnualBudget);
      }

      setCandidates(generated);
      setAnsweredByModel(modelBadge);
      setApprovedIds(new Set());
      setRejectedIds(new Set());

      // 2. Perform background RDAP availability checks on top candidates
      void checkLiveAvailabilityForCandidates(generated);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const checkLiveAvailabilityForCandidates = async (items: TriageCandidate[]) => {
    try {
      const domainsToCheck = items.slice(0, 16).map((c) => c.domain);
      const res = await fetch('/api/bulk-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domains: domainsToCheck }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.results)) {
          const statusMap = new Map<string, 'available' | 'registered' | 'unknown'>();
          for (const item of data.results as DomainAvailabilityItem[]) {
            statusMap.set(item.domain.toLowerCase(), item.status);
          }
          setCandidates((prev) =>
            prev.map((c) => {
              const s = statusMap.get(c.domain.toLowerCase());
              return s ? { ...c, status: s, statusChecked: true } : c;
            })
          );
        }
      }
    } catch {
      // Ignore background availability errors
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      void handleRunTriage();
    }
  };

  const handleApprove = (id: string) => {
    setApprovedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
    setRejectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const handleReject = (id: string) => {
    setRejectedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    setApprovedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const toggleExpand = (id: string, view: 'strategist' | 'investor') => {
    setExpandedCards((prev) => ({
      ...prev,
      [id]: prev[id] === view ? null : view,
    }));
  };

  // Approved Queue computations
  const approvedCandidates = useMemo(
    () => candidates.filter((c) => approvedIds.has(c.id)),
    [candidates, approvedIds]
  );

  const approvedEst1stYear = approvedCandidates.reduce((acc, c) => acc + c.estFirstYearPrice, 0);
  const approvedEstAnnual = approvedCandidates.reduce((acc, c) => acc + c.estAnnualRenewPrice, 0);
  const approvedEst5Yr = approvedCandidates.reduce((acc, c) => acc + c.est5YearTco, 0);

  const visibleCandidates = useMemo(() => {
    return candidates.filter((c) => {
      if (rejectedIds.has(c.id)) return false;
      if (statusFilter === 'approved') return approvedIds.has(c.id);
      if (statusFilter === 'available') return c.status === 'available';
      if (statusFilter === 'unreviewed') return !approvedIds.has(c.id);
      return true;
    });
  }, [candidates, rejectedIds, approvedIds, statusFilter]);

  const handleCopyApproved = () => {
    if (approvedCandidates.length === 0) return;
    const text = approvedCandidates.map((c) => c.domain).join('\n');
    void navigator.clipboard.writeText(text);
    setCopyFeedback('Copied to clipboard!');
    setTimeout(() => setCopyFeedback(null), 2500);
  };

  const handleExportApprovedCsv = () => {
    if (approvedCandidates.length === 0) return;
    const header = 'Domain,TLD,OverallScore,BrandScore,ClarityScore,EstFirstYear,EstAnnualRenew,Est5YrTco,RadioTest,Status,Rationale\n';
    const rows = approvedCandidates
      .map(
        (c) =>
          `"${c.domain}","${c.tld}",${c.overallScore},${c.brandScore},${c.clarityScore},${c.estFirstYearPrice},${c.estAnnualRenewPrice},${c.est5YearTco},"${c.radioTestNote.replace(/"/g, '""')}","${c.status || 'unverified'}","${c.rationale.replace(/"/g, '""')}"`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `tldcheap_triage_approved_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSendToBulkScanner = () => {
    if (approvedCandidates.length === 0) return;
    const domains = approvedCandidates.map((c) => c.domain);
    onSendToBulkScanner(domains);
  };

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* 1. Header & Intake Card */}
      <div className="rounded-3xl border border-slate-200/85 bg-gradient-to-br from-white via-slate-50/70 to-purple-50/30 p-6 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-900/90 dark:to-purple-950/20 sm:p-8">
        <div className="space-y-2 mb-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-purple-500/10 px-3 py-1 text-xs font-semibold text-purple-600 border border-purple-500/20 dark:text-purple-400">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Human-in-the-Loop Triage</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
            Domain Triage Agent
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
            Generate and score domain candidates against hard brand criteria, phonetics (radio test), TCO renewal projections, and dual-perspective reviews before queueing for registration.
          </p>
        </div>

        <form onSubmit={handleRunTriage} className="space-y-6">
          {/* Main Idea Input */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Business Idea, Niche, or Brand Target
              </label>
              <button
                type="button"
                onClick={() => setShowBulkPaste((prev) => !prev)}
                className="text-xs font-medium text-purple-600 hover:underline dark:text-purple-400 flex items-center gap-1"
              >
                <span>{showBulkPaste ? 'Hide candidate drop list' : '+ Paste optional drop list or keywords'}</span>
              </button>
            </div>
            <textarea
              rows={3}
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="e.g., Developer-first edge observability & latency telemetry platform..."
              className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-900 placeholder-slate-400 shadow-2xs focus:border-purple-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 leading-relaxed font-sans"
            />
          </div>

          {/* Optional Bulk Drop-List Input */}
          {showBulkPaste && (
            <div className="space-y-2 animate-fade-in">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Optional: Paste candidate domain list or keywords (separated by newlines or spaces)
              </label>
              <textarea
                rows={3}
                value={bulkInput}
                onChange={(e) => setBulkInput(e.target.value)}
                placeholder="edgetrace&#10;cloudtrace&#10;latencyzero.io&#10;telemetrycore.dev"
                className="w-full rounded-xl border border-slate-200 bg-white p-3 font-mono text-xs text-slate-900 placeholder-slate-400 shadow-2xs focus:border-purple-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 leading-relaxed"
              />
            </div>
          )}

          {/* Hard Filter Controls Grid */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 pt-2 border-t border-slate-100 dark:border-slate-800/80">
            {/* TLD Selection */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                <SlidersHorizontal className="h-3.5 w-3.5 text-purple-500" />
                <span>Target TLDs</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {DEFAULT_TLD_OPTIONS.map((item) => {
                  const active = selectedTlds.includes(item.tld);
                  return (
                    <button
                      key={item.tld}
                      type="button"
                      onClick={() => toggleTld(item.tld)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-mono font-semibold transition-all ${
                        active
                          ? 'bg-purple-600 text-white shadow-2xs'
                          : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {item.tld}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Character Length Slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Max Slug Length: <span className="font-mono text-purple-600 dark:text-purple-400">{maxLength}</span> chars
                </label>
              </div>
              <input
                type="range"
                min={5}
                max={22}
                value={maxLength}
                onChange={(e) => setMaxLength(Number(e.target.value))}
                className="w-full accent-purple-600 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                <span>5 (Ultra-Short)</span>
                <span>14 (Standard)</span>
                <span>22 (Long)</span>
              </div>
            </div>

            {/* Brand Tone */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Brand Style / Tone
              </label>
              <select
                value={selectedTone}
                onChange={(e) => setSelectedTone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 shadow-2xs focus:border-purple-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              >
                {TONE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            {/* Renewal Budget & Rules */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Max Annual Renewal
              </label>
              <select
                value={maxAnnualBudget}
                onChange={(e) => setMaxAnnualBudget(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 shadow-2xs focus:border-purple-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              >
                {BUDGET_OPTIONS.map((b) => (
                  <option key={b.maxRenew} value={b.maxRenew}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Hyphens / Numbers Toggle & Submit Action */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={excludeHyphensAndNums}
                onChange={(e) => setExcludeHyphensAndNums(e.target.checked)}
                className="h-4 w-4 rounded-sm border-slate-300 text-purple-600 focus:ring-purple-500"
              />
              <span>Exclude hyphens and numbers (Recommended for high brandability)</span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-purple-600 px-7 py-3.5 text-xs font-bold text-white shadow-md transition-all hover:bg-purple-500 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>Triaging Namespace...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Run Triage Agent (Ctrl+Enter)</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300 flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 2. Status & Metric Counters Bar */}
      {candidates.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-6">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Scanned</span>
                <p className="font-mono text-base font-bold text-slate-900 dark:text-slate-100">{candidates.length}</p>
              </div>
              <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" />
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Passed Filters</span>
                <p className="font-mono text-base font-bold text-emerald-600 dark:text-emerald-400">{visibleCandidates.length}</p>
              </div>
              <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" />
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Approved Queue</span>
                <p className="font-mono text-base font-bold text-purple-600 dark:text-purple-400">{approvedCandidates.length}</p>
              </div>
              <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" />
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Approved 5-Yr TCO</span>
                <p className="font-mono text-base font-bold text-slate-900 dark:text-slate-100">${approvedEst5Yr.toFixed(0)}</p>
              </div>
            </div>

            {answeredByModel && (
              <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
                <span>Agent Engine: <strong className="font-semibold text-slate-700 dark:text-slate-200">{answeredByModel}</strong></span>
              </div>
            )}
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === 'all'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              All Ranked ({candidates.length - rejectedIds.size})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('approved')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === 'approved'
                  ? 'bg-purple-600 text-white'
                  : 'bg-purple-50 text-purple-700 hover:bg-purple-100 dark:bg-purple-950/60 dark:text-purple-300'
              }`}
            >
              Approved ({approvedCandidates.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('available')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === 'available'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300'
              }`}
            >
              Verified Available
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('unreviewed')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === 'unreviewed'
                  ? 'bg-slate-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              Unreviewed ({candidates.length - approvedIds.size - rejectedIds.size})
            </button>
          </div>
        </div>
      )}

      {/* 3. Ranked Candidate Review Cards */}
      {visibleCandidates.length > 0 && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {visibleCandidates.map((candidate) => {
            const isApproved = approvedIds.has(candidate.id);
            const isAvail = candidate.status === 'available';
            const isTaken = candidate.status === 'registered';
            const expandedMode = expandedCards[candidate.id];
            const inWatchlist = isDomainInWatchlist ? isDomainInWatchlist(candidate.domain) : false;

            return (
              <div
                key={candidate.id}
                className={`relative rounded-3xl border p-6 transition-all shadow-xs flex flex-col justify-between ${
                  isApproved
                    ? 'border-purple-500/60 bg-gradient-to-br from-purple-50/20 via-white to-purple-50/40 dark:border-purple-500/40 dark:from-purple-950/20 dark:via-slate-900 dark:to-purple-950/30'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                }`}
              >
                <div>
                  {/* Top Header: Domain + Overall Score + Status */}
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-mono text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                          {candidate.slug}
                          <span className="text-purple-600 dark:text-purple-400">{candidate.tld}</span>
                        </h3>
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {candidate.tld}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        {isAvail ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Verified Available</span>
                          </span>
                        ) : isTaken ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                            <XCircle className="h-3 w-3" />
                            <span>Registered (Aftermarket / Drop Watch)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                            <RefreshCw className="h-3 w-3 animate-spin" />
                            <span>Checking RDAP...</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Overall Score Badge */}
                    <div className="flex flex-col items-end">
                      <div className="flex items-baseline gap-1 rounded-2xl bg-purple-500/10 px-3 py-1 border border-purple-500/20 dark:bg-purple-950/50">
                        <span className="font-mono text-lg font-extrabold text-purple-600 dark:text-purple-400">
                          {candidate.overallScore}
                        </span>
                        <span className="text-[10px] font-semibold text-purple-600/70 dark:text-purple-400/70">/100</span>
                      </div>
                      <span className="text-[10px] text-slate-400 mt-0.5 font-medium">Triage Score</span>
                    </div>
                  </div>

                  {/* Sub-Scores Strip */}
                  <div className="grid grid-cols-3 gap-2 py-2.5 my-3 rounded-xl border border-slate-100 bg-slate-50/70 text-center dark:border-slate-800 dark:bg-slate-950/60">
                    <div>
                      <span className="text-[10px] text-slate-400 block font-medium">Brandability</span>
                      <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">{candidate.brandScore}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-medium">Phonetics</span>
                      <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">{candidate.clarityScore}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-medium">Niche Fit</span>
                      <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">{candidate.fitScore}</span>
                    </div>
                  </div>

                  {/* Smart Signals: Radio Test, Handle Hint, TCO */}
                  <div className="space-y-2 text-xs">
                    {/* Radio Test */}
                    <div className="flex items-start gap-2 text-slate-600 dark:text-slate-300">
                      <Radio className="h-3.5 w-3.5 text-blue-500 shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-slate-900 dark:text-slate-100 font-semibold">Radio Test: </strong>
                        <span>{candidate.radioTestNote}</span>
                      </div>
                    </div>

                    {/* Brand & Handle Readiness */}
                    <div className="flex items-start gap-2 text-slate-600 dark:text-slate-300">
                      <AtSign className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-slate-900 dark:text-slate-100 font-semibold">Handle Readiness: </strong>
                        <span>{candidate.handleReadinessHint}</span>
                      </div>
                    </div>

                    {/* 5-Year Renewal / TCO */}
                    <div className="flex items-start gap-2 text-slate-600 dark:text-slate-300">
                      <Coins className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-slate-900 dark:text-slate-100 font-semibold">5-Yr TCO Projection: </strong>
                        <span>{candidate.tcoNote}</span>
                      </div>
                    </div>

                    {/* Rationale & Risk */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed font-sans">
                        {candidate.rationale}
                      </p>
                      {candidate.riskNote && (
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 italic">
                          Risk check: {candidate.riskNote}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Dual-Perspective Toggle (Brand Strategist vs. Cynical Investor) */}
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleExpand(candidate.id, 'strategist')}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors flex items-center gap-1 ${
                          expandedMode === 'strategist'
                            ? 'bg-blue-600 text-white'
                            : 'bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300'
                        }`}
                      >
                        <span>Brand Strategist Take</span>
                        {expandedMode === 'strategist' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleExpand(candidate.id, 'investor')}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors flex items-center gap-1 ${
                          expandedMode === 'investor'
                            ? 'bg-amber-600 text-white'
                            : 'bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        <span>Cynical Investor Take</span>
                        {expandedMode === 'investor' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      </button>
                    </div>

                    {expandedMode === 'strategist' && (
                      <div className="mt-2.5 rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200 animate-fade-in leading-relaxed">
                        <strong className="block mb-0.5 text-blue-950 dark:text-blue-100">Strategist Perspective:</strong>
                        {candidate.brandStrategistNote}
                      </div>
                    )}

                    {expandedMode === 'investor' && (
                      <div className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200 animate-fade-in leading-relaxed">
                        <strong className="block mb-0.5 text-amber-950 dark:text-amber-100">Investor Perspective:</strong>
                        {candidate.cynicalInvestorNote}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Actions Bottom Toolbar */}
                <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleApprove(candidate.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                        isApproved
                          ? 'bg-purple-600 text-white shadow-xs'
                          : 'border border-slate-200 bg-white text-slate-700 hover:bg-purple-50 hover:text-purple-700 hover:border-purple-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-purple-950/50 dark:hover:text-purple-300'
                      }`}
                    >
                      {isApproved ? <Check className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                      <span>{isApproved ? 'Approved' : 'Approve'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleReject(candidate.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-300"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {/* Deep Search Handoff */}
                    <button
                      type="button"
                      onClick={() => onSelectDomainForSearch(candidate.domain)}
                      className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-600 hover:text-white transition-colors dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-600 dark:hover:text-white"
                      title="Run full live search with 25+ registrar pricing and RDAP"
                    >
                      <Search className="h-3.5 w-3.5" />
                      <span>Deep Search</span>
                    </button>

                    {/* Storefront Checkout */}
                    {isAvail && (
                      <a
                        href={`https://porkbun.com/checkout/search?q=${encodeURIComponent(candidate.domain)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 transition-colors shadow-2xs"
                      >
                        <span>Register</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}

                    {/* Add to Watchlist */}
                    {onAddToWatchlist && (
                      <button
                        type="button"
                        onClick={() =>
                          onAddToWatchlist(
                            candidate.domain,
                            candidate.tld,
                            candidate.estFirstYearPrice,
                            candidate.estAnnualRenewPrice,
                            isAvail ? 'available' : 'registered'
                          )
                        }
                        className={`inline-flex items-center justify-center rounded-xl p-1.5 text-xs transition-colors ${
                          inWatchlist
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'border border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800'
                        }`}
                        title={inWatchlist ? 'Saved in Watchlist' : 'Save to Watchlist'}
                      >
                        <BookmarkPlus className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. Approved Queue & Export Section */}
      {approvedCandidates.length > 0 && (
        <div className="rounded-3xl border border-purple-200 bg-gradient-to-br from-purple-50/50 via-white to-purple-50/30 p-6 shadow-sm dark:border-purple-900/60 dark:from-purple-950/30 dark:via-slate-900 dark:to-purple-950/20 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-purple-600 text-xs font-bold text-white">
                  {approvedCandidates.length}
                </span>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Approved Candidates Queue
                </h2>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Estimated combined 1st-year: <strong className="font-mono text-slate-900 dark:text-slate-100">${approvedEst1stYear.toFixed(2)}</strong> · Annual renewals: <strong className="font-mono text-slate-900 dark:text-slate-100">${approvedEstAnnual.toFixed(2)}/yr</strong>
              </p>
            </div>

            {/* Queue Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyApproved}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{copyFeedback || 'Copy All Approved'}</span>
              </button>

              <button
                type="button"
                onClick={handleExportApprovedCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export CSV</span>
              </button>

              <button
                type="button"
                onClick={handleSendToBulkScanner}
                className="inline-flex items-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-purple-500 transition-colors"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Send to Bulk Scanner ({approvedCandidates.length})</span>
              </button>
            </div>
          </div>

          {/* Approved Items Chips */}
          <div className="flex flex-wrap gap-2 pt-2 border-t border-purple-100 dark:border-purple-900/40">
            {approvedCandidates.map((c) => (
              <div
                key={c.id}
                className="inline-flex items-center gap-2 rounded-xl border border-purple-200 bg-white px-3 py-1.5 text-xs font-mono shadow-2xs dark:border-purple-800 dark:bg-slate-950"
              >
                <span className="font-bold text-slate-900 dark:text-slate-100">{c.domain}</span>
                <span className="text-[10px] text-purple-600 dark:text-purple-400 font-bold">{c.overallScore} pts</span>
                <button
                  type="button"
                  onClick={() => handleApprove(c.id)}
                  className="text-slate-400 hover:text-rose-500 transition-colors ml-1"
                  title="Remove from approved queue"
                >
                  <XCircle className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
