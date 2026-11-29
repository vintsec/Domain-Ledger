import { TLD_MAP } from '../data/domainData';
import type { DomainSearchResponse } from '../types';

export type DiscoveryDomainStatus = 'available' | 'taken' | 'premium';

export type ComparisonRegistrarId = 'spaceship' | 'namecheap' | 'dynadot' | 'godaddy';

export interface RegistrarEstimate {
  registrarId: ComparisonRegistrarId;
  registrarName: string;
  regPrice: number;
  renewPrice: number;
  whoisPrivacyFree: boolean;
  promoNote?: string;
  affiliateUrl: string;
}

export interface DomainAvailabilityResult {
  domain: string;
  label: string;
  tld: string;
  status: DiscoveryDomainStatus;
  source: 'RDAP' | 'WHOIS' | 'DNS' | 'Fallback';
  registrar?: string;
  expiresAt?: string;
  estimatedRegPrice: number;
  estimatedRenewPrice: number;
  premiumPrice?: number;
  aftermarketVenue?: string;
  registrarQuotes: RegistrarEstimate[];
  checkedAt: string;
  latencyMs?: number;
  note?: string;
}

export interface DiscoveredDomainData {
  domain: string;
  tld: string;
  status: DiscoveryDomainStatus;
  estimatedRegPrice: number;
  estimatedRenewPrice: number;
  premiumPrice?: number;
  registrar?: string;
  expiresAt?: string;
  source: DomainAvailabilityResult['source'];
}

export interface CheckDomainAvailabilityResponse {
  query: string;
  label: string;
  tlds: string[];
  checkedAt: string;
  results: DomainAvailabilityResult[];
  usedFallback: boolean;
}

export const DEFAULT_MATRIX_TLDS: readonly string[] = [
  '.com',
  '.ai',
  '.io',
  '.app',
  '.dev',
  '.org',
  '.net',
  '.xyz',
];

export const EXTENDED_MATRIX_TLDS: readonly string[] = [
  '.co',
  '.tech',
  '.cloud',
  '.gg',
  '.sh',
  '.me',
  '.studio',
  '.tools',
  '.so',
  '.fyi',
];

// TODO: Connect live API — replace placeholder affiliate tracking IDs with live partner parameters
const AFFILIATE_CONFIG: Record<
  ComparisonRegistrarId,
  {
    name: string;
    whoisPrivacyFree: boolean;
    buildUrl: (domain: string) => string;
    fallbackRegMultiplier: number;
    fallbackRenewMultiplier: number;
  }
> = {
  spaceship: {
    name: 'Spaceship',
    whoisPrivacyFree: true,
    buildUrl: (domain) =>
      `https://www.spaceship.com/domain-search/?query=${encodeURIComponent(domain)}&utm_source=domainledger&utm_medium=affiliate&utm_campaign=intelligence_suite`,
    fallbackRegMultiplier: 0.92,
    fallbackRenewMultiplier: 0.95,
  },
  namecheap: {
    name: 'Namecheap',
    whoisPrivacyFree: true,
    buildUrl: (domain) =>
      `https://www.namecheap.com/domains/registration/results/?domain=${encodeURIComponent(domain)}&utm_source=domainledger&utm_medium=affiliate&utm_campaign=intelligence_suite`,
    fallbackRegMultiplier: 1.0,
    fallbackRenewMultiplier: 1.18,
  },
  dynadot: {
    name: 'Dynadot',
    whoisPrivacyFree: true,
    buildUrl: (domain) =>
      `https://www.dynadot.com/domain/search?domain=${encodeURIComponent(domain)}&utm_source=domainledger&utm_medium=affiliate&utm_campaign=intelligence_suite`,
    fallbackRegMultiplier: 0.96,
    fallbackRenewMultiplier: 1.02,
  },
  godaddy: {
    name: 'GoDaddy',
    whoisPrivacyFree: true,
    buildUrl: (domain) =>
      `https://www.godaddy.com/domainsearch/find?domainToCheck=${encodeURIComponent(domain)}&utm_source=domainledger&utm_medium=affiliate&utm_campaign=intelligence_suite`,
    fallbackRegMultiplier: 1.05,
    fallbackRenewMultiplier: 1.48,
  },
};

const COMPARISON_REGISTRAR_ORDER: ComparisonRegistrarId[] = [
  'spaceship',
  'namecheap',
  'dynadot',
  'godaddy',
];

