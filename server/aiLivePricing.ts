import type { LiveQuote } from './livePricing.ts';
import {
  type AiProviderLogEntry,
  type LlmRoutingMode,
  type LlmTaskType,
  routeLlmCompletion,
} from './llmRouter.ts';

export interface AiGroundingSource {
  title: string;
  uri: string;
}

export interface AiLivePricesResponse {
  domain: string;
  tld: string;
  taskType: LlmTaskType;
  model: string;
  fetchedAt: string;
  cached: boolean;
  summary: string;
  valuationNote?: string;
  isPremiumWarning: boolean;
  quotes: LiveQuote[];
  groundingSources: AiGroundingSource[];
  webSearchQueries: string[];
  aiMeta?: AiProviderLogEntry;
}

export class AiPricingError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = 'AiPricingError';
    this.statusCode = statusCode;
  }
}

const REGISTRAR_CATALOG: Array<{ id: string; name: string; site: string }> = [
  { id: 'cloudflare', name: 'Cloudflare Registrar', site: 'domains.cloudflare.com' },
  { id: 'porkbun', name: 'Porkbun', site: 'porkbun.com' },
  { id: 'spaceship', name: 'Spaceship', site: 'spaceship.com' },
  { id: 'dynadot', name: 'Dynadot', site: 'dynadot.com' },
  { id: 'namecheap', name: 'Namecheap', site: 'namecheap.com' },
  { id: 'namesilo', name: 'NameSilo', site: 'namesilo.com' },
  { id: 'namecom', name: 'Name.com', site: 'name.com' },
  { id: 'hover', name: 'Hover', site: 'hover.com' },
  { id: 'sav', name: 'Sav.com', site: 'sav.com' },
  { id: 'cosmotown', name: 'Cosmotown', site: 'cosmotown.com' },
  { id: 'ovh', name: 'OVHcloud', site: 'ovhcloud.com' },
  { id: 'atom', name: 'Atom.com', site: 'atom.com' },
  { id: 'unstoppable', name: 'Unstoppable Domains', site: 'unstoppabledomains.com' },
  { id: 'godaddy', name: 'GoDaddy', site: 'godaddy.com' },
  { id: 'hostinger', name: 'Hostinger', site: 'hostinger.com' },
  { id: 'ionos', name: 'IONOS', site: 'ionos.com' },
  { id: 'domaincom', name: 'Domain.com', site: 'domain.com' },
  { id: 'networksolutions', name: 'Network Solutions', site: 'networksolutions.com' },
  { id: 'squarespace', name: 'Squarespace Domains', site: 'domains.squarespace.com' },
  { id: 'gandi', name: 'Gandi', site: 'gandi.net' },
  { id: 'dreamhost', name: 'DreamHost', site: 'dreamhost.com' },
  { id: 'wordpress', name: 'WordPress.com', site: 'wordpress.com/domains' },
  { id: 'wix', name: 'Wix', site: 'wix.com/domain/names' },
  { id: '101domain', name: '101domain', site: '101domain.com' },
  { id: 'onlydomains', name: 'OnlyDomains', site: 'onlydomains.com' },
];

const VALID_REGISTRAR_IDS = new Set(REGISTRAR_CATALOG.map((r) => r.id));
const AI_SUMMARY_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

const aiSummaryCache = new Map<
  string,
  { data: AiLivePricesResponse; cachedAtMs: number }
>();
const aiInFlight = new Map<string, Promise<AiLivePricesResponse>>();

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function isValidPrice(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n > 0 && n < 50000;
}

function sanitizeHttpUrl(rawUrl: unknown, fallbackSite: string): string {
  if (typeof rawUrl === 'string') {
    const trimmed = rawUrl.trim();
    if (/^https?:\/\//i.test(trimmed)) {
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          return parsed.toString();
        }
      } catch {
        // Fall through to fallback
      }
    }
  }
  return `https://${fallbackSite}`;
}

function extractJsonObject(rawText: string): Record<string, unknown> | null {
  const cleaned = rawText.trim();
  if (!cleaned) return null;

  const tryParse = (candidate: string): Record<string, unknown> | null => {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Ignore parse error
    }
    return null;
  };

  const direct = tryParse(cleaned);
  if (direct) return direct;

  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    const fenced = tryParse(fenceMatch[1].trim());
    if (fenced) return fenced;
  }

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    const sliced = tryParse(cleaned.slice(firstBrace, lastBrace + 1));
    if (sliced) return sliced;
  }

  return null;
}

