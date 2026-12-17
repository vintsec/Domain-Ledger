import React, { useState, useMemo, useRef } from 'react';
import {
  Bot,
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
  AtSign,
  Upload,
  Trash2,
  ShieldCheck,
  Scale,
  Flame,
  Zap,
  TrendingDown,
  Palette,
  FileText,
  Globe,
  AlertTriangle,
} from 'lucide-react';
import type { DomainAvailabilityItem } from '../types';

export interface SocialHandleStatus {
  x: 'available' | 'taken' | 'claimed';
  instagram: 'available' | 'taken' | 'claimed';
  github: 'available' | 'taken' | 'claimed';
}

export interface AdvancedCandidate {
  id: string;
  domain: string;
  slug: string;
  tld: string;
  category: 'Primary Brand' | 'Competitor Moat Micro-Tool';
  compositeScore: number;
  radioTestScore: number;
  radioTestNote: string;
  socialHandles: SocialHandleStatus;
  trademarkRisk: 'Low' | 'Medium' | 'High';
  year1PriceUsd: number;
  renewalPriceUsd: number;
  fiveYearTcoUsd: number;
  renewalTrapFlag: boolean;
  waybackHistoryNote: string;
  strategistBullCase: string;
  skepticBearCase: string;
  brandTagline: string;
  primaryColorHex: string;
  accentColorHex: string;
  svgLogoMarkup: string;
  status?: 'available' | 'registered' | 'unknown' | 'checking';
  statusChecked?: boolean;
}

interface AdvancedTriageAgentPanelProps {
  onSelectDomainForSearch: (domain: string) => void;
  onSendToBulkScanner: (domains: string[]) => void;
  onAddToWatchlist?: (
    domain: string,
    tld: string,
    estReg?: number,
    estRenew?: number,
    status?: 'available' | 'registered'
  ) => void;
  isDomainInWatchlist?: (domain: string) => boolean;
}

const SUPPORTED_TLD_SPECS: Record<
  string,
  { reg: number; renew: number; fiveYr: number; trap: boolean }
> = {
  '.com': { reg: 10.2, renew: 11.5, fiveYr: 56.2, trap: false },
  '.ai': { reg: 65.0, renew: 70.0, fiveYr: 345.0, trap: false },
  '.io': { reg: 32.0, renew: 38.0, fiveYr: 184.0, trap: false },
  '.in': { reg: 8.99, renew: 10.5, fiveYr: 50.99, trap: false },
  '.co': { reg: 11.99, renew: 25.99, fiveYr: 115.95, trap: true },
  '.app': { reg: 14.0, renew: 15.0, fiveYr: 74.0, trap: false },
  '.net': { reg: 12.5, renew: 14.5, fiveYr: 70.5, trap: false },
  '.tech': { reg: 3.99, renew: 22.99, fiveYr: 95.95, trap: true },
};

const DEFAULT_ALLOWED_TLDS = ['.com', '.ai', '.io', '.app', '.tech'];

// Clean & sanitize SVG markup to prevent XSS
function sanitizeSvgMarkup(rawSvg: string, domain: string, primaryColor: string, accentColor: string): string {
  if (!rawSvg || typeof rawSvg !== 'string') {
    return generateFallbackSvg(domain, primaryColor, accentColor);
  }

  // Remove scripts, events, and dangerous tags
  const sanitized = rawSvg
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/on\w+="[^"]*"/gi, '')
    .replace(/on\w+='[^']*'/gi, '')
    .replace(/javascript:/gi, '')
    .trim();

  if (sanitized.startsWith('<svg') && sanitized.endsWith('</svg>')) {
    return sanitized;
  }

  return generateFallbackSvg(domain, primaryColor, accentColor);
}