const HIGH_VALUE_KEYWORDS = new Set([
  'ai',
  'pay',
  'bank',
  'cloud',
  'data',
  'flow',
  'nova',
  'flux',
  'pulse',
  'vault',
  'mint',
  'core',
  'sync',
  'grid',
  'labs',
  'mesh',
  'base',
  'peak',
  'apex',
  'echo',
  'aura',
  'kinetix',
  'ledger',
  'fin',
  'dev',
  'app',
  'hub',
  'pro',
]);

const AFTERMARKET_REGISTRAR_PATTERN =
  /hugedomains|afternic|dan\.com|sedo|dropcatch|buydomains|brandbucket|squadhelp|atom\.com|turncommerce|domainmarket/i;

const CACHE_TTL_MS = 2 * 60 * 1000;
const availabilityMemoryCache = new Map<
  string,
  { response: CheckDomainAvailabilityResponse; cachedAtMs: number }
>();

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function fnv1aHash(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function normalizeDomainQuery(rawQuery: string): {
  label: string;
  explicitTld: string | null;
} {
  const cleaned = rawQuery
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0]
    .trim();

  if (!cleaned) {
    return { label: '', explicitTld: null };
  }

  const dotIdx = cleaned.indexOf('.');
  let rawLabel = cleaned;
  let explicitTld: string | null = null;

  if (dotIdx > 0) {
    rawLabel = cleaned.slice(0, dotIdx);
    const candidateTld = cleaned.slice(dotIdx).replace(/[^a-z.]/g, '');
    if (/^\.[a-z]{2,24}$/.test(candidateTld)) {
      explicitTld = candidateTld;
    }
  }

  const sanitizedLabel = rawLabel
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63);

  return {
    label: sanitizedLabel,
    explicitTld,
  };
}

export function normalizeTld(raw: string): string | null {
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z.]/g, '');
  if (!cleaned) return null;
  const withDot = cleaned.startsWith('.') ? cleaned : `.${cleaned}`;
  return /^\.[a-z]{2,24}$/.test(withDot) ? withDot : null;
}

export function buildRegistrarQuotesForDomain(
  domain: string,
  tld: string
): RegistrarEstimate[] {
  // TODO: Connect live API — hydrate real-time cart quotes from Spaceship, Namecheap, Dynadot, and GoDaddy APIs
  const tldRec = TLD_MAP[tld];
  const fallbackBaseReg =
    tld === '.ai'
      ? 72
      : tld === '.io'
        ? 36
        : tld === '.co'
          ? 14
          : tld === '.xyz'
            ? 2.2
            : 12.99;
  const fallbackBaseRenew =
    tld === '.ai'
      ? 84
      : tld === '.io'
        ? 48
        : tld === '.co'
          ? 28
          : tld === '.xyz'
            ? 14
            : 16.99;

  return COMPARISON_REGISTRAR_ORDER.map((regId) => {
    const cfg = AFFILIATE_CONFIG[regId];
    const match = tldRec?.quotes.find((q) => q.registrarId === regId);

    const regPrice = match
      ? round2(match.regPrice)
      : round2(fallbackBaseReg * cfg.fallbackRegMultiplier);
    const renewPrice = match
      ? round2(match.renewPrice)
      : round2(fallbackBaseRenew * cfg.fallbackRenewMultiplier);

    return {
      registrarId: regId,
      registrarName: cfg.name,
      regPrice,
      renewPrice,
      whoisPrivacyFree: match ? match.whoisPrivacy : cfg.whoisPrivacyFree,
      promoNote: match?.promoNote,
      affiliateUrl: cfg.buildUrl(domain),
    };
  });
}

function estimatePremiumAftermarket(
  label: string,
  tld: string,
  registrar?: string
): { isPremium: boolean; premiumPrice?: number; venue?: string } {
  // TODO: Connect live API — query Afternic / SedoMLS / Registry EPP Premium Check APIs
  const hash = fnv1aHash(`${label}${tld}:premium`);
  const isShort = label.length <= 3;
  const isKeyword = HIGH_VALUE_KEYWORDS.has(label);
  const registrarIsAftermarket = Boolean(registrar && AFTERMARKET_REGISTRAR_PATTERN.test(registrar));

  if (registrarIsAftermarket) {
    const base = tld === '.com' ? 2200 : tld === '.ai' || tld === '.io' ? 1650 : 950;
    const step = (hash % 18) * 150;
    return {
      isPremium: true,
      premiumPrice: base + step,
      venue: hash % 2 === 0 ? 'Afternic' : 'Sedo',
    };
  }

  if (isShort && (tld === '.com' || tld === '.ai' || tld === '.io' || tld === '.app' || tld === '.dev')) {
    const base = tld === '.com' ? 4800 : tld === '.ai' ? 3200 : 1850;
    return {
      isPremium: true,
      premiumPrice: base + (hash % 15) * 250,
      venue: 'Registry Premium',
    };
  }

  if (isKeyword && (tld === '.ai' || tld === '.io' || tld === '.app' || tld === '.dev')) {
    return {
      isPremium: true,
      premiumPrice: 1450 + (hash % 12) * 200,
      venue: hash % 2 === 0 ? 'Registry Premium' : 'Afternic',
    };
  }

  return { isPremium: false };
}