function extractJsonStringField(rawText: string, fieldName: string): string | undefined {
  const re = new RegExp(`"${fieldName}"\\s*:\\s*"((?:\\\\.|[^"\\\\])*)"`, 'i');
  const match = rawText.match(re);
  if (!match?.[1]) return undefined;
  try {
    return JSON.parse(`"${match[1]}"`) as string;
  } catch {
    return match[1].replace(/\\n/g, ' ').replace(/\\"/g, '"').trim();
  }
}

async function fetchSnippet(url: string, timeoutMs = 4000): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; DomainLedger/1.0)',
        Accept: 'text/html,application/json;q=0.9,*/*;q=0.8',
      },
    });
    if (!res.ok) return null;
    const raw = await res.text();
    if (!raw || /Just a moment|cf-browser-verification|Attention Required!/i.test(raw)) {
      return null;
    }
    return raw
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 2200);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function gatherDirectFallbackSnippets(tldWithoutDot: string): Promise<{
  text: string;
  sources: AiGroundingSource[];
}> {
  const targets: Array<{ title: string; url: string }> = [
    { title: `TLDES .${tldWithoutDot}`, url: `https://tldes.com/${encodeURIComponent(tldWithoutDot)}` },
    { title: `TLDbee .${tldWithoutDot}`, url: `https://tldbee.com/tlds/${encodeURIComponent(tldWithoutDot)}` },
    { title: 'TLDbee Promo Codes', url: 'https://tldbee.com/promo-codes' },
    { title: 'TLDSpy Coupons', url: 'https://tldspy.com/coupons' },
  ];

  const settled = await Promise.all(
    targets.map(async (t) => ({
      ...t,
      snippet: await fetchSnippet(t.url, 3800),
    }))
  );

  const sources: AiGroundingSource[] = [];
  const chunks: string[] = [];
  for (const item of settled) {
    if (!item.snippet) continue;
    sources.push({ title: item.title, uri: item.url });
    chunks.push(`[${item.title} (${item.url})]: ${item.snippet}`);
  }

  return {
    text: chunks.join('\n\n').slice(0, 6200),
    sources,
  };
}