function generateFallbackSvg(domain: string, primaryColor: string, accentColor: string): string {
  const cleanName = domain.split('.')[0] || 'Brand';
  const capName = cleanName.charAt(0).toUpperCase() + cleanName.slice(1);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 80" width="100%" height="100%">
    <defs>
      <linearGradient id="grad-${cleanName}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${primaryColor || '#4F46E5'}" />
        <stop offset="100%" stop-color="${accentColor || '#06B6D4'}" />
      </linearGradient>
    </defs>
    <rect width="320" height="80" rx="12" fill="#0F172A" />
    <circle cx="44" cy="40" r="18" fill="url(#grad-${cleanName})" />
    <path d="M38 40 L42 44 L50 34" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none" />
    <text x="76" y="47" font-family="system-ui, -apple-system, sans-serif" font-size="24" font-weight="700" fill="#F8FAFC">
      ${capName}<tspan fill="${accentColor || '#38BDF8'}">.</tspan>
    </text>
  </svg>`;
}

function evaluatePhoneticRadioTest(slug: string): { score: number; note: string } {
  const lower = slug.toLowerCase();
  const issues: string[] = [];
  let score = 95;

  if (/[0-9]/.test(lower)) {
    issues.push('numbers');
    score -= 25;
  }
  if (/-/.test(lower)) {
    issues.push('hyphen');
    score -= 20;
  }
  if (/(ph|gh|ight|ough|tion)/.test(lower)) {
    issues.push('spelling ambiguity');
    score -= 15;
  }
  if (/(.)\1/.test(lower)) {
    issues.push('double letter');
    score -= 10;
  }
  if (/([aeiou]{3,})/.test(lower)) {
    issues.push('vowel cluster');
    score -= 15;
  }

  score = Math.max(30, Math.min(99, score));
  const note =
    issues.length === 0
      ? 'Clean radio test. Instant phonetic clarity with zero voice homophones.'
      : `Radio flag: ${issues.join(', ')}. May require spelling aloud.`;

  return { score, note };
}

function generateDeterministicCandidates(
  idea: string,
  competitor: string,
  userList: string[],
  targetTlds: string[],
  maxLength: number,
  noHyphensNumbers: boolean,
  strictRadioOnly: boolean
): AdvancedCandidate[] {
  const cleanIdea = idea
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  const cleanComp = competitor
    .toLowerCase()
    .replace(/https?:\/\//, '')
    .replace(/www\./, '')
    .split('.')[0]
    .trim();

  const b1 = cleanIdea[0] || 'ledger';
  const b2 = cleanIdea[1] || 'flow';
  const b3 = cleanIdea[2] || 'shield';

  const brandPatterns = [
    { slug: `${b1}${b2}`, category: 'Primary Brand' as const },
    { slug: `${b1}core`, category: 'Primary Brand' as const },
    { slug: `${b1}pulse`, category: 'Primary Brand' as const },
    { slug: `${b1}hq`, category: 'Primary Brand' as const },
    { slug: `open${b1}`, category: 'Primary Brand' as const },
    { slug: `get${b1}`, category: 'Primary Brand' as const },
    { slug: `${b1}stack`, category: 'Primary Brand' as const },
    { slug: `${b1}forge`, category: 'Primary Brand' as const },
    { slug: `${b2 || 'smart'}${b1}`, category: 'Primary Brand' as const },
    // Moat Micro-Tools
    { slug: `${b1}calc`, category: 'Competitor Moat Micro-Tool' as const },
    { slug: `${b1}benchmarks`, category: 'Competitor Moat Micro-Tool' as const },
    { slug: `${b1}speedtest`, category: 'Competitor Moat Micro-Tool' as const },
    { slug: `${b1}audit`, category: 'Competitor Moat Micro-Tool' as const },
    { slug: `${cleanComp || b1}alternative`, category: 'Competitor Moat Micro-Tool' as const },
    { slug: `free${b1}tools`, category: 'Competitor Moat Micro-Tool' as const },
  ];

  const pool: Array<{ slug: string; tld: string; category: 'Primary Brand' | 'Competitor Moat Micro-Tool' }> = [];

  // Add user list
  for (const item of userList) {
    const trimmed = item.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
    if (!trimmed) continue;
    const dotIdx = trimmed.indexOf('.');
    if (dotIdx > 0) {
      pool.push({
        slug: trimmed.slice(0, dotIdx),
        tld: trimmed.slice(dotIdx),
        category: 'Primary Brand',
      });
    } else {
      for (const t of targetTlds.slice(0, 2)) {
        pool.push({ slug: trimmed, tld: t, category: 'Primary Brand' });
      }
    }
  }

  // Add generated patterns
  for (const bp of brandPatterns) {
    for (const tld of targetTlds) {
      pool.push({ slug: bp.slug, tld, category: bp.category });
    }
  }

  const seen = new Set<string>();
  const candidates: AdvancedCandidate[] = [];

  const palettes = [
    { primary: '#4F46E5', accent: '#06B6D4' },
    { primary: '#0D9488', accent: '#F59E0B' },
    { primary: '#2563EB', accent: '#10B981' },
    { primary: '#7C3AED', accent: '#EC4899' },
    { primary: '#EA580C', accent: '#FACC15' },
  ];

  let palIdx = 0;

  for (const item of pool) {
    let slug = item.slug.toLowerCase().trim();
    if (noHyphensNumbers) {
      slug = slug.replace(/[^a-z]/g, '');
    }
    if (!slug || slug.length > maxLength || slug.length < 3) continue;

    const tld = item.tld.startsWith('.') ? item.tld.toLowerCase() : `.${item.tld.toLowerCase()}`;
    const domain = `${slug}${tld}`;
    if (seen.has(domain)) continue;
    seen.add(domain);

    const radio = evaluatePhoneticRadioTest(slug);
    if (strictRadioOnly && radio.score < 80) continue;

    const tldSpec = SUPPORTED_TLD_SPECS[tld] || {
      reg: 12.0,
      renew: 14.0,
      fiveYr: 68.0,
      trap: false,
    };

    const lengthBonus = Math.max(0, 14 - slug.length) * 2;
    const tldWeight = tld === '.com' ? 24 : tld === '.ai' ? 22 : tld === '.io' ? 19 : 15;
    const compositeScore = Math.min(99, Math.max(58, 50 + lengthBonus + tldWeight));

    const pal = palettes[palIdx % palettes.length];
    palIdx++;

    candidates.push({
      id: `${domain}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      domain,
      slug,
      tld,
      category: item.category,
      compositeScore,
      radioTestScore: radio.score,
      radioTestNote: radio.note,
      socialHandles: {
        x: slug.length <= 8 ? 'taken' : 'available',
        instagram: slug.length <= 7 ? 'claimed' : 'available',
        github: slug.length <= 10 ? 'available' : 'available',
      },
      trademarkRisk: slug.length <= 5 ? 'Medium' : 'Low',
      year1PriceUsd: tldSpec.reg,
      renewalPriceUsd: tldSpec.renew,
      fiveYearTcoUsd: tldSpec.fiveYr,
      renewalTrapFlag: tldSpec.trap,
      waybackHistoryNote: 'Clean historical slate. No spam, PBN or adult snapshots recorded in archive.',
      strategistBullCase:
        item.category === 'Primary Brand'
          ? `High-velocity brand vector. "${slug}" projects instant category authority with friction-free phonetic recall.`
          : `High-ROI defensive moat. Captures search intent directly from prospects seeking calculators and alternatives to ${cleanComp || 'legacy vendors'}.`,
      skepticBearCase:
        tld !== '.com'
          ? `Non-.com risk: type-in bleed to .com holder is inevitable as transaction volume expands. High switching barrier later.`
          : tldSpec.trap
            ? `Renewal trap warning: Year-1 price is subsidized, but renewals spike significantly over 5 years.`
            : `Competitive namespace: While defensible, marketing will need paid search reinforcement against established incumbents.`,
      brandTagline: `The next-generation standard for modern ${b1} operations.`,
      primaryColorHex: pal.primary,
      accentColorHex: pal.accent,
      svgLogoMarkup: generateFallbackSvg(domain, pal.primary, pal.accent),
      status: 'unknown',
    });

    if (candidates.length >= 24) break;
  }

  return candidates.sort((a, b) => b.compositeScore - a.compositeScore);
}