function deterministicMockResult(
  label: string,
  tld: string,
  checkedAt: string
): DomainAvailabilityResult {
  // TODO: Connect live API — deterministic fallback used when live RDAP/WHOIS service is unreachable
  const domain = `${label}${tld}`;
  const hash = fnv1aHash(domain);
  const registrarQuotes = buildRegistrarQuotesForDomain(domain, tld);
  const cheapestReg = Math.min(...registrarQuotes.map((q) => q.regPrice));
  const cheapestRenew = Math.min(...registrarQuotes.map((q) => q.renewPrice));

  const premiumEval = estimatePremiumAftermarket(label, tld);
  const isCommonTakenWord = label.length <= 5 || HIGH_VALUE_KEYWORDS.has(label);

  let status: DiscoveryDomainStatus;
  let premiumPrice: number | undefined;
  let aftermarketVenue: string | undefined;
  let registrar: string | undefined;
  let expiresAt: string | undefined;

  if (premiumEval.isPremium && (tld === '.ai' || tld === '.io' || hash % 3 === 0)) {
    status = 'premium';
    premiumPrice = premiumEval.premiumPrice;
    aftermarketVenue = premiumEval.venue;
  } else if (isCommonTakenWord && (tld === '.com' || tld === '.org' || tld === '.net')) {
    if (hash % 5 === 0) {
      status = 'premium';
      premiumPrice = 1895 + (hash % 16) * 200;
      aftermarketVenue = hash % 2 === 0 ? 'Afternic' : 'Sedo';
    } else {
      status = 'taken';
      const sampleRegistrars = ['GoDaddy.com, LLC', 'Cloudflare, Inc.', 'Namecheap, Inc.', 'MarkMonitor Inc.'];
      registrar = sampleRegistrars[hash % sampleRegistrars.length];
      expiresAt = `${2027 + (hash % 4)}-${String((hash % 12) + 1).padStart(2, '0')}-${String((hash % 27) + 1).padStart(2, '0')}`;
    }
  } else {
    const roll = hash % 100;
    const takenThreshold = tld === '.com' ? 52 : tld === '.org' || tld === '.net' ? 35 : 22;
    const premiumThreshold = takenThreshold + 10;

    if (roll < takenThreshold) {
      status = 'taken';
      const sampleRegistrars = ['Namecheap, Inc.', 'Cloudflare, Inc.', 'GoDaddy.com, LLC', 'Porkbun LLC'];
      registrar = sampleRegistrars[hash % sampleRegistrars.length];
      expiresAt = `${2027 + (hash % 3)}-${String((hash % 12) + 1).padStart(2, '0')}-${String((hash % 27) + 1).padStart(2, '0')}`;
    } else if (roll < premiumThreshold) {
      status = 'premium';
      premiumPrice = (tld === '.com' ? 1495 : 895) + (hash % 10) * 150;
      aftermarketVenue = hash % 2 === 0 ? 'Afternic' : 'Registry Premium';
    } else {
      status = 'available';
    }
  }

  return {
    domain,
    label,
    tld,
    status,
    source: 'Fallback',
    registrar,
    expiresAt,
    estimatedRegPrice: cheapestReg,
    estimatedRenewPrice: cheapestRenew,
    premiumPrice,
    aftermarketVenue,
    registrarQuotes,
    checkedAt,
    note: 'Estimated via offline fallback',
  };
}