export async function fetchAiLiveDomainPrices(
  domain: string,
  baselineQuotes: LiveQuote[],
  options: {
    forceRefresh?: boolean;
    availabilityStatus?: 'available' | 'registered' | 'unknown';
    taskType?: LlmTaskType;
    routingMode?: LlmRoutingMode;
    imageDataUrl?: string;
  } = {}
): Promise<AiLivePricesResponse> {
  const normalizedDomain = domain.trim().toLowerCase();
  const dotIdx = normalizedDomain.indexOf('.');
  const tld = dotIdx >= 0 ? normalizedDomain.slice(dotIdx) : '.com';
  const tldWithoutDot = tld.replace(/^\./, '');
  const taskType: LlmTaskType = options.imageDataUrl
    ? 'deep_analysis'
    : options.taskType === 'deep_analysis'
      ? 'deep_analysis'
      : 'fast_summary';
  const nowIso = new Date().toISOString();

  // RDAP Gatekeeper: Never call LLM router if RDAP/WHOIS shows domain is already taken
  if (options.availabilityStatus && options.availabilityStatus !== 'available') {
    console.log(
      `[LLM Router] [${taskType}] Served by RDAP Gatekeeper (aftermarket-only: ${options.availabilityStatus}) in 0ms`
    );
    return {
      domain: normalizedDomain,
      tld,
      taskType,
      model: 'Direct Feeds (Taken Domain)',
      fetchedAt: nowIso,
      cached: false,
      summary: '',
      isPremiumWarning: false,
      quotes: [],
      groundingSources: [
        {
          title: 'GoDaddy Brokerage',
          uri: `https://www.godaddy.com/domainsearch/find?domainToCheck=${encodeURIComponent(normalizedDomain)}`,
        },
        {
          title: 'Sedo Aftermarket',
          uri: `https://sedo.com/search/?keyword=${encodeURIComponent(normalizedDomain)}`,
        },
        {
          title: 'Afternic',
          uri: `https://www.afternic.com/domain/${encodeURIComponent(normalizedDomain)}`,
        },
      ],
      webSearchQueries: [],
    };
  }

  // 24-Hour Cache keyed by ai_summary:<taskType>:<domain>
  const cacheKey = `ai_summary:${taskType}:${normalizedDomain}`;
  if (!options.forceRefresh) {
    const cached = aiSummaryCache.get(cacheKey);
    if (cached && Date.now() - cached.cachedAtMs < AI_SUMMARY_CACHE_TTL_MS) {
      console.log(
        `[LLM Router] [${taskType}] Served by Memory Cache (${cached.data.model}) in 0ms`
      );
      return {
        ...cached.data,
        cached: true,
        ...(cached.data.aiMeta
          ? { aiMeta: { ...cached.data.aiMeta, cacheStatus: 'HIT' } }
          : {}),
      };
    }
  }

  const inFlightKey = `${taskType}:${normalizedDomain}`;
  const existingTask = aiInFlight.get(inFlightKey);
  if (existingTask) {
    return existingTask;
  }

  const task = (async (): Promise<AiLivePricesResponse> => {
    const directIds = new Set(
      baselineQuotes.filter((q) => q.sourceType === 'direct').map((q) => q.registrarId)
    );
    const targetRegistrars = REGISTRAR_CATALOG.filter((r) => !directIds.has(r.id));
    const registrarsForPrompt =
      targetRegistrars.length > 0 ? targetRegistrars : REGISTRAR_CATALOG;

    const baselineNonDirectSummary = baselineQuotes
      .filter((q) => !directIds.has(q.registrarId))
      .map(
        (q) =>
          `${q.registrarId}: reg=$${q.regPrice.toFixed(2)}, renew=$${q.renewPrice.toFixed(2)}, tr=$${q.transferPrice.toFixed(2)}${q.promoCode ? ` (code ${q.promoCode})` : ''}`
      )
      .join('\n');

    const registrarListText = registrarsForPrompt
      .map((r) => `- ${r.id}: ${r.name} (${r.site})`)
      .join('\n');

    const gathered = await gatherDirectFallbackSnippets(tldWithoutDot);
    const todayIso = new Date().toISOString().slice(0, 10);

    const systemPrompt =
      taskType === 'deep_analysis'
        ? 'You are a domain pricing and valuation analyst. Respond ONLY with valid JSON (no markdown fences) matching {"summary": string, "valuationNote": string, "isPremiumWarning": boolean, "quotes": [{"registrarId": string, "regPrice": number, "renewPrice": number, "transferPrice": number, "promoCode"?: string, "promoNote"?: string, "whoisPrivacy": boolean, "sourceLabel": string, "sourceUrl": string}]}. Never invent registrar prices not present in the feeds.'
        : 'You are a concise domain pricing analyst. Respond ONLY with valid JSON (no markdown fences) matching {"summary": string, "isPremiumWarning": boolean, "quotes": [{"registrarId": string, "regPrice": number, "renewPrice": number, "transferPrice": number, "promoCode"?: string, "promoNote"?: string, "whoisPrivacy": boolean, "sourceLabel": string, "sourceUrl": string}]}. Never invent prices not supported by the feeds.';

    const taskInstructions =
      taskType === 'deep_analysis'
        ? `Requirements (deep_analysis):
1. Extract verified 2026 USD regPrice, renewPrice, transferPrice, and active promoCode/promoNote for the target non-direct registrars.
2. Evaluate "${normalizedDomain}" for potential registry-premium pricing risk (short length, dictionary keyword, high-demand prefix on "${tld}") -> set "isPremiumWarning".
3. Write a concise "summary" (1-2 sentences) covering the best 1st-year & renewal strategy.
4. Write a concise "valuationNote" (2-3 sentences) analyzing brandability, memorability, TLD fit, and renewal-risk outlook for "${normalizedDomain}".`
        : `Requirements (fast_summary):
1. Return up to 5 top or coupon-updated target registrars from the data above (keep JSON compact so total output stays under 450 tokens).
2. Set "isPremiumWarning": true only if "${normalizedDomain}" appears likely registry-premium.
3. Write a crisp 1-2 sentence "summary" highlighting the cheapest 1st-year deal, lowest renewal, and active coupons.`;

    const userPrompt = `Today is ${todayIso}. Analyze "${normalizedDomain}" (extension "${tld}").

Target non-direct registrars:
${registrarListText}

Current server snapshot for "${tld}":
${baselineNonDirectSummary || 'No baseline quotes cached yet.'}

Live server-fetched tracker & coupon excerpts:
${gathered.text || 'Use baseline snapshot above.'}

${taskInstructions}`;

    const routerResult = await routeLlmCompletion({
      taskType,
      routingMode: options.routingMode,
      responseFormat: { type: 'json_object' },
      imageDataUrl: options.imageDataUrl,
      skipCache: Boolean(options.forceRefresh),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    });

    // Tier 7 (Hard Safety Net): Return raw Direct Feeds data with exact failure metadata
    if (!routerResult.ok) {
      return {
        domain: normalizedDomain,
        tld,
        taskType,
        model: 'Direct Feeds',
        fetchedAt: nowIso,
        cached: false,
        summary: '',
        isPremiumWarning: false,
        quotes: [],
        groundingSources: gathered.sources,
        webSearchQueries: [],
        ...(routerResult.meta ? { aiMeta: routerResult.meta } : {}),
      };
    }

    const parsed = extractJsonObject(routerResult.text);
    const registrarLookup = Object.fromEntries(REGISTRAR_CATALOG.map((r) => [r.id, r]));
    const seenIds = new Set<string>();
    const validatedQuotes: LiveQuote[] = [];

    if (parsed && Array.isArray(parsed.quotes)) {
      for (const item of parsed.quotes) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        const registrarId =
          typeof rec.registrarId === 'string' ? rec.registrarId.trim().toLowerCase() : '';
        if (!VALID_REGISTRAR_IDS.has(registrarId) || seenIds.has(registrarId)) continue;

        const regPrice = round2(Number(rec.regPrice));
        const renewPrice = round2(Number(rec.renewPrice));
        const rawTransfer =
          rec.transferPrice !== undefined ? round2(Number(rec.transferPrice)) : renewPrice;

        if (!isValidPrice(regPrice) || !isValidPrice(renewPrice)) continue;
        seenIds.add(registrarId);

        const fallbackSite = registrarLookup[registrarId]?.site ?? `${registrarId}.com`;
        const safeUrl = sanitizeHttpUrl(rec.sourceUrl, fallbackSite);
        let sourceLabel = typeof rec.sourceLabel === 'string' ? rec.sourceLabel.trim() : '';
        if (!sourceLabel) {
          try {
            sourceLabel = new URL(safeUrl).hostname.replace(/^www\./, '');
          } catch {
            sourceLabel = fallbackSite;
          }
        }

        const promoCode =
          typeof rec.promoCode === 'string' && rec.promoCode.trim()
            ? rec.promoCode.trim().slice(0, 32)
            : undefined;
        const promoNote =
          typeof rec.promoNote === 'string' && rec.promoNote.trim()
            ? rec.promoNote.trim().slice(0, 120)
            : undefined;

        validatedQuotes.push({
          registrarId,
          regPrice,
          renewPrice,
          transferPrice: isValidPrice(rawTransfer) ? rawTransfer : renewPrice,
          promoCode,
          promoNote,
          whoisPrivacy:
            typeof rec.whoisPrivacy === 'boolean'
              ? rec.whoisPrivacy
              : !['namecom', 'domaincom', 'networksolutions', '101domain'].includes(registrarId),
          sourceType: 'ai',
          sourceLabel: sourceLabel.slice(0, 64),
          sourceUrl: safeUrl,
          fetchedAt: nowIso,
        });
      }
    }

    const fallbackCleanText = (() => {
      const extracted = extractJsonStringField(routerResult.text, 'summary');
      if (extracted) return extracted;
      const stripped = routerResult.text.replace(/```[\s\S]*?```/g, '').trim();
      if (/^\{/.test(stripped)) return '';
      return stripped;
    })();

    const summary =
      parsed && typeof parsed.summary === 'string' && parsed.summary.trim()
        ? parsed.summary.trim().slice(0, 420)
        : fallbackCleanText.slice(0, 420);

    const valuationNote =
      parsed && typeof parsed.valuationNote === 'string' && parsed.valuationNote.trim()
        ? parsed.valuationNote.trim().slice(0, 520)
        : extractJsonStringField(routerResult.text, 'valuationNote')?.slice(0, 520);

    const result: AiLivePricesResponse = {
      domain: normalizedDomain,
      tld,
      taskType,
      model: `${routerResult.provider} · ${routerResult.model}`,
      fetchedAt: nowIso,
      cached: false,
      summary,
      ...(valuationNote ? { valuationNote } : {}),
      isPremiumWarning: Boolean(parsed?.isPremiumWarning),
      quotes: validatedQuotes,
      groundingSources: gathered.sources,
      webSearchQueries: [],
      ...(routerResult.meta ? { aiMeta: routerResult.meta } : {}),
    };

    if (summary || validatedQuotes.length > 0) {
      aiSummaryCache.set(cacheKey, { data: result, cachedAtMs: Date.now() });
    }

    return result;
  })().finally(() => {
    aiInFlight.delete(inFlightKey);
  });

  aiInFlight.set(inFlightKey, task);
  return task;
}