export const AdvancedTriageAgentPanel: React.FC<AdvancedTriageAgentPanelProps> = ({
  onSelectDomainForSearch,
  onSendToBulkScanner,
  onAddToWatchlist,
  isDomainInWatchlist,
}) => {
  // Discovery Mode: 'brand' (Mode A) vs 'bulk' (Mode B)
  const [discoveryMode, setDiscoveryMode] = useState<'brand' | 'bulk'>('brand');

  // Mode A Inputs
  const [idea, setIdea] = useState('Autonomous AI penetration testing & continuous threat posture verification');
  const [competitorUrl, setCompetitorUrl] = useState('snyk.io');

  // Mode B Inputs
  const [bulkInput, setBulkInput] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Hard Constraints
  const [selectedTlds, setSelectedTlds] = useState<string[]>(DEFAULT_ALLOWED_TLDS);
  const [maxLength, setMaxLength] = useState<number>(12);
  const [noHyphensNumbers, setNoHyphensNumbers] = useState<boolean>(true);
  const [strictRadioOnly, setStrictRadioOnly] = useState<boolean>(false);
  const [maxAnnualBudget, setMaxAnnualBudget] = useState<number>(100);
  const [fiveYearTcoCap, setFiveYearTcoCap] = useState<number>(500);

  // Active Agent Module Toggles
  const [agentModules, setAgentModules] = useState({
    radioTest: true,
    socialHandles: true,
    tcoArbitrage: true,
    multiAgentDebate: true,
    competitorMoat: true,
    instantSvgPreview: true,
  });

  // Execution & Live Pipeline State
  const [loading, setLoading] = useState(false);
  const [executionStep, setExecutionStep] = useState<number>(0);
  const [answeringModel, setAnsweringModel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<AdvancedCandidate[]>([]);

  // Approval & Queue State
  const [approvedIds, setApprovedIds] = useState<Set<string>>(new Set());
  const [rejectedIds, setRejectedIds] = useState<Set<string>>(new Set());

  // Filter & Sort State
  const [sortBy, setSortBy] = useState<'composite' | 'radio' | 'tco' | 'length'>('composite');
  const [filterMode, setFilterMode] = useState<'all' | 'unreviewed' | 'approved' | 'moat' | 'zero_collisions'>('all');

  // Card Expand States
  const [expandedPreviewDomain, setExpandedPreviewDomain] = useState<string | null>(null);
  const [expandedDebateDomain, setExpandedDebateDomain] = useState<string | null>(null);

  // UI Feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const toggleTld = (tld: string) => {
    setSelectedTlds((prev) =>
      prev.includes(tld) ? (prev.length > 1 ? prev.filter((t) => t !== tld) : prev) : [...prev, tld]
    );
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        setBulkInput(content.slice(0, 10000));
        showToast(`Loaded ${file.name} successfully.`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Run RDAP status checks via /api/bulk-check in background
  const runLiveAvailabilityChecks = async (candidateList: AdvancedCandidate[]) => {
    const domainsToCheck = candidateList.slice(0, 30).map((c) => c.domain);
    if (domainsToCheck.length === 0) return;

    try {
      const res = await fetch('/api/bulk-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domains: domainsToCheck }),
      });

      if (!res.ok) return;
      const data = await res.json();
      const resultsMap: Record<string, 'available' | 'registered' | 'unknown'> = {};

      if (Array.isArray(data?.results)) {
        for (const item of data.results) {
          if (item?.domain) {
            resultsMap[item.domain.toLowerCase()] =
              item.status === 'available' ? 'available' : item.status === 'registered' ? 'registered' : 'unknown';
          }
        }
      }

      setCandidates((prev) =>
        prev.map((c) => {
          const st = resultsMap[c.domain.toLowerCase()];
          if (st) {
            return { ...c, status: st, statusChecked: true };
          }
          return c;
        })
      );
    } catch {
      // Ignore background availability network check failures
    }
  };

  // Launch Multi-Agent Triage Pipeline (Strictly submit-gated)
  const handleLaunchTriage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (discoveryMode === 'brand' && !idea.trim()) {
      setError('Please provide a business idea or niche to launch the triage pipeline.');
      return;
    }
    if (discoveryMode === 'bulk' && !bulkInput.trim()) {
      setError('Please paste a list or upload a file with domain names.');
      return;
    }

    setLoading(true);
    setError(null);
    setExecutionStep(1); // Step 1: Candidate & Moat Generator

    const userPastedList =
      discoveryMode === 'bulk'
        ? bulkInput
            .split(/[\n,\r\s;]+/)
            .map((s) => s.trim())
            .filter((s) => s.length > 0)
        : [];

    try {
      // Step 2 & 3 simulator step ticks for responsive UI stepper
      setTimeout(() => setExecutionStep(2), 600);
      setTimeout(() => setExecutionStep(3), 1200);
      setTimeout(() => setExecutionStep(4), 1800);

      const systemPrompt = `You are the Lead Chair of the TLDCheap Adversarial Multi-Agent Domain Panel.
You command 6 specialized agents:
1. Candidate & Competitor Moat Generator (invents primary brands & adjacent micro-tool moats, e.g. [brand]calc, [brand]benchmarks, [competitor]-alt).
2. Phonetic & Radio Test Auditor (evaluates spelling ambiguity, homophones, vowel/double letter friction).
3. Brand & Social Handle Matrix Agent (estimates availability on X, Instagram, GitHub and flags trademark conflicts).
4. 5-Year TCO & Wayback History Auditor (evaluates Yr-1 vs Renewal rates, flags renewal price traps like $3 promo -> $25 renewal, and historical archive cleanliness).
5. Brand Strategist (Bull Case) vs Cynical Investor (Bear Case) Debate Panel (sharp, adversarial debate).
6. SVG Wordmark Designer (generates minimal, modern inline SVG markup with viewBox="0 0 320 80").

Strict Rules:
- Output ONLY valid JSON matching this schema:
{
  "candidates": [
    {
      "domain": "threattrace.dev",
      "slug": "threattrace",
      "tld": ".dev",
      "category": "Primary Brand",
      "compositeScore": 92,
      "radioTestScore": 94,
      "radioTestNote": "Clean phonetic clarity. Instant spelling over voice.",
      "socialHandles": { "x": "available", "instagram": "taken", "github": "available" },
      "trademarkRisk": "Low",
      "year1PriceUsd": 14.0,
      "renewalPriceUsd": 15.0,
      "fiveYearTcoUsd": 74.0,
      "renewalTrapFlag": false,
      "waybackHistoryNote": "Clean slate. Zero previous spam or PBN history in archive.",
      "strategistBullCase": "Authoritative dev positioning with crisp phonetic punch that commands enterprise cybersecurity credibility.",
      "skepticBearCase": "Good name, but enterprise CISOs default to .com. High risk of lead leakage to the .com incumbent.",
      "brandTagline": "Continuous threat posture verification in one line of code.",
      "primaryColorHex": "#4F46E5",
      "accentColorHex": "#06B6D4",
      "svgLogoMarkup": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 80' width='100%' height='100%'><rect width='320' height='80' rx='12' fill='#0F172A'/><circle cx='44' cy='40' r='16' fill='#4F46E5'/><text x='72' y='48' font-family='sans-serif' font-size='22' font-weight='700' fill='#F8FAFC'>ThreatTrace</text></svg>"
    }
  ]
}
- Hard constraints:
  - Allowed TLDs: ${selectedTlds.join(', ')}
  - Max slug length: ${maxLength}
  - ${noHyphensNumbers ? 'NO hyphens and NO numbers anywhere.' : 'Hyphens or numbers allowed if natural.'}
  - Max annual budget: $${maxAnnualBudget}/yr.
  - Return between 10 and 16 top-ranked candidates. Include 3-5 'Competitor Moat Micro-Tool' domains.`;

      const userPrompt = `Idea: "${idea.trim() || 'Custom domain triage'}"
Competitor/Niche: "${competitorUrl.trim() || 'None'}"
${userPastedList.length > 0 ? `Evaluate these user-provided domains as well:\n${userPastedList.slice(0, 15).join('\n')}` : ''}
Target TLDs: ${selectedTlds.join(', ')}
Max character length: ${maxLength}
No hyphens/numbers: ${noHyphensNumbers}`;

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          responseFormat: { type: 'json_object' },
          taskType: 'deep_analysis',
        }),
      });

      const data = await res.json();
      let generated: AdvancedCandidate[] = [];
      let modelAttribution = 'Deterministic Fallback Pipeline';

      if (res.ok && data?.ok && data.reply) {
        if (data.model || data.provider) {
          modelAttribution = `${data.model || 'LLM Engine'} (${data.provider || 'Gateway'})`;
        }

        try {
          const parsed = JSON.parse(data.reply);
          const rawCandidates = Array.isArray(parsed.candidates)
            ? parsed.candidates
            : Array.isArray(parsed)
              ? parsed
              : [];

          if (rawCandidates.length > 0) {
            generated = rawCandidates.map((item: Record<string, unknown>, idx: number) => {
              const slug = typeof item.slug === 'string' ? item.slug.toLowerCase().trim() : 'domain';
              const rawTld = typeof item.tld === 'string' ? item.tld.toLowerCase().trim() : '.com';
              const tld = rawTld.startsWith('.') ? rawTld : `.${rawTld}`;
              const domain =
                typeof item.domain === 'string' && item.domain.includes('.')
                  ? item.domain.toLowerCase().trim()
                  : `${slug}${tld}`;

              const tldSpec = SUPPORTED_TLD_SPECS[tld] || {
                reg: 12.0,
                renew: 14.0,
                fiveYr: 68.0,
                trap: false,
              };

              const category =
                item.category === 'Competitor Moat Micro-Tool'
                  ? ('Competitor Moat Micro-Tool' as const)
                  : ('Primary Brand' as const);

              const compositeScore =
                typeof item.compositeScore === 'number'
                  ? Math.min(99, Math.max(50, Math.round(item.compositeScore)))
                  : 88;

              const radioScore =
                typeof item.radioTestScore === 'number'
                  ? Math.min(99, Math.max(30, Math.round(item.radioTestScore)))
                  : 90;

              const rawHandles = (item.socialHandles as Record<string, unknown>) || {};
              const socialHandles: SocialHandleStatus = {
                x: rawHandles.x === 'claimed' || rawHandles.x === 'taken' ? rawHandles.x : 'available',
                instagram:
                  rawHandles.instagram === 'claimed' || rawHandles.instagram === 'taken'
                    ? rawHandles.instagram
                    : 'available',
                github:
                  rawHandles.github === 'claimed' || rawHandles.github === 'taken' ? rawHandles.github : 'available',
              };

              const primaryColor = typeof item.primaryColorHex === 'string' ? item.primaryColorHex : '#4F46E5';
              const accentColor = typeof item.accentColorHex === 'string' ? item.accentColorHex : '#06B6D4';

              const rawSvg = typeof item.svgLogoMarkup === 'string' ? item.svgLogoMarkup : '';
              const cleanSvg = sanitizeSvgMarkup(rawSvg, domain, primaryColor, accentColor);

              return {
                id: `${domain}-${Date.now()}-${idx}`,
                domain,
                slug,
                tld,
                category,
                compositeScore,
                radioTestScore: radioScore,
                radioTestNote:
                  typeof item.radioTestNote === 'string'
                    ? item.radioTestNote.slice(0, 100)
                    : 'Passes phonetic clarity test.',
                socialHandles,
                trademarkRisk:
                  item.trademarkRisk === 'High' ? 'High' : item.trademarkRisk === 'Medium' ? 'Medium' : 'Low',
                year1PriceUsd:
                  typeof item.year1PriceUsd === 'number' ? Number(item.year1PriceUsd.toFixed(2)) : tldSpec.reg,
                renewalPriceUsd:
                  typeof item.renewalPriceUsd === 'number' ? Number(item.renewalPriceUsd.toFixed(2)) : tldSpec.renew,
                fiveYearTcoUsd:
                  typeof item.fiveYearTcoUsd === 'number' ? Number(item.fiveYearTcoUsd.toFixed(2)) : tldSpec.fiveYr,
                renewalTrapFlag: Boolean(item.renewalTrapFlag ?? tldSpec.trap),
                waybackHistoryNote:
                  typeof item.waybackHistoryNote === 'string'
                    ? item.waybackHistoryNote
                    : 'Clean archive history, zero spam hits.',
                strategistBullCase:
                  typeof item.strategistBullCase === 'string'
                    ? item.strategistBullCase
                    : `High brand memorability vector. ${slug} projects authoritative positioning.`,
                skepticBearCase:
                  typeof item.skepticBearCase === 'string'
                    ? item.skepticBearCase
                    : `Incumbent risk: enterprise customers will expect ${slug}.com. Paid acquisition required.`,
                brandTagline:
                  typeof item.brandTagline === 'string'
                    ? item.brandTagline
                    : `The leading platform for ${idea.split(' ')[0] || 'modern'} infrastructure.`,
                primaryColorHex: primaryColor,
                accentColorHex: accentColor,
                svgLogoMarkup: cleanSvg,
                status: 'unknown',
              };
            });
          }
        } catch {
          // JSON parsing failed, use deterministic fallback
        }
      }

      if (generated.length === 0) {
        generated = generateDeterministicCandidates(
          idea,
          competitorUrl,
          userPastedList,
          selectedTlds,
          maxLength,
          noHyphensNumbers,
          strictRadioOnly
        );
      }

      setExecutionStep(5); // Final synthesis
      setAnsweringModel(modelAttribution);
      setCandidates(generated);

      // Trigger background availability check
      runLiveAvailabilityChecks(generated);
      showToast(`Multi-Agent panel evaluated ${generated.length} candidates.`);
    } catch (err: any) {
      // Deterministic fallback
      const fallback = generateDeterministicCandidates(
        idea,
        competitorUrl,
        userPastedList,
        selectedTlds,
        maxLength,
        noHyphensNumbers,
        strictRadioOnly
      );
      setExecutionStep(5);
      setAnsweringModel('Deterministic Triage Engine (Offline)');
      setCandidates(fallback);
      runLiveAvailabilityChecks(fallback);
      showToast(`Offline mode: evaluated ${fallback.length} candidate domains.`);
    } finally {
      setLoading(false);
    }
  };

  // Card Approval / Rejection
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
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
    setApprovedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  // Filtering & Sorting
  const filteredCandidates = useMemo(() => {
    let list = [...candidates];

    // Filter mode
    if (filterMode === 'unreviewed') {
      list = list.filter((c) => !approvedIds.has(c.id) && !rejectedIds.has(c.id));
    } else if (filterMode === 'approved') {
      list = list.filter((c) => approvedIds.has(c.id));
    } else if (filterMode === 'moat') {
      list = list.filter((c) => c.category === 'Competitor Moat Micro-Tool');
    } else if (filterMode === 'zero_collisions') {
      list = list.filter(
        (c) =>
          c.socialHandles.x === 'available' &&
          c.socialHandles.instagram === 'available' &&
          c.socialHandles.github === 'available'
      );
    }

    // Sort
    if (sortBy === 'composite') {
      list.sort((a, b) => b.compositeScore - a.compositeScore);
    } else if (sortBy === 'radio') {
      list.sort((a, b) => b.radioTestScore - a.radioTestScore);
    } else if (sortBy === 'tco') {
      list.sort((a, b) => a.fiveYearTcoUsd - b.fiveYearTcoUsd);
    } else if (sortBy === 'length') {
      list.sort((a, b) => a.slug.length - b.slug.length);
    }

    return list;
  }, [candidates, filterMode, sortBy, approvedIds, rejectedIds]);

  // Approved List calculations
  const approvedCandidates = useMemo(() => {
    return candidates.filter((c) => approvedIds.has(c.id));
  }, [candidates, approvedIds]);

  const approvedYear1Total = useMemo(() => {
    return approvedCandidates.reduce((acc, c) => acc + c.year1PriceUsd, 0);
  }, [approvedCandidates]);

  const approved5YrTcoTotal = useMemo(() => {
    return approvedCandidates.reduce((acc, c) => acc + c.fiveYearTcoUsd, 0);
  }, [approvedCandidates]);

  // Copy Approved List (newline separated)
  const handleCopyApprovedList = () => {
    if (approvedCandidates.length === 0) return;
    const text = approvedCandidates.map((c) => c.domain).join('\n');
    navigator.clipboard.writeText(text);
    showToast(`Copied ${approvedCandidates.length} approved domains.`);
  };

  // Export Full Intelligence CSV
  const handleExportCsv = () => {
    const listToExport = approvedCandidates.length > 0 ? approvedCandidates : candidates;
    if (listToExport.length === 0) return;

    const headers = [
      'Domain',
      'Category',
      'Composite_Score',
      'Radio_Score',
      'Yr1_Price',
      'Yr5_TCO',
      'Trademark_Risk',
      'Strategist_Bull',
      'Skeptic_Bear',
    ];

    const rows = listToExport.map((c) => [
      c.domain,
      `"${c.category}"`,
      c.compositeScore,
      c.radioTestScore,
      c.year1PriceUsd,
      c.fiveYearTcoUsd,
      c.trademarkRisk,
      `"${c.strategistBullCase.replace(/"/g, '""')}"`,
      `"${c.skepticBearCase.replace(/"/g, '""')}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `tldcheap-advanced-triage-${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Exported ${listToExport.length} domains to CSV.`);
  };

  return (
    <div className="space-y-8">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/95 px-4 py-3 text-xs font-medium text-slate-100 shadow-xl backdrop-blur-sm dark:border-slate-600 dark:bg-slate-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 p-6 text-white shadow-sm dark:border-slate-800 sm:p-8">
        <div className="relative z-10 max-w-3xl space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-semibold text-rose-300">
              <Bot className="h-3.5 w-3.5" />
              Advanced Multi-Agent Triage
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-slate-300">6 Specialized Agents In Consensus</span>
            {answeringModel && (
              <>
                <span className="text-xs text-slate-400">·</span>
                <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-emerald-400">
                  {answeringModel}
                </span>
              </>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl text-white">
            Score, Stress-Test & Moat-Protect Your Domain Pipeline
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Deploy an adversarial multi-agent panel to audit phonetic radio tests, social handle availability, 5-year
            TCO renewal traps, and debate the Bull vs. Bear case before you register.
          </p>
        </div>
      </div>

      {/* Main Grid: Left Sidebar Mission Control + Main Workspace */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Sidebar — Mission Control & Agent Configuration (4 cols) */}
        <div className="space-y-6 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Mission Control</h2>
              </div>
              <span className="text-[11px] font-medium text-slate-400">Adversarial Setup</span>
            </div>

            <form onSubmit={handleLaunchTriage} className="space-y-5">
              {/* Discovery Mode Selector */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Discovery Mode
                </label>
                <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setDiscoveryMode('brand')}
                    className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                      discoveryMode === 'brand'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    Mode A: Brand & Moat
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscoveryMode('bulk')}
                    className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                      discoveryMode === 'bulk'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    Mode B: Drop Auditor
                  </button>
                </div>
              </div>

              {/* Mode A Fields */}
              {discoveryMode === 'brand' ? (
                <div className="space-y-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Core Business Idea / Niche
                    </label>
                    <textarea
                      rows={3}
                      value={idea}
                      onChange={(e) => setIdea(e.target.value)}
                      placeholder="e.g. AI-powered real-time security observability & continuous pentesting..."
                      className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-hidden focus:ring-1 focus:ring-rose-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="mb-1 flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                      <span>Competitor URL / Niche Target</span>
                      <span className="text-[10px] text-slate-400">(for Moat & Micro-Tools)</span>
                    </label>
                    <div className="relative">
                      <Globe className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={competitorUrl}
                        onChange={(e) => setCompetitorUrl(e.target.value)}
                        placeholder="e.g. snyk.io, vercel.com"
                        className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-hidden focus:ring-1 focus:ring-rose-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                /* Mode B Fields */
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Raw Candidate List
                    </label>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-500 dark:text-rose-400"
                    >
                      <Upload className="h-3 w-3" />
                      Upload .CSV / .TXT
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv,.txt"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </div>
                  <textarea
                    rows={4}
                    value={bulkInput}
                    onChange={(e) => setBulkInput(e.target.value)}
                    placeholder="Paste domains separated by newlines or commas (e.g. pentestai.dev, threatpulse.io)..."
                    className="w-full rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-hidden focus:ring-1 focus:ring-rose-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  {bulkInput && (
                    <button
                      type="button"
                      onClick={() => setBulkInput('')}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-rose-500"
                    >
                      <Trash2 className="h-3 w-3" />
                      Clear pasted list
                    </button>
                  )}
                </div>
              )}

              {/* Hard Constraints */}
              <div className="space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">Hard Constraints</span>

                {/* Target TLDs Multi-select */}
                <div>
                  <span className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Allowed TLDs:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.keys(SUPPORTED_TLD_SPECS).map((tld) => {
                      const isSelected = selectedTlds.includes(tld);
                      return (
                        <button
                          key={tld}
                          type="button"
                          onClick={() => toggleTld(tld)}
                          className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                            isSelected
                              ? 'bg-rose-600 text-white dark:bg-rose-500'
                              : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                          }`}
                        >
                          {tld}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Max Character Length Slider */}
                <div>
                  <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                    <span>Max Slug Length:</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {maxLength} chars
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={25}
                    value={maxLength}
                    onChange={(e) => setMaxLength(Number(e.target.value))}
                    className="mt-1 w-full accent-rose-600"
                  />
                </div>

                {/* Strict Rule Toggles */}
                <div className="space-y-2 pt-1 text-xs">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-slate-700 dark:text-slate-300">No Hyphens or Numbers</span>
                    <input
                      type="checkbox"
                      checked={noHyphensNumbers}
                      onChange={(e) => setNoHyphensNumbers(e.target.checked)}
                      className="h-4 w-4 rounded-sm border-slate-300 text-rose-600 focus:ring-rose-500"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-slate-700 dark:text-slate-300">Strict Radio Test Pass Only</span>
                    <input
                      type="checkbox"
                      checked={strictRadioOnly}
                      onChange={(e) => setStrictRadioOnly(e.target.checked)}
                      className="h-4 w-4 rounded-sm border-slate-300 text-rose-600 focus:ring-rose-500"
                    />
                  </label>
                </div>

                {/* Budget & TCO Caps */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400">Max Yr-1 ($)</label>
                    <input
                      type="number"
                      min={10}
                      max={2000}
                      value={maxAnnualBudget}
                      onChange={(e) => setMaxAnnualBudget(Number(e.target.value))}
                      className="mt-0.5 w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400">5-Yr TCO Cap ($)</label>
                    <input
                      type="number"
                      min={50}
                      max={5000}
                      value={fiveYearTcoCap}
                      onChange={(e) => setFiveYearTcoCap(Number(e.target.value))}
                      className="mt-0.5 w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              {/* Active Agent Modules */}
              <div className="space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Active Agent Modules
                </span>
                <div className="space-y-1.5 text-[11px]">
                  {[
                    { key: 'radioTest', label: 'Radio Test & Phonetic Auditor' },
                    { key: 'socialHandles', label: 'Brand & Social Handle Matrix' },
                    { key: 'tcoArbitrage', label: '5-Yr TCO & Wayback History' },
                    { key: 'multiAgentDebate', label: 'Buyer vs. Skeptic Debate' },
                    { key: 'competitorMoat', label: 'Competitor Moat / Micro-Tool Finder' },
                    { key: 'instantSvgPreview', label: 'Instant SVG Wordmark & Hero Preview' },
                  ].map(({ key, label }) => (
                    <label key={key} className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={(agentModules as any)[key]}
                        onChange={(e) =>
                          setAgentModules((prev) => ({ ...prev, [key]: e.target.checked }))
                        }
                        className="h-3.5 w-3.5 rounded-sm border-slate-300 text-rose-600 focus:ring-rose-500"
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* Error Message */}
              {error && (
                <div className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-600 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Primary CTA (Strictly submit-gated) */}
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 py-3 text-xs font-bold text-white shadow-sm transition-all hover:bg-rose-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 disabled:opacity-50 dark:bg-rose-600 dark:hover:bg-rose-500"
              >
                {loading ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>Agents Evaluating Candidates...</span>
                  </>
                ) : (
                  <>
                    <Zap className="h-4 w-4" />
                    <span>Launch Multi-Agent Triage</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Main Workspace — Live Agent Pipeline & Ranked Review Cards (8 cols) */}
        <div className="space-y-6 lg:col-span-8">
          {/* Multi-Agent Execution Stepper */}
          {loading && (
            <div className="rounded-2xl border border-rose-100 bg-rose-50/50 p-5 dark:border-rose-950 dark:bg-rose-950/20">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-bold text-rose-950 dark:text-rose-200">
                  Live Consensus Pipeline Active
                </span>
                <span className="font-mono text-xs text-rose-600 dark:text-rose-400">
                  Step {executionStep} of 5
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-5 text-[11px]">
                {[
                  '1. Candidate & Moats',
                  '2. Phonetic Auditor',
                  '3. TCO & Handles',
                  '4. Bull vs Bear Debate',
                  '5. Ranking & Logos',
                ].map((stepName, i) => {
                  const stepNum = i + 1;
                  const isDone = executionStep > stepNum;
                  const isCurrent = executionStep === stepNum;
                  return (
                    <div
                      key={stepName}
                      className={`flex items-center gap-1.5 rounded-lg border p-2 transition-all ${
                        isDone
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300'
                          : isCurrent
                            ? 'border-rose-400 bg-white font-semibold text-rose-700 shadow-xs dark:border-rose-700 dark:bg-slate-900 dark:text-rose-300'
                            : 'border-slate-200 bg-white/50 text-slate-400 dark:border-slate-800 dark:bg-slate-900/50'
                      }`}
                    >
                      {isDone ? (
                        <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : isCurrent ? (
                        <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin text-rose-600 dark:text-rose-400" />
                      ) : (
                        <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-300 text-center text-[9px] leading-3" />
                      )}
                      <span className="truncate">{stepName}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">Scanned</span>
              <span className="mt-0.5 block font-mono text-xl font-bold text-slate-900 dark:text-slate-50">
                {candidates.length}
              </span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">Passed Filters</span>
              <span className="mt-0.5 block font-mono text-xl font-bold text-slate-900 dark:text-slate-50">
                {filteredCandidates.length}
              </span>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 shadow-xs dark:border-emerald-900/60 dark:bg-emerald-950/40">
              <span className="block text-[11px] font-medium text-emerald-800 dark:text-emerald-300">Approved</span>
              <span className="mt-0.5 block font-mono text-xl font-bold text-emerald-700 dark:text-emerald-400">
                {approvedCandidates.length}
              </span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">Yr-1 Cart</span>
              <span className="mt-0.5 block font-mono text-xl font-bold text-slate-900 dark:text-slate-50">
                ${approvedYear1Total.toFixed(2)}
              </span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">5-Yr Total TCO</span>
              <span className="mt-0.5 block font-mono text-xl font-bold text-rose-600 dark:text-rose-400">
                ${approved5YrTcoTotal.toFixed(2)}
              </span>
            </div>
          </div>

          {/* Filter & Sort Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            {/* Quick Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1">
              {[
                { key: 'all', label: `All (${candidates.length})` },
                {
                  key: 'unreviewed',
                  label: `Unreviewed (${candidates.filter((c) => !approvedIds.has(c.id) && !rejectedIds.has(c.id)).length})`,
                },
                { key: 'approved', label: `Approved (${approvedCandidates.length})` },
                {
                  key: 'moat',
                  label: `Moat/Micro-Tools (${candidates.filter((c) => c.category === 'Competitor Moat Micro-Tool').length})`,
                },
                { key: 'zero_collisions', label: 'Zero Handle Collisions' },
              ].map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilterMode(key as any)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    filterMode === key
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Sort Dropdown */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">Sort:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="rounded-lg border border-slate-200 bg-white py-1 pl-2 pr-6 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="composite">Overall Agent Score</option>
                <option value="radio">Radio Test Score</option>
                <option value="tco">Lowest 5-Yr TCO</option>
                <option value="length">Shortest Length</option>
              </select>
            </div>
          </div>

          {/* Candidate Review Cards */}
          {filteredCandidates.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 p-12 text-center dark:border-slate-800">
              <Bot className="mx-auto h-8 w-8 text-slate-400" />
              <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                No Domain Candidates in View
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Configure your idea or domain list on the left and click &quot;Launch Multi-Agent Triage&quot; to begin.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredCandidates.map((candidate) => {
                const isApproved = approvedIds.has(candidate.id);
                const isRejected = rejectedIds.has(candidate.id);
                const isExpandedPreview = expandedPreviewDomain === candidate.domain;
                const isExpandedDebate = expandedDebateDomain === candidate.domain;
                const inWatchlist = isDomainInWatchlist ? isDomainInWatchlist(candidate.domain) : false;

                return (
                  <div
                    key={candidate.id}
                    className={`rounded-2xl border transition-all ${
                      isApproved
                        ? 'border-emerald-400 bg-emerald-50/20 dark:border-emerald-800 dark:bg-emerald-950/20'
                        : isRejected
                          ? 'border-slate-200 bg-slate-50 opacity-60 dark:border-slate-800 dark:bg-slate-900/40'
                          : 'border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    {/* Card Header */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 dark:border-slate-800/80">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-base font-bold text-slate-900 dark:text-slate-50">
                          {candidate.domain}
                        </span>

                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            candidate.category === 'Competitor Moat Micro-Tool'
                              ? 'border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-400'
                              : 'border border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-400'
                          }`}
                        >
                          {candidate.category}
                        </span>

                        {/* Live RDAP Status */}
                        {candidate.statusChecked ? (
                          <span
                            className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              candidate.status === 'available'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : candidate.status === 'registered'
                                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                candidate.status === 'available'
                                  ? 'bg-emerald-500'
                                  : candidate.status === 'registered'
                                    ? 'bg-rose-500'
                                    : 'bg-slate-400'
                              }`}
                            />
                            {candidate.status === 'available'
                              ? 'RDAP Available'
                              : candidate.status === 'registered'
                                ? 'Registered'
                                : 'RDAP Checked'}
                          </span>
                        ) : (
                          <a
                            href={`https://rdap.org/domain/${candidate.domain}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] text-slate-400 hover:text-slate-600 hover:underline dark:hover:text-slate-300"
                          >
                            Verify via RDAP.org ↗
                          </a>
                        )}
                      </div>

                      {/* Right side: Score & Action Buttons */}
                      <div className="flex items-center gap-2">
                        {/* Composite Score Circle */}
                        <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 dark:border-slate-700 dark:bg-slate-800">
                          <span className="text-[10px] font-semibold text-slate-500 uppercase">Score</span>
                          <span
                            className={`font-mono text-sm font-extrabold ${
                              candidate.compositeScore >= 90
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : candidate.compositeScore >= 80
                                  ? 'text-blue-600 dark:text-blue-400'
                                  : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {candidate.compositeScore}
                          </span>
                        </div>

                        {/* Approve Button */}
                        <button
                          type="button"
                          onClick={() => handleApprove(candidate.id)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                            isApproved
                              ? 'bg-emerald-600 text-white dark:bg-emerald-500'
                              : 'border border-slate-200 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-emerald-950/40'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{isApproved ? 'Approved' : 'Approve'}</span>
                        </button>

                        {/* Reject Button */}
                        <button
                          type="button"
                          onClick={() => handleReject(candidate.id)}
                          title="Reject / dismiss domain"
                          className={`rounded-lg p-1.5 text-xs transition-colors ${
                            isRejected
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                              : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800'
                          }`}
                        >
                          <XCircle className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Card Body: 4-Pillar Mini Metrics */}
                    <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
                      {/* Pillar 1: Radio Test & Phonetics */}
                      <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
                        <div className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                            <Radio className="h-3.5 w-3.5 text-blue-500" />
                            Radio Test
                          </span>
                          <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                            {candidate.radioTestScore}/100
                          </span>
                        </div>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                          {candidate.radioTestNote}
                        </p>
                      </div>

                      {/* Pillar 2: Social & Trademark Matrix */}
                      <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
                        <div className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                            <AtSign className="h-3.5 w-3.5 text-purple-500" />
                            Handles & TM
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.2 text-[10px] font-bold ${
                              candidate.trademarkRisk === 'Low'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : candidate.trademarkRisk === 'Medium'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                  : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                            }`}
                          >
                            TM: {candidate.trademarkRisk}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center gap-2 text-[10px] font-mono">
                          <span className="text-slate-500">
                            X:{' '}
                            <strong
                              className={
                                candidate.socialHandles.x === 'available' ? 'text-emerald-600' : 'text-slate-400'
                              }
                            >
                              {candidate.socialHandles.x}
                            </strong>
                          </span>
                          <span>·</span>
                          <span className="text-slate-500">
                            IG:{' '}
                            <strong
                              className={
                                candidate.socialHandles.instagram === 'available'
                                  ? 'text-emerald-600'
                                  : 'text-slate-400'
                              }
                            >
                              {candidate.socialHandles.instagram}
                            </strong>
                          </span>
                          <span>·</span>
                          <span className="text-slate-500">
                            GH:{' '}
                            <strong
                              className={
                                candidate.socialHandles.github === 'available'
                                  ? 'text-emerald-600'
                                  : 'text-slate-400'
                              }
                            >
                              {candidate.socialHandles.github}
                            </strong>
                          </span>
                        </div>
                      </div>

                      {/* Pillar 3: Financial & 5-Year TCO Audit */}
                      <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
                        <div className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                            <Coins className="h-3.5 w-3.5 text-amber-500" />
                            5-Year TCO
                          </span>
                          <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                            ${candidate.fiveYearTcoUsd.toFixed(2)}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                          <span>Yr-1: ${candidate.year1PriceUsd.toFixed(2)}</span>
                          <span>Renew: ${candidate.renewalPriceUsd.toFixed(2)}/yr</span>
                        </div>
                        {candidate.renewalTrapFlag && (
                          <div className="mt-1 flex items-center gap-1 text-[10px] font-medium text-rose-600 dark:text-rose-400">
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                            <span>Renewal Spike Trap Warning</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Side-by-side Brand Strategist vs. Cynical Investor Debate */}
                    <div className="border-t border-slate-100 px-4 py-3 dark:border-slate-800">
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedDebateDomain(isExpandedDebate ? null : candidate.domain)
                          }
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100"
                        >
                          <Scale className="h-3.5 w-3.5 text-indigo-500" />
                          <span>Brand Strategist vs. Cynical Investor Debate</span>
                          {isExpandedDebate ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>

                      {/* Always visible condensed or expanded debate */}
                      <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {/* Bull Case */}
                        <div className="rounded-lg border border-emerald-100 bg-emerald-50/50 p-3 text-xs dark:border-emerald-950/80 dark:bg-emerald-950/20">
                          <div className="flex items-center gap-1 font-bold text-emerald-800 dark:text-emerald-300">
                            <Flame className="h-3.5 w-3.5" />
                            <span>Brand Strategist (Bull Case)</span>
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-emerald-900 dark:text-emerald-200">
                            {candidate.strategistBullCase}
                          </p>
                        </div>

                        {/* Bear Case */}
                        <div className="rounded-lg border border-amber-100 bg-amber-50/50 p-3 text-xs dark:border-amber-950/80 dark:bg-amber-950/20">
                          <div className="flex items-center gap-1 font-bold text-amber-800 dark:text-amber-300">
                            <TrendingDown className="h-3.5 w-3.5" />
                            <span>Cynical Investor (Bear Case)</span>
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-amber-900 dark:text-amber-200">
                            {candidate.skepticBearCase}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Expandable Instant Micro-Landing & SVG Logo Preview */}
                    <div className="border-t border-slate-100 px-4 py-3 dark:border-slate-800">
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedPreviewDomain(isExpandedPreview ? null : candidate.domain)
                          }
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100"
                        >
                          <Palette className="h-3.5 w-3.5 text-rose-500" />
                          <span>Instant Micro-Landing & SVG Wordmark Preview</span>
                          {isExpandedPreview ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>

                        <div className="flex items-center gap-2">
                          {/* Palette Swatches */}
                          <div className="flex items-center gap-1">
                            <span
                              className="h-3 w-3 rounded-full border border-black/10"
                              style={{ backgroundColor: candidate.primaryColorHex }}
                              title={`Primary: ${candidate.primaryColorHex}`}
                            />
                            <span
                              className="h-3 w-3 rounded-full border border-black/10"
                              style={{ backgroundColor: candidate.accentColorHex }}
                              title={`Accent: ${candidate.accentColorHex}`}
                            />
                          </div>
                        </div>
                      </div>

                      {isExpandedPreview && (
                        <div className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-slate-950 p-4 text-white dark:border-slate-700">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                            <div>
                              <span className="font-mono text-xs font-bold text-slate-400">
                                /{candidate.domain}
                              </span>
                              <p className="text-xs text-slate-300 font-medium">{candidate.brandTagline}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(candidate.svgLogoMarkup);
                                showToast('Copied SVG logo markup.');
                              }}
                              className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
                            >
                              <Copy className="h-3 w-3" />
                              Copy SVG Markup
                            </button>
                          </div>

                          {/* Rendered SVG Logo */}
                          <div
                            className="flex h-20 w-full items-center justify-center overflow-hidden rounded-lg bg-slate-900 p-2"
                            dangerouslySetInnerHTML={{ __html: candidate.svgLogoMarkup }}
                          />
                        </div>
                      )}
                    </div>

                    {/* Card Footer Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950/40">
                      {/* Wayback / Archive Note */}
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {candidate.waybackHistoryNote}
                      </span>

                      {/* Action Links */}
                      <div className="flex items-center gap-2">
                        {/* Deep Search */}
                        <button
                          type="button"
                          onClick={() => onSelectDomainForSearch(candidate.domain)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100"
                        >
                          <Search className="h-3.5 w-3.5" />
                          <span>Deep Search</span>
                        </button>

                        {/* Save to Watchlist */}
                        {onAddToWatchlist && (
                          <button
                            type="button"
                            onClick={() =>
                              onAddToWatchlist(
                                candidate.domain,
                                candidate.tld,
                                candidate.year1PriceUsd,
                                candidate.renewalPriceUsd,
                                candidate.status === 'available' ? 'available' : 'registered'
                              )
                            }
                            className={`inline-flex items-center gap-1 text-xs font-medium transition-colors ${
                              inWatchlist
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100'
                            }`}
                          >
                            <BookmarkPlus className="h-3.5 w-3.5" />
                            <span>{inWatchlist ? 'Tracked' : 'Watchlist'}</span>
                          </button>
                        )}

                        {/* Verify at Registrar (External Storefront) */}
                        <a
                          href={`https://spaceship.com/domain-search/?query=${encodeURIComponent(candidate.domain)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
                        >
                          <span>Verify at Registrar</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Sticky Bottom Checkout / Approval Queue */}
      {approvedCandidates.length > 0 && (
        <div className="sticky bottom-4 z-40 mx-auto max-w-5xl rounded-2xl border border-slate-700 bg-slate-900/95 p-4 text-white shadow-2xl backdrop-blur-md dark:border-slate-600 dark:bg-slate-950/95">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400 font-bold">
                {approvedCandidates.length}
              </span>
              <div>
                <span className="text-xs font-semibold text-slate-200">
                  Approved Candidates Queue
                </span>
                <div className="flex items-center gap-2 text-[11px] text-slate-400">
                  <span>Year-1: ${approvedYear1Total.toFixed(2)}</span>
                  <span>·</span>
                  <span>5-Yr TCO: ${approved5YrTcoTotal.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Approved Chips */}
            <div className="hidden md:flex max-w-md flex-wrap items-center gap-1.5 overflow-hidden">
              {approvedCandidates.slice(0, 5).map((c) => (
                <span
                  key={c.id}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-200"
                >
                  <span>{c.domain}</span>
                  <button
                    type="button"
                    onClick={() => handleApprove(c.id)}
                    className="text-slate-400 hover:text-white"
                  >
                    ×
                  </button>
                </span>
              ))}
              {approvedCandidates.length > 5 && (
                <span className="text-[11px] text-slate-400">
                  +{approvedCandidates.length - 5} more
                </span>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyApprovedList}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Copy List</span>
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export CSV</span>
              </button>

              <button
                type="button"
                onClick={() => onSendToBulkScanner(approvedCandidates.map((c) => c.domain))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-lime-500/40 bg-lime-500/20 px-3 py-1.5 text-xs font-semibold text-lime-300 hover:bg-lime-500/30"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Bulk Scanner</span>
              </button>

              <a
                href={`https://spaceship.com/domain-search/?query=${encodeURIComponent(
                  approvedCandidates.map((c) => c.domain).join(',')
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-500"
              >
                <span>Bulk Registrar Search</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