export async function checkDomainAvailability(
  query: string,
  tlds: string[] = [...DEFAULT_MATRIX_TLDS],
  signal?: AbortSignal
): Promise<CheckDomainAvailabilityResponse> {
  const { label, explicitTld } = normalizeDomainQuery(query);
  const checkedAt = new Date().toISOString();

  const normalizedTlds: string[] = [];
  if (explicitTld) {
    normalizedTlds.push(explicitTld);
  }
  for (const t of tlds) {
    const norm = normalizeTld(t);
    if (norm && !normalizedTlds.includes(norm)) {
      normalizedTlds.push(norm);
    }
  }
  if (normalizedTlds.length === 0) {
    normalizedTlds.push(...DEFAULT_MATRIX_TLDS);
  }

  if (!label) {
    return {
      query,
      label: '',
      tlds: normalizedTlds,
      checkedAt,
      results: [],
      usedFallback: false,
    };
  }

  const cacheKey = `${label}|${normalizedTlds.join(',')}`;
  const cached = availabilityMemoryCache.get(cacheKey);
  if (cached && Date.now() - cached.cachedAtMs < CACHE_TTL_MS) {
    return cached.response;
  }

  // TODO: Connect live API — currently leverages DomainLedger's /api/check-domain (IANA RDAP + WHOIS + DNS).
  // Swap or extend with direct EPP / Premium Aftermarket feeds (Afternic, SedoMLS, Registrar Bulk API) when ready.
  try {
    const chunks: string[][] = [];
    for (let i = 0; i < normalizedTlds.length; i += 12) {
      chunks.push(normalizedTlds.slice(i, i + 12));
    }

    const chunkResponses = await Promise.all(
      chunks.map(async (tldBatch) => {
        const res = await fetch('/api/check-domain', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: label, tlds: tldBatch }),
          signal,
        });
        if (!res.ok) {
          throw new Error(`RDAP service HTTP ${res.status}`);
        }
        return (await res.json()) as DomainSearchResponse;
      })
    );

    const byDomain = new Map(
      chunkResponses.flatMap((chunk) => chunk.results).map((item) => [item.domain, item])
    );

    const results: DomainAvailabilityResult[] = normalizedTlds.map((tld) => {
      const domain = `${label}${tld}`;
      const liveItem = byDomain.get(domain);
      const registrarQuotes = buildRegistrarQuotesForDomain(domain, tld);
      const cheapestReg = Math.min(...registrarQuotes.map((q) => q.regPrice));
      const cheapestRenew = Math.min(...registrarQuotes.map((q) => q.renewPrice));

      if (!liveItem || liveItem.status === 'unknown') {
        return deterministicMockResult(label, tld, checkedAt);
      }

      const premiumEval = estimatePremiumAftermarket(label, tld, liveItem.registrar);

      if (liveItem.status === 'registered') {
        if (premiumEval.isPremium && liveItem.registrar && AFTERMARKET_REGISTRAR_PATTERN.test(liveItem.registrar)) {
          return {
            domain,
            label,
            tld,
            status: 'premium',
            source: liveItem.source,
            registrar: liveItem.registrar,
            expiresAt: liveItem.expiresAt,
            estimatedRegPrice: cheapestReg,
            estimatedRenewPrice: cheapestRenew,
            premiumPrice: premiumEval.premiumPrice,
            aftermarketVenue: premiumEval.venue,
            registrarQuotes,
            checkedAt,
            latencyMs: liveItem.latencyMs,
            note: liveItem.note,
          };
        }

        return {
          domain,
          label,
          tld,
          status: 'taken',
          source: liveItem.source,
          registrar: liveItem.registrar,
          expiresAt: liveItem.expiresAt,
          estimatedRegPrice: cheapestReg,
          estimatedRenewPrice: cheapestRenew,
          registrarQuotes,
          checkedAt,
          latencyMs: liveItem.latencyMs,
          note: liveItem.note,
        };
      }

      // Live RDAP/WHOIS reports available — flag ultra-short / keyword registry premium tiers
      if (premiumEval.isPremium) {
        return {
          domain,
          label,
          tld,
          status: 'premium',
          source: liveItem.source,
          estimatedRegPrice: cheapestReg,
          estimatedRenewPrice: cheapestRenew,
          premiumPrice: premiumEval.premiumPrice,
          aftermarketVenue: premiumEval.venue,
          registrarQuotes,
          checkedAt,
          latencyMs: liveItem.latencyMs,
          note: 'Short or high-demand tier may carry registry premium',
        };
      }

      return {
        domain,
        label,
        tld,
        status: 'available',
        source: liveItem.source,
        estimatedRegPrice: cheapestReg,
        estimatedRenewPrice: cheapestRenew,
        registrarQuotes,
        checkedAt,
        latencyMs: liveItem.latencyMs,
        note: liveItem.note,
      };
    });

    const response: CheckDomainAvailabilityResponse = {
      query,
      label,
      tlds: normalizedTlds,
      checkedAt,
      results,
      usedFallback: false,
    };

    availabilityMemoryCache.set(cacheKey, { response, cachedAtMs: Date.now() });
    return response;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }

    // Deterministic offline fallback so Instant Search stays responsive even if RDAP endpoint fails
    const fallbackResults = normalizedTlds.map((tld) =>
      deterministicMockResult(label, tld, checkedAt)
    );
    return {
      query,
      label,
      tlds: normalizedTlds,
      checkedAt,
      results: fallbackResults,
      usedFallback: true,
    };
  }
}
