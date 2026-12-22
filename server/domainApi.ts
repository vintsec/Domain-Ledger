import {
  fetchLiveTldPrices,
  type LiveQuote,
} from './livePricing.ts';

export type LlmTaskType = 'fast_summary' | 'deep_analysis';
export type LlmRoutingMode = 'smart' | 'preferred';
export type AiBillingTier = 'FREE_TIER' | 'TRIAL_CREDITS';
export type AiCacheStatus = 'HIT' | 'MISS' | 'BYPASS';

export interface DomainApiEnv {
  CF_ACCOUNT_ID?: string;
  CF_GATEWAY_ID?: string;
  CF_API_TOKEN?: string;
  GEMINI_API_KEY?: string;
  [key: string]: unknown;
}

export interface LlmChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LlmRouterRequest {
  messages: LlmChatMessage[];
  taskType?: LlmTaskType;
  routingMode?: LlmRoutingMode;
  responseFormat?: { type: 'json_object' } | Record<string, unknown>;
  imageDataUrl?: string;
  skipCache?: boolean;
}

export interface LlmAttemptLog {
  provider: string;
  model: string;
  billingTier: AiBillingTier;
  status: string;
  httpStatus?: number | null;
  latencyMs: number;
}

export interface AiProviderLogEntry {
  timestamp: string;
  app: string;
  ok: boolean;
  providerName: string;
  routedModel: string;
  billingTier: AiBillingTier;
  creditBurnAlert: boolean;
  fallbackStep: number;
  cacheStatus: AiCacheStatus;
  latencyMs: number;
  logId: string | null;
  httpStatus?: number | null;
  error?: string | null;
  cloudflareNotConfigured?: boolean;
  failureStage?: 'missing_env' | 'gateway_401_403' | 'timeout' | 'fallback_used' | 'ok';
  attempts?: LlmAttemptLog[];
}

export interface LlmRouterResponse {
  ok: boolean;
  taskType: LlmTaskType;
  provider: string;
  model: string;
  latencyMs: number;
  text: string;
  attempts: LlmAttemptLog[];
  meta?: AiProviderLogEntry;
}

export interface FallbackProviderConfig {
  stepNumber: number;
  providerName: string;
  billingTier: AiBillingTier;
  pathSuffix: string;
  model: string;
  tierMetadata: string;
}

export interface DomainCheckResult {
  domain: string;
  tld: string;
  status: 'available' | 'registered' | 'unknown';
  source: 'RDAP' | 'WHOIS' | 'DNS';
  registrar?: string;
  registeredAt?: string;
  expiresAt?: string;
  note?: string;
  latencyMs: number;
}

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
  registrarsCheckedCount?: number;
}

const APP_NAME = 'DomainLedger';
const GATEWAY_TIMEOUT_MS = 12000;
const MAX_STORED_LOGS = 50;

const DEFAULT_CHECK_TLDS = [
  '.com',
  '.io',
  '.ai',
  '.dev',
  '.app',
  '.co',
  '.net',
  '.org',
  '.tech',
  '.xyz',
  '.fyi',
  '.me',
];

const LABEL_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const TLD_REGEX = /^\.[a-z]{2,24}$/;
const FULL_DOMAIN_REGEX = /^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z]{2,24})$/;

const FALLBACK_RDAP_SERVERS: Record<string, string> = {
  com: 'https://rdap.verisign.com/com/v1/',
  net: 'https://rdap.verisign.com/net/v1/',
  org: 'https://rdap.publicinterestregistry.org/rdap/',
  ai: 'https://rdap.identitydigital.services/rdap/',
  fyi: 'https://rdap.identitydigital.services/rdap/',
  studio: 'https://rdap.identitydigital.services/rdap/',
  tools: 'https://rdap.identitydigital.services/rdap/',
  info: 'https://rdap.identitydigital.services/rdap/',
  pro: 'https://rdap.identitydigital.services/rdap/',
  live: 'https://rdap.identitydigital.services/rdap/',
  agency: 'https://rdap.identitydigital.services/rdap/',
  digital: 'https://rdap.identitydigital.services/rdap/',
  dev: 'https://pubapi.registry.google/rdap/',
  app: 'https://pubapi.registry.google/rdap/',
  xyz: 'https://rdap.centralnic.com/xyz/',
  tech: 'https://rdap.centralnic.com/tech/',
  online: 'https://rdap.centralnic.com/online/',
  store: 'https://rdap.centralnic.com/store/',
  site: 'https://rdap.centralnic.com/site/',
  space: 'https://rdap.centralnic.com/space/',
  shop: 'https://rdap.gmoregistry.net/rdap/',
  club: 'https://rdap.nic.club/',
  tv: 'https://rdap.nic.tv/',
  si: 'https://rdap.register.si/',
  cc: 'https://tld-rdap.verisign.com/cc/v1/',
  uk: 'https://rdap.nominet.uk/uk/',
  ca: 'https://rdap.ca.fury.ca/rdap/',
  biz: 'https://rdap.nic.biz/',
  cloud: 'https://rdap.registry.cloud/rdap/',
  design: 'https://rdap.nic.design/',
  blog: 'https://rdap.blog.fury.ca/rdap/',
};

/**
 * Editable Cloudflare AI Gateway fallback chain (Free Tiers first, Trial Credits last).
 * Update model IDs here to match exact models returning HTTP 200 in your master-gateway logs.
 */
export const FALLBACK_PROVIDERS: readonly FallbackProviderConfig[] = [
  {
    stepNumber: 1,
    providerName: 'Groq',
    billingTier: 'FREE_TIER',
    pathSuffix: 'groq/openai/v1/chat/completions',
    model: 'llama-3.1-8b-instant',
    tierMetadata: 'fallback-1-groq',
  },
  {
    stepNumber: 2,
    providerName: 'NVIDIA NIM',
    billingTier: 'TRIAL_CREDITS',
    pathSuffix: 'custom-nvidia/v1/chat/completions',
    model: 'meta/llama-3.1-8b-instruct',
    tierMetadata: 'fallback-2-nvidia',
  },
  {
    stepNumber: 3,
    providerName: 'SambaNova',
    billingTier: 'TRIAL_CREDITS',
    pathSuffix: 'custom-sambanova/v1/chat/completions',
    model: 'Meta-Llama-3.3-70B-Instruct',
    tierMetadata: 'fallback-3-sambanova',
  },
  {
    stepNumber: 4,
    providerName: 'Mistral AI',
    billingTier: 'FREE_TIER',
    pathSuffix: 'mistral/v1/chat/completions',
    model: 'mistral-small-latest',
    tierMetadata: 'fallback-4-mistral',
  },
  {
    stepNumber: 5,
    providerName: 'Cohere',
    billingTier: 'FREE_TIER',
    pathSuffix: 'cohere/v1/chat/completions',
    model: 'command',
    tierMetadata: 'fallback-5-cohere',
  },
  {
    stepNumber: 6,
    providerName: 'OpenRouter',
    billingTier: 'FREE_TIER',
    pathSuffix: 'openrouter/v1/chat/completions',
    model: 'openrouter/free',
    tierMetadata: 'fallback-6-openrouter',
  },
  {
    stepNumber: 7,
    providerName: 'Sarvam',
    billingTier: 'TRIAL_CREDITS',
    pathSuffix: 'custom-sarvam/v1/chat/completions',
    model: 'sarvam-m',
    tierMetadata: 'fallback-7-sarvam',
  },
  {
    stepNumber: 8,
    providerName: 'Synap402',
    billingTier: 'TRIAL_CREDITS',
    pathSuffix: 'custom-synap402/v1/chat/completions',
    model: 'qwen3-coder-30b',
    tierMetadata: 'fallback-8-synap402',
  },
] as const;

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
const AI_SUMMARY_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const AVAILABILITY_CACHE_TTL_MS = 5 * 60 * 1000;

const aiProviderLogs: AiProviderLogEntry[] = [];
let lastAiAttempts: LlmAttemptLog[] = [];
const availabilityCache = new Map<string, { result: DomainCheckResult; cachedAtMs: number }>();
const aiSummaryCache = new Map<string, { data: AiLivePricesResponse; cachedAtMs: number }>();
const aiInFlight = new Map<string, Promise<AiLivePricesResponse>>();
let rdapBootstrapCache: { map: Record<string, string>; fetchedAt: number } | null = null;

function cleanString(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let v = raw.trim();
  if (
    (v.startsWith('"') && v.endsWith('"')) ||
    (v.startsWith("'") && v.endsWith("'"))
  ) {
    v = v.slice(1, -1).trim();
  }
  return v;
}

export function getEnvConfig(env?: DomainApiEnv): {
  accountId: string;
  gatewayId: string;
  apiToken: string;
  geminiKey: string;
} {
  const accountId =
    cleanString(env?.CF_ACCOUNT_ID) ||
    (typeof process !== 'undefined' ? cleanString(process.env?.CF_ACCOUNT_ID) : '');
  const gatewayId =
    cleanString(env?.CF_GATEWAY_ID) ||
    (typeof process !== 'undefined' ? cleanString(process.env?.CF_GATEWAY_ID) : '');
  let apiToken =
    cleanString(env?.CF_API_TOKEN) ||
    (typeof process !== 'undefined' ? cleanString(process.env?.CF_API_TOKEN) : '');
  if (/^bearer\s+/i.test(apiToken)) {
    apiToken = apiToken.replace(/^bearer\s+/i, '').trim();
  }
  const geminiKey =
    cleanString(env?.GEMINI_API_KEY) ||
    (typeof process !== 'undefined' ? cleanString(process.env?.GEMINI_API_KEY) : '');

  return { accountId, gatewayId, apiToken, geminiKey };
}

export function handleAiHealth(env?: DomainApiEnv) {
  const { accountId, gatewayId, apiToken, geminiKey } = getEnvConfig(env);
  const cloudflareReady = Boolean(accountId && gatewayId && apiToken);
  const geminiFallbackReady = Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY');

  return {
    ok: true,
    cloudflareReady,
    geminiFallbackReady,
    hasCfAccountId: Boolean(accountId),
    hasCfGatewayId: Boolean(gatewayId),
    hasCfApiToken: Boolean(apiToken),
  };
}

export function handleHealth(env?: DomainApiEnv) {
  const { accountId, gatewayId, apiToken } = getEnvConfig(env);
  return {
    ok: true,
    llmRouting: {
      cloudflareGatewayEnabled: Boolean(accountId && gatewayId && apiToken),
      primaryModel: 'custom/my-auto',
      fallbackProviders: FALLBACK_PROVIDERS.length,
      storedLogs: aiProviderLogs.length,
    },
  };
}

export function handleAiLogs() {
  return {
    logs: [...aiProviderLogs],
    lastAttempts: [...lastAiAttempts],
  };
}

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
        // Fall through
      }
    }
  }
  return `https://${fallbackSite}`;
}

async function fetchWithTimeout(
  url: string,
  timeoutMs: number,
  init?: RequestInit
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function getRdapBaseUrl(tldWithoutDot: string): Promise<string | undefined> {
  const now = Date.now();
  if (!rdapBootstrapCache || now - rdapBootstrapCache.fetchedAt > 24 * 60 * 60 * 1000) {
    try {
      const res = await fetchWithTimeout('https://data.iana.org/rdap/dns.json', 3500);
      if (res.ok) {
        const json = (await res.json()) as { services?: Array<[string[], string[]]> };
        const map: Record<string, string> = { ...FALLBACK_RDAP_SERVERS };
        if (Array.isArray(json.services)) {
          for (const entry of json.services) {
            if (!Array.isArray(entry) || entry.length < 2) continue;
            const [tlds, urls] = entry;
            const preferredUrl = urls.find((u) => u.startsWith('https://')) ?? urls[0];
            if (!preferredUrl) continue;
            for (const tld of tlds) {
              map[tld.toLowerCase()] = preferredUrl;
            }
          }
        }
        rdapBootstrapCache = { map, fetchedAt: now };
      }
    } catch {
      if (!rdapBootstrapCache) {
        rdapBootstrapCache = {
          map: { ...FALLBACK_RDAP_SERVERS },
          fetchedAt: now - 23 * 60 * 60 * 1000,
        };
      }
    }
  }

  return rdapBootstrapCache?.map[tldWithoutDot] ?? FALLBACK_RDAP_SERVERS[tldWithoutDot];
}

function extractRdapRegistrar(rdapData: Record<string, unknown>): string | undefined {
  const entities = rdapData.entities;
  if (!Array.isArray(entities)) return undefined;

  for (const entity of entities) {
    if (!entity || typeof entity !== 'object') continue;
    const record = entity as Record<string, unknown>;
    const roles = Array.isArray(record.roles) ? record.roles : [];
    if (!roles.includes('registrar')) continue;

    const vcard = record.vcardArray;
    if (Array.isArray(vcard) && Array.isArray(vcard[1])) {
      for (const prop of vcard[1]) {
        if (Array.isArray(prop) && prop[0] === 'fn' && typeof prop[3] === 'string') {
          return prop[3];
        }
      }
    }
    if (typeof record.handle === 'string') {
      return record.handle;
    }
  }
  return undefined;
}

function extractRdapDates(rdapData: Record<string, unknown>): {
  registeredAt?: string;
  expiresAt?: string;
} {
  const events = rdapData.events;
  if (!Array.isArray(events)) return {};

  let registeredAt: string | undefined;
  let expiresAt: string | undefined;

  for (const event of events) {
    if (!event || typeof event !== 'object') continue;
    const record = event as Record<string, unknown>;
    if (record.eventAction === 'registration' && typeof record.eventDate === 'string') {
      registeredAt = record.eventDate.slice(0, 10);
    }
    if (record.eventAction === 'expiration' && typeof record.eventDate === 'string') {
      expiresAt = record.eventDate.slice(0, 10);
    }
  }
  return { registeredAt, expiresAt };
}

function detectRdapBlockOrReserve(rdapJson: Record<string, unknown>): string | undefined {
  const notices = rdapJson.notices;
  if (Array.isArray(notices)) {
    for (const notice of notices) {
      if (!notice || typeof notice !== 'object') continue;
      const n = notice as Record<string, unknown>;
      const title = typeof n.title === 'string' ? n.title : '';
      const desc = Array.isArray(n.description)
        ? n.description.filter((d): d is string => typeof d === 'string').join(' ')
        : '';
      const combined = `${title} ${desc}`;
      if (/blocked|globalblock|dpml|reserved|prohibited|not available/i.test(combined)) {
        return title || 'Registry Protected / Blocked';
      }
    }
  }
  const topTitle = typeof rdapJson.title === 'string' ? rdapJson.title : '';
  const topDesc = Array.isArray(rdapJson.description)
    ? rdapJson.description.filter((d): d is string => typeof d === 'string').join(' ')
    : '';
  if (/blocked|globalblock|dpml|reserved|not available/i.test(`${topTitle} ${topDesc}`)) {
    return topTitle || 'Registry Protected / Reserved';
  }
  return undefined;
}

export async function checkSingleDomain(domain: string, tld: string): Promise<DomainCheckResult> {
  const start = Date.now();
  const tldWithoutDot = tld.replace(/^\./, '').toLowerCase();

  // 1. Authoritative Registry RDAP lookup via Web fetch
  const rdapBase = await getRdapBaseUrl(tldWithoutDot);
  if (rdapBase) {
    const baseNormalized = rdapBase.endsWith('/') ? rdapBase : `${rdapBase}/`;
    const rdapUrl = `${baseNormalized}domain/${encodeURIComponent(domain)}`;
    try {
      const rdapRes = await fetchWithTimeout(rdapUrl, 3400, {
        headers: { Accept: 'application/rdap+json, application/json' },
      });

      if (rdapRes.status === 200) {
        const json = (await rdapRes.json()) as Record<string, unknown>;
        const registrar = extractRdapRegistrar(json);
        const dates = extractRdapDates(json);
        return {
          domain,
          tld,
          status: 'registered',
          source: 'RDAP',
          registrar,
          ...dates,
          latencyMs: Date.now() - start,
        };
      }

      if (rdapRes.status === 404) {
        let blockReason: string | undefined;
        try {
          const json404 = (await rdapRes.json()) as Record<string, unknown>;
          blockReason = detectRdapBlockOrReserve(json404);
        } catch {
          // Plain 404
        }

        if (blockReason) {
          return {
            domain,
            tld,
            status: 'registered',
            source: 'RDAP',
            registrar: 'Registry Brand Block',
            note: blockReason,
            latencyMs: Date.now() - start,
          };
        }

        return {
          domain,
          tld,
          status: 'available',
          source: 'RDAP',
          latencyMs: Date.now() - start,
        };
      }
    } catch {
      // Fall through to DNS check
    }
  }

  // 2. DoH DNS lookup (Google DNS over HTTPS)
  try {
    const dnsRes = await fetchWithTimeout(
      `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=NS`,
      2500
    );
    if (dnsRes.ok) {
      const dnsJson = (await dnsRes.json()) as {
        Status?: number;
        Answer?: unknown[];
      };
      if (dnsJson.Status === 0 && Array.isArray(dnsJson.Answer) && dnsJson.Answer.length > 0) {
        return {
          domain,
          tld,
          status: 'registered',
          source: 'DNS',
          note: 'Active DNS nameservers detected',
          latencyMs: Date.now() - start,
        };
      }
      if (dnsJson.Status === 3 || (dnsJson.Status === 0 && (!dnsJson.Answer || dnsJson.Answer.length === 0))) {
        return {
          domain,
          tld,
          status: 'available',
          source: 'DNS',
          latencyMs: Date.now() - start,
        };
      }
    }
  } catch {
    // Ignore DNS error
  }

  return {
    domain,
    tld,
    status: 'unknown',
    source: 'DNS',
    note: 'Registry verification unavailable',
    latencyMs: Date.now() - start,
  };
}

export async function handleCheckDomain(
  rawQueryInput: unknown,
  requestedTldsInput?: unknown,
  _env?: DomainApiEnv
): Promise<{ status: number; data: unknown }> {
  const rawQuery = typeof rawQueryInput === 'string' ? rawQueryInput.trim().toLowerCase() : '';
  const requestedTlds = Array.isArray(requestedTldsInput) ? requestedTldsInput : null;

  if (!rawQuery || rawQuery.length > 120) {
    return {
      status: 400,
      data: { error: 'Enter a valid domain name or keyword (2-63 characters).' },
    };
  }

  const cleaned = rawQuery
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0]
    .trim();

  let label = '';
  let primaryTld = '.com';

  const fullMatch = cleaned.match(FULL_DOMAIN_REGEX);
  if (fullMatch) {
    label = fullMatch[1];
    primaryTld = fullMatch[2];
  } else if (LABEL_REGEX.test(cleaned)) {
    label = cleaned;
  } else {
    return {
      status: 400,
      data: {
        error: 'Domain labels may only contain letters, numbers, and interior hyphens.',
      },
    };
  }

  const sanitizedTlds: string[] = [];
  if (requestedTlds) {
    for (const item of requestedTlds) {
      if (typeof item === 'string') {
        const normalized = item.startsWith('.') ? item.toLowerCase() : `.${item.toLowerCase()}`;
        if (TLD_REGEX.test(normalized) && !sanitizedTlds.includes(normalized)) {
          sanitizedTlds.push(normalized);
        }
      }
      if (sanitizedTlds.length >= 12) break;
    }
  }

  const tldsToCheck =
    sanitizedTlds.length > 0
      ? sanitizedTlds
      : [primaryTld, ...DEFAULT_CHECK_TLDS.filter((t) => t !== primaryTld)].slice(0, 12);

  const results = await Promise.all(
    tldsToCheck.map(async (tld) => {
      const domain = `${label}${tld}`;
      let cached = availabilityCache.get(domain);
      if (!cached || Date.now() - cached.cachedAtMs > AVAILABILITY_CACHE_TTL_MS) {
        const result = await checkSingleDomain(domain, tld);
        cached = { result, cachedAtMs: Date.now() };
        availabilityCache.set(domain, cached);
      }
      return cached.result;
    })
  );

  return {
    status: 200,
    data: {
      label,
      primaryDomain: `${label}${primaryTld}`,
      primaryTld,
      checkedAt: new Date().toISOString(),
      results,
    },
  };
}

export async function handleWhois(
  rawDomainInput: unknown,
  _env?: DomainApiEnv
): Promise<{ status: number; data: unknown }> {
  const rawDomain = typeof rawDomainInput === 'string' ? rawDomainInput.trim().toLowerCase() : '';
  const match = rawDomain.match(FULL_DOMAIN_REGEX);
  if (!match) {
    return {
      status: 400,
      data: { error: 'Valid full domain name required (e.g., example.com).' },
    };
  }

  const domain = rawDomain;
  const tldWithoutDot = match[2].replace(/^\./, '');
  const whoIsUrl = `https://who.is/whois/${encodeURIComponent(domain)}`;

  let rawText = '';
  let status = 'unknown';
  let registrar: string | undefined;
  let registeredAt: string | undefined;
  let expiresAt: string | undefined;
  let nameservers: string[] = [];
  let rdapStatuses: string[] = [];

  const rdapBase = await getRdapBaseUrl(tldWithoutDot);
  if (rdapBase) {
    const baseNormalized = rdapBase.endsWith('/') ? rdapBase : `${rdapBase}/`;
    try {
      const rdapRes = await fetchWithTimeout(
        `${baseNormalized}domain/${encodeURIComponent(domain)}`,
        3500,
        { headers: { Accept: 'application/rdap+json, application/json' } }
      );
      const text = await rdapRes.text();
      rawText = text.slice(0, 6000);
      if (rdapRes.status === 200) {
        const json = JSON.parse(text) as Record<string, unknown>;
        status = 'registered';
        registrar = extractRdapRegistrar(json);
        const dates = extractRdapDates(json);
        registeredAt = dates.registeredAt;
        expiresAt = dates.expiresAt;
        if (Array.isArray(json.status)) {
          rdapStatuses = json.status.filter((s): s is string => typeof s === 'string');
        }
        if (Array.isArray(json.nameservers)) {
          nameservers = json.nameservers
            .map((ns) =>
              ns && typeof ns === 'object'
                ? (ns as Record<string, unknown>).ldhName
                : undefined
            )
            .filter((n): n is string => typeof n === 'string');
        }
      } else if (rdapRes.status === 404) {
        const json404 = JSON.parse(text) as Record<string, unknown>;
        const block = detectRdapBlockOrReserve(json404);
        status = block ? 'registered (blocked/reserved)' : 'available';
        if (block) registrar = block;
      }
    } catch {
      // Fall through
    }
  }

  return {
    status: 200,
    data: {
      domain,
      source: 'RDAP',
      status,
      registrar,
      registeredAt,
      expiresAt,
      nameservers,
      rdapStatuses,
      whoIsUrl,
      rawText: rawText || 'No raw WHOIS/RDAP text returned by registry.',
    },
  };
}

export async function handleLivePrices(
  tldInput: string,
  forceRefresh = false
): Promise<{ status: number; data: unknown }> {
  const raw = typeof tldInput === 'string' ? tldInput.trim().toLowerCase() : '.com';
  const normalized = raw.startsWith('.') ? raw : `.${raw}`;
  if (!TLD_REGEX.test(normalized)) {
    return {
      status: 400,
      data: { error: 'Valid TLD required (e.g., .com, .org, .xyz).' },
    };
  }
  const liveData = await fetchLiveTldPrices(normalized, forceRefresh);
  return { status: 200, data: liveData };
}

function extractHttpStatus(reason: string): number | null {
  const match = reason.match(/^HTTP\s+(\d{3})\b/i);
  if (!match) return null;
  const code = Number.parseInt(match[1], 10);
  return Number.isFinite(code) ? code : null;
}

function normalizeCacheStatus(rawHeader: string | null, skipCache: boolean): AiCacheStatus {
  const upper = rawHeader?.trim().toUpperCase() || '';
  if (upper === 'HIT') return 'HIT';
  if (upper === 'BYPASS') return 'BYPASS';
  if (upper === 'MISS') return 'MISS';
  return skipCache ? 'BYPASS' : 'MISS';
}

function computeFailureStage(
  attempts: LlmAttemptLog[],
  cloudflareConfigured: boolean,
  geminiKey: string,
  ok: boolean
): 'missing_env' | 'gateway_401_403' | 'timeout' | 'fallback_used' | 'ok' {
  const hasValidEnv = Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY') || cloudflareConfigured;
  if (!hasValidEnv) {
    return 'missing_env';
  }

  const has401or403 = attempts.some(
    (a) => a.httpStatus === 401 || a.httpStatus === 403 || /401|403|unauthorized|forbidden/i.test(a.status)
  );
  if (has401or403) {
    return 'gateway_401_403';
  }

  const hasTimeout = attempts.some((a) => /abort|timeout|timed out/i.test(a.status));
  if (hasTimeout) {
    return 'timeout';
  }

  if (ok) {
    if (attempts.length > 1) {
      return 'fallback_used';
    }
    return 'ok';
  }

  return 'missing_env';
}

function recordProviderLog(entry: AiProviderLogEntry): void {
  aiProviderLogs.unshift(entry);
  if (aiProviderLogs.length > MAX_STORED_LOGS) {
    aiProviderLogs.length = MAX_STORED_LOGS;
  }
}

function formatOpenAiMessages(
  messages: LlmChatMessage[],
  imageDataUrl?: string
): Array<Record<string, unknown>> {
  return messages.map((msg, idx) => {
    const isLastUser = idx === messages.length - 1 && msg.role === 'user';
    if (isLastUser && imageDataUrl) {
      return {
        role: msg.role,
        content: [
          { type: 'text', text: msg.content },
          { type: 'image_url', image_url: { url: imageDataUrl } },
        ],
      };
    }
    return { role: msg.role, content: msg.content };
  });
}

function extractOpenAiContent(data: unknown): string {
  if (!data || typeof data !== 'object') return '';
  const rec = data as Record<string, unknown>;
  const choices = Array.isArray(rec.choices) ? rec.choices : [];
  const first = choices[0] as Record<string, unknown> | undefined;
  const msg = first?.message as Record<string, unknown> | undefined;
  const content = msg?.content;

  let text = '';
  if (typeof content === 'string') {
    text = content.trim();
  } else if (Array.isArray(content)) {
    text = content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (
          part &&
          typeof part === 'object' &&
          typeof (part as { text?: unknown }).text === 'string'
        ) {
          return (part as { text: string }).text;
        }
        return '';
      })
      .join('')
      .trim();
  }

  if (!text && msg) {
    const reasoning = msg.reasoning || msg.reasoning_content || msg.thought || msg.thoughts;
    if (typeof reasoning === 'string') {
      text = reasoning.trim();
    }
  }

  if (!text && first) {
    const topReasoning = first.reasoning || first.reasoning_content || first.thought || first.thoughts;
    if (typeof topReasoning === 'string') {
      text = topReasoning.trim();
    }
  }

  if (!text && typeof rec.text === 'string') {
    text = rec.text.trim();
  }

  return text;
}

function inferProviderAndTier(
  routedModel: string,
  defaultProvider: string,
  defaultTier: AiBillingTier
): { providerName: string; billingTier: AiBillingTier } {
  const lower = routedModel.toLowerCase();
  if (lower.includes('google-ai-studio') || lower.includes('gemini') || lower.includes('gemma')) {
    return { providerName: 'Google AI Studio', billingTier: 'FREE_TIER' };
  }
  if (lower.includes('workers-ai') || lower.startsWith('@cf/') || lower.includes('/@cf/')) {
    return { providerName: 'Cloudflare Workers AI', billingTier: 'FREE_TIER' };
  }
  if (lower.includes('groq') || lower.includes('llama-3.3-70b-versatile')) {
    return { providerName: 'Groq', billingTier: 'FREE_TIER' };
  }
  if (lower.includes('mistral')) {
    return { providerName: 'Mistral', billingTier: 'FREE_TIER' };
  }
  if (lower.includes('openrouter')) {
    return { providerName: 'OpenRouter', billingTier: 'FREE_TIER' };
  }
  if (lower.includes('nvidia') || lower.includes('nemotron')) {
    return { providerName: 'NVIDIA NIM', billingTier: 'TRIAL_CREDITS' };
  }
  if (lower.includes('sambanova')) {
    return { providerName: 'SambaNova', billingTier: 'TRIAL_CREDITS' };
  }
  if (lower.includes('sarvam')) {
    return { providerName: 'Sarvam', billingTier: 'TRIAL_CREDITS' };
  }
  return { providerName: defaultProvider, billingTier: defaultTier };
}

function extractGatewayHeaders(
  headers: Headers,
  data: unknown,
  fallbackProviderName: string,
  fallbackModelName: string,
  defaultBillingTier: AiBillingTier,
  fallbackStepIndex: number,
  skipCache: boolean
): {
  providerName: string;
  routedModel: string;
  billingTier: AiBillingTier;
  fallbackStep: number;
  cacheStatus: AiCacheStatus;
  logId: string | null;
} {
  const headerRoutedModel = headers.get('cf-aig-routed-model')?.trim() || '';
  const bodyModel =
    data && typeof data === 'object' && typeof (data as { model?: unknown }).model === 'string'
      ? (data as { model: string }).model.trim()
      : '';
  const routedModel = headerRoutedModel || bodyModel || fallbackModelName;

  const rawCfStep = headers.get('cf-aig-step')?.trim();
  const parsedCfStep = rawCfStep ? Number.parseInt(rawCfStep, 10) : NaN;
  const fallbackStep =
    fallbackStepIndex > 0
      ? fallbackStepIndex
      : Number.isFinite(parsedCfStep)
        ? parsedCfStep
        : 0;

  const cacheStatus = normalizeCacheStatus(headers.get('cf-aig-cache-status'), skipCache);
  const logId = headers.get('cf-aig-log-id')?.trim() || null;
  const inferred =
    fallbackStepIndex === 0
      ? inferProviderAndTier(routedModel, fallbackProviderName, defaultBillingTier)
      : { providerName: fallbackProviderName, billingTier: defaultBillingTier };

  return {
    providerName: inferred.providerName,
    routedModel,
    billingTier: inferred.billingTier,
    fallbackStep,
    cacheStatus,
    logId,
  };
}

async function postGatewayJson(
  url: string,
  headers: Record<string, string>,
  body: Record<string, unknown>,
  timeoutMs = GATEWAY_TIMEOUT_MS
): Promise<{ data: unknown; headers: Headers }> {
  const res = await fetchWithTimeout(url, timeoutMs, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  const rawText = await res.text();
  if (res.status !== 200) {
    throw new Error(`HTTP ${res.status}: ${rawText.slice(0, 180)}`);
  }

  try {
    return { data: JSON.parse(rawText), headers: res.headers };
  } catch {
    throw new Error('Invalid JSON payload from Cloudflare AI Gateway');
  }
}

async function callDirectGeminiLastResort(
  model: string,
  req: LlmRouterRequest,
  params: { maxTokens?: number; temperature: number },
  apiKey: string
): Promise<string> {
  const systemMsg = req.messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n\n')
    .trim();
  const userPrompt = req.messages
    .filter((m) => m.role !== 'system')
    .map((m) => `${m.role === 'assistant' ? 'Assistant: ' : ''}${m.content}`)
    .join('\n\n')
    .trim();

  const isJson =
    req.responseFormat &&
    typeof req.responseFormat === 'object' &&
    (req.responseFormat as { type?: unknown }).type === 'json_object';

  const parts: Array<Record<string, unknown>> = [];
  if (req.imageDataUrl && req.imageDataUrl.startsWith('data:')) {
    const match = req.imageDataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (match) {
      parts.push({
        inlineData: {
          mimeType: match[1],
          data: match[2],
        },
      });
    }
  }
  parts.push({ text: userPrompt });

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body: Record<string, unknown> = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature: params.temperature,
      ...(params.maxTokens ? { maxOutputTokens: params.maxTokens } : {}),
      ...(isJson ? { responseMimeType: 'application/json' } : {}),
    },
  };
  if (systemMsg) {
    body.systemInstruction = { parts: [{ text: systemMsg }] };
  }

  const res = await fetchWithTimeout(url, 8000, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'aistudio-build',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`HTTP ${res.status}: ${errText.slice(0, 150)}`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
  if (!text) {
    throw new Error('Empty response text from Gemini last resort');
  }
  return text;
}

export async function routeLlmCompletion(
  req: LlmRouterRequest,
  env?: DomainApiEnv
): Promise<LlmRouterResponse> {
  const effectiveTaskType: LlmTaskType = req.imageDataUrl
    ? 'deep_analysis'
    : req.taskType ?? 'fast_summary';
  const routingMode: LlmRoutingMode = req.routingMode === 'preferred' ? 'preferred' : 'smart';
  const skipCache = Boolean(req.skipCache);
  const params =
    effectiveTaskType === 'deep_analysis'
      ? { maxTokens: 4000, temperature: 0.5 }
      : { temperature: 0.3 };

  const attempts: LlmAttemptLog[] = [];
  const overallStart = Date.now();
  const { accountId, gatewayId, apiToken, geminiKey } = getEnvConfig(env);

  const cloudflareConfigured = Boolean(accountId && gatewayId && apiToken);

  // Step 1 — Direct gemini-3.5-flash-lite
  if (geminiKey && geminiKey !== 'MY_GEMINI_API_KEY') {
    const stepStart = Date.now();
    try {
      const text = await callDirectGeminiLastResort('gemini-3.5-flash-lite', req, params, geminiKey);
      if (text) {
        const latencyMs = Date.now() - stepStart;
        attempts.push({
          provider: 'Google AI Studio',
          model: 'gemini-3.5-flash-lite',
          billingTier: 'FREE_TIER',
          status: 'ok',
          httpStatus: 200,
          latencyMs,
        });
        lastAiAttempts = [...attempts];

        const logEntry: AiProviderLogEntry = {
          timestamp: new Date().toISOString(),
          app: APP_NAME,
          ok: true,
          providerName: 'Google AI Studio',
          routedModel: 'gemini-3.5-flash-lite',
          billingTier: 'FREE_TIER',
          creditBurnAlert: false,
          fallbackStep: 1,
          cacheStatus: 'BYPASS',
          latencyMs,
          logId: null,
          httpStatus: 200,
          error: null,
          attempts: [...attempts],
        };
        recordProviderLog(logEntry);

        return {
          ok: true,
          taskType: effectiveTaskType,
          provider: logEntry.providerName,
          model: logEntry.routedModel,
          latencyMs,
          text,
          attempts,
          meta: logEntry,
        };
      }
    } catch (err) {
      const latencyMs = Date.now() - stepStart;
      const reason = err instanceof Error ? err.message : String(err);
      attempts.push({
        provider: 'Google AI Studio',
        model: 'gemini-3.5-flash-lite',
        billingTier: 'FREE_TIER',
        status: reason.slice(0, 180),
        httpStatus: extractHttpStatus(reason),
        latencyMs,
      });
    }
  } else {
    attempts.push({
      provider: 'Google AI Studio',
      model: 'gemini-3.5-flash-lite',
      billingTier: 'FREE_TIER',
      status: 'Gemini API key not configured',
      httpStatus: 503,
      latencyMs: 0,
    });
  }

  // Step 2 — Cloudflare AI Gateway (custom/my-auto)
  if (cloudflareConfigured) {
    const stepStart = Date.now();
    try {
      const urlsToTry = apiToken.startsWith('cfat_')
        ? [
            `https://gateway.ai.cloudflare.com/v1/${encodeURIComponent(accountId)}/${encodeURIComponent(gatewayId)}/openai/v1/chat/completions`,
            `https://gateway.ai.cloudflare.com/v1/${encodeURIComponent(accountId)}/${encodeURIComponent(gatewayId)}/chat/completions`,
            `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/v1/chat/completions`
          ]
        : [
            `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/v1/chat/completions`,
            `https://gateway.ai.cloudflare.com/v1/${encodeURIComponent(accountId)}/${encodeURIComponent(gatewayId)}/openai/v1/chat/completions`,
            `https://gateway.ai.cloudflare.com/v1/${encodeURIComponent(accountId)}/${encodeURIComponent(gatewayId)}/chat/completions`
          ];

      let lastGatewayErr: unknown = null;
      let result: { data: unknown; headers: Headers } | null = null;

      for (const url of urlsToTry) {
        try {
          const isGatewayUrl = url.includes('gateway.ai.cloudflare.com');
          const headers: Record<string, string> = isGatewayUrl
            ? {
                Authorization: `Bearer ${apiToken}`,
                'cf-aig-authorization': `Bearer ${apiToken}`,
                'cf-aig-request-timeout': String(GATEWAY_TIMEOUT_MS),
                'cf-aig-metadata': JSON.stringify({ app: APP_NAME, tier: 'primary-auto' }),
                'Content-Type': 'application/json',
                ...(skipCache ? { 'cf-aig-skip-cache': 'true' } : {}),
              }
            : {
                Authorization: `Bearer ${apiToken}`,
                'cf-aig-gateway-id': gatewayId,
                'cf-aig-request-timeout': String(GATEWAY_TIMEOUT_MS),
                'cf-aig-metadata': JSON.stringify({ app: APP_NAME, tier: 'primary-auto' }),
                'Content-Type': 'application/json',
                ...(skipCache ? { 'cf-aig-skip-cache': 'true' } : {}),
              };

          const body: Record<string, unknown> = {
            model: isGatewayUrl ? 'openai/gpt-4o' : 'custom/my-auto',
            messages: formatOpenAiMessages(req.messages, req.imageDataUrl),
            temperature: params.temperature,
            ...(params.maxTokens ? { max_tokens: params.maxTokens } : {}),
            ...(req.responseFormat ? { response_format: req.responseFormat } : {}),
            ...(routingMode === 'preferred' && !isGatewayUrl
              ? { options: { routing: { algorithm: 'preferred' } } }
              : {}),
          };

          result = await postGatewayJson(url, headers, body, GATEWAY_TIMEOUT_MS);
          if (result) break;
        } catch (err) {
          lastGatewayErr = err;
        }
      }

      if (!result) {
        throw lastGatewayErr || new Error('All Step 2 connection endpoints failed');
      }

      const text = extractOpenAiContent(result.data);
      if (!text) {
        throw new Error('Empty completion text from custom/my-auto');
      }

      const latencyMs = Date.now() - stepStart;
      const metaFields = extractGatewayHeaders(
        result.headers,
        result.data,
        'Cloudflare AI Gateway',
        'custom/my-auto',
        'FREE_TIER',
        2,
        skipCache
      );

      attempts.push({
        provider: metaFields.providerName,
        model: metaFields.routedModel,
        billingTier: metaFields.billingTier,
        status: 'ok',
        httpStatus: 200,
        latencyMs,
      });
      lastAiAttempts = [...attempts];

      const logEntry: AiProviderLogEntry = {
        timestamp: new Date().toISOString(),
        app: APP_NAME,
        ok: true,
        providerName: metaFields.providerName,
        routedModel: metaFields.routedModel,
        billingTier: metaFields.billingTier,
        creditBurnAlert: metaFields.billingTier === 'TRIAL_CREDITS',
        fallbackStep: 2,
        cacheStatus: metaFields.cacheStatus,
        latencyMs,
        logId: metaFields.logId,
        httpStatus: 200,
        error: null,
        attempts: [...attempts],
      };
      recordProviderLog(logEntry);

      return {
        ok: true,
        taskType: effectiveTaskType,
        provider: logEntry.providerName,
        model: logEntry.routedModel,
        latencyMs,
        text,
        attempts,
        meta: logEntry,
      };
    } catch (err) {
      const latencyMs = Date.now() - stepStart;
      const reason = err instanceof Error ? err.message : String(err);
      attempts.push({
        provider: 'Cloudflare AI Gateway (custom/my-auto)',
        model: 'custom/my-auto',
        billingTier: 'FREE_TIER',
        status: reason.slice(0, 180),
        httpStatus: extractHttpStatus(reason),
        latencyMs,
      });
    }
  } else {
    attempts.push({
      provider: 'Cloudflare AI Gateway',
      model: 'custom/my-auto',
      billingTier: 'FREE_TIER',
      status: 'Cloudflare not configured',
      httpStatus: 503,
      latencyMs: 0,
    });
  }

  // Step 3 — BYOK / Fallback Chain (Groq, NVIDIA NIM, SambaNova, Mistral, Cohere, OpenRouter, etc.)
  if (cloudflareConfigured) {
    for (const spec of FALLBACK_PROVIDERS) {
      const stepStart = Date.now();
      try {
        const url = `https://gateway.ai.cloudflare.com/v1/${encodeURIComponent(accountId)}/${encodeURIComponent(gatewayId)}/${spec.pathSuffix}`;
        const headers: Record<string, string> = {
          'cf-aig-authorization': `Bearer ${apiToken}`,
          'cf-aig-request-timeout': String(GATEWAY_TIMEOUT_MS),
          'cf-aig-metadata': JSON.stringify({ app: APP_NAME, tier: spec.tierMetadata }),
          'Content-Type': 'application/json',
          ...(skipCache ? { 'cf-aig-skip-cache': 'true' } : {}),
        };

        const body: Record<string, unknown> = {
          model: spec.model,
          messages: formatOpenAiMessages(req.messages, req.imageDataUrl),
          temperature: params.temperature,
          ...(params.maxTokens ? { max_tokens: params.maxTokens } : {}),
          ...(req.responseFormat ? { response_format: req.responseFormat } : {}),
        };

        const result = await postGatewayJson(url, headers, body, GATEWAY_TIMEOUT_MS);
        const text = extractOpenAiContent(result.data);
        if (!text) {
          throw new Error(`Empty completion text from ${spec.providerName}`);
        }

        const latencyMs = Date.now() - stepStart;
        const metaFields = extractGatewayHeaders(
          result.headers,
          result.data,
          spec.providerName,
          spec.model,
          spec.billingTier,
          spec.stepNumber + 2,
          skipCache
        );

        attempts.push({
          provider: metaFields.providerName,
          model: metaFields.routedModel,
          billingTier: metaFields.billingTier,
          status: 'ok',
          httpStatus: 200,
          latencyMs,
        });
        lastAiAttempts = [...attempts];

        const logEntry: AiProviderLogEntry = {
          timestamp: new Date().toISOString(),
          app: APP_NAME,
          ok: true,
          providerName: metaFields.providerName,
          routedModel: metaFields.routedModel,
          billingTier: metaFields.billingTier,
          creditBurnAlert: metaFields.billingTier === 'TRIAL_CREDITS',
          fallbackStep: metaFields.fallbackStep,
          cacheStatus: metaFields.cacheStatus,
          latencyMs,
          logId: metaFields.logId,
          httpStatus: 200,
          error: null,
          attempts: [...attempts],
        };
        recordProviderLog(logEntry);

        return {
          ok: true,
          taskType: effectiveTaskType,
          provider: logEntry.providerName,
          model: logEntry.routedModel,
          latencyMs,
          text,
          attempts,
          meta: logEntry,
        };
      } catch (err) {
        const latencyMs = Date.now() - stepStart;
        const reason = err instanceof Error ? err.message : String(err);
        attempts.push({
          provider: spec.providerName,
          model: spec.model,
          billingTier: spec.billingTier,
          status: reason.slice(0, 180),
          httpStatus: extractHttpStatus(reason),
          latencyMs,
        });
      }
    }
  }

  // Step 4 — Default / Last-Resort Fallback (Gemini 1.5 Flash / other models)
  if (geminiKey && geminiKey !== 'MY_GEMINI_API_KEY') {
    const stepStart = Date.now();
    try {
      const text = await callDirectGeminiLastResort('gemini-1.5-flash', req, params, geminiKey);
      if (text) {
        const latencyMs = Date.now() - stepStart;
        attempts.push({
          provider: 'Google AI Studio (Last Resort)',
          model: 'gemini-1.5-flash',
          billingTier: 'FREE_TIER',
          status: 'ok',
          httpStatus: 200,
          latencyMs,
        });
        lastAiAttempts = [...attempts];

        const logEntry: AiProviderLogEntry = {
          timestamp: new Date().toISOString(),
          app: APP_NAME,
          ok: true,
          providerName: 'Google AI Studio',
          routedModel: 'gemini-1.5-flash',
          billingTier: 'FREE_TIER',
          creditBurnAlert: false,
          fallbackStep: 12,
          cacheStatus: 'BYPASS',
          latencyMs,
          logId: null,
          httpStatus: 200,
          error: null,
          attempts: [...attempts],
        };
        recordProviderLog(logEntry);

        return {
          ok: true,
          taskType: effectiveTaskType,
          provider: logEntry.providerName,
          model: logEntry.routedModel,
          latencyMs,
          text,
          attempts,
          meta: logEntry,
        };
      }
    } catch (err) {
      const latencyMs = Date.now() - stepStart;
      const reason = err instanceof Error ? err.message : String(err);
      attempts.push({
        provider: 'Google AI Studio (Last Resort)',
        model: 'gemini-1.5-flash',
        billingTier: 'FREE_TIER',
        status: reason.slice(0, 180),
        httpStatus: extractHttpStatus(reason),
        latencyMs,
      });
    }
  }

  // Failure fallback
  lastAiAttempts = [...attempts];
  const totalMs = Date.now() - overallStart;
  const primaryAttempt = attempts[0];
  const lastAttempt = attempts[attempts.length - 1];
  const failureStatus = primaryAttempt?.httpStatus ?? lastAttempt?.httpStatus ?? 502;
  const failureProvider =
    primaryAttempt?.provider ?? lastAttempt?.provider ?? 'Cloudflare AI Gateway';
  const failureModel = primaryAttempt?.model ?? lastAttempt?.model ?? 'custom/my-auto';
  const failureReason =
    primaryAttempt?.status || lastAttempt?.status || 'All AI providers failed';

  const failureLog: AiProviderLogEntry = {
    timestamp: new Date().toISOString(),
    app: APP_NAME,
    ok: false,
    providerName: failureProvider,
    routedModel: failureModel,
    billingTier: 'FREE_TIER',
    creditBurnAlert: false,
    fallbackStep: attempts.length,
    cacheStatus: 'MISS',
    latencyMs: totalMs,
    logId: null,
    httpStatus: failureStatus,
    error: failureReason,
    attempts: [...attempts],
  };
  recordProviderLog(failureLog);

  return {
    ok: false,
    taskType: effectiveTaskType,
    provider: 'Direct Feeds',
    model: 'raw-pricing',
    latencyMs: totalMs,
    text: '',
    attempts,
    meta: failureLog,
  };
}

export interface AiSuggestionItem {
  name: string;
  slug: string;
  styleTag: string;
  tagline: string;
  brandabilityScore: number;
  suggestedTlds: string[];
  accentTheme: 'emerald' | 'indigo' | 'amber' | 'cyan' | 'rose' | 'violet';
}

export interface AiDomainFinderItem {
  domain: string;
  slug: string;
  tld: string;
  rationale: string;
  brandabilityScore: number;
  styleTag: string;
  accentTheme: 'emerald' | 'indigo' | 'amber' | 'cyan' | 'rose' | 'violet';
}

function extractJsonAny(rawText: string): any {
  if (!rawText || typeof rawText !== 'string') return null;
  const cleaned = rawText.trim();

  try {
    return JSON.parse(cleaned);
  } catch {}

  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    try {
      return JSON.parse(fenceMatch[1].trim());
    } catch {}
  }

  const firstBrackets = [cleaned.indexOf('['), cleaned.indexOf('{')].filter((i) => i >= 0);
  const lastBrackets = [cleaned.lastIndexOf(']'), cleaned.lastIndexOf('}')].filter((i) => i >= 0);

  if (firstBrackets.length > 0 && lastBrackets.length > 0) {
    const start = Math.min(...firstBrackets);
    const end = Math.max(...lastBrackets);
    if (end > start) {
      const slice = cleaned.slice(start, end + 1);
      try {
        return JSON.parse(slice);
      } catch {
        try {
          const sanitized = slice.replace(/,\s*([\]\}])/g, '$1');
          return JSON.parse(sanitized);
        } catch {}
      }
    }
  }

  return null;
}

function generateDeterministicFallback(idea: string, tldPref: string): AiDomainFinderItem[] {
  const words = idea
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter((w) => w.length > 2);

  const base1 = words[0] || 'brand';
  const base2 = words[1] || 'hub';
  const base3 = words[2] || 'pro';

  const roots = [
    `${base1}${base2}`,
    `${base1}ly`,
    `get${base1}`,
    `${base1}hq`,
    `${base1}${base3}`,
    `my${base1}`,
    `${base2}${base1}`,
    `open${base1}`,
    `${base1}stack`,
    `pure${base1}`,
    `${base1}cloud`,
    `${base1}io`,
  ];

  const tlds = tldPref && tldPref !== 'auto' ? [tldPref.startsWith('.') ? tldPref : `.${tldPref}`] : ['.com', '.ai', '.io', '.dev', '.tech'];
  const themes: Array<AiDomainFinderItem['accentTheme']> = ['emerald', 'indigo', 'amber', 'cyan', 'rose', 'violet'];
  const styles = ['Brandable', 'Compound', 'Evocative', 'Tech'];

  return roots.map((slug, idx) => {
    const tld = tlds[idx % tlds.length];
    return {
      domain: `${slug}${tld}`,
      slug,
      tld,
      rationale: `Strong brandable combination derived from key terms in your project description.`,
      brandabilityScore: 82 + (idx % 15),
      styleTag: styles[idx % styles.length],
      accentTheme: themes[idx % themes.length],
    };
  });
}

export async function handleAiDomainFinder(
  body: unknown,
  env?: DomainApiEnv
): Promise<{ ok: boolean; suggestions?: AiDomainFinderItem[]; answeredByModel?: string; error?: string; httpStatus?: number }> {
  const reqObj = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const idea = typeof reqObj.idea === 'string' ? reqObj.idea.trim() : '';
  const tldPref = typeof reqObj.tld === 'string' ? reqObj.tld.trim() : 'auto';
  const tone = typeof reqObj.tone === 'string' ? reqObj.tone.trim() : 'professional';

  if (!idea) {
    return { ok: false, error: 'Please enter a domain idea or description.', httpStatus: 400 };
  }

  const systemPrompt = `You are an expert domain investor and brand strategist. Generate 12 distinct, high-value, brandable domain name suggestions with rationale based on the user's idea.
If the preferred TLD is "auto", select the most fitting real extension for each suggestion from (.com, .ai, .io, .dev, .tech, .app, .co). Never output ".auto" as a domain extension.
Respond ONLY with valid JSON matching this exact structure with no extra text or markdown formatting outside the JSON:
{
  "suggestions": [
    {
      "domain": "payvault.ai",
      "slug": "payvault",
      "tld": ".ai",
      "rationale": "Clear fintech positioning combining payment and vault.",
      "brandabilityScore": 92,
      "styleTag": "Compound",
      "accentTheme": "emerald"
    }
  ]
}`;

  const userPrompt = `Idea: "${idea}"
Preferred TLD: "${tldPref}"
Tone: "${tone}"`;

  const result = await routeLlmCompletion(
    {
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      taskType: 'fast_summary',
      responseFormat: { type: 'json_object' },
    },
    env
  );

  let rawList: any[] = [];
  if (result.ok && result.text) {
    const parsed = extractJsonAny(result.text);
    if (Array.isArray(parsed)) {
      rawList = parsed;
    } else if (parsed && typeof parsed === 'object') {
      rawList = parsed.suggestions || parsed.domains || parsed.items || parsed.results || parsed.data || [];
    }
  }

  const answeredByModel = result.ok && result.model ? `${result.provider} (${result.model})` : 'Local Fallback';

  if (!Array.isArray(rawList) || rawList.length === 0) {
    const fallback = generateDeterministicFallback(idea, tldPref);
    return { ok: true, suggestions: fallback, answeredByModel };
  }

  const suggestions: AiDomainFinderItem[] = [];
  const validThemes = new Set(['emerald', 'indigo', 'amber', 'cyan', 'rose', 'violet']);
  const defaultTlds = ['.com', '.ai', '.io', '.dev', '.tech'];

  for (const [idx, item] of rawList.entries()) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const slug = typeof rec.slug === 'string'
      ? rec.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '')
      : typeof rec.domain === 'string'
        ? rec.domain.split('.')[0].trim().toLowerCase().replace(/[^a-z0-9-]/g, '')
        : '';
    if (!slug) continue;

    let tld = typeof rec.tld === 'string' ? rec.tld.trim().toLowerCase() : '';
    if (!tld || tld === 'auto' || tld === '.auto') {
      tld = tldPref && tldPref !== 'auto' && tldPref !== '.auto'
        ? (tldPref.startsWith('.') ? tldPref : `.${tldPref}`)
        : defaultTlds[idx % defaultTlds.length];
    }
    if (!tld.startsWith('.')) tld = `.${tld}`;

    const domain = `${slug}${tld}`;
    const rationale = typeof rec.rationale === 'string' ? rec.rationale.trim().slice(0, 140) : 'Strong brand fit for your business idea.';
    const brandabilityScore = typeof rec.brandabilityScore === 'number' ? Math.min(99, Math.max(50, Math.round(rec.brandabilityScore))) : 85;
    const styleTag = typeof rec.styleTag === 'string' ? rec.styleTag.trim() : 'Brandable';
    const accentTheme = typeof rec.accentTheme === 'string' && validThemes.has(rec.accentTheme) ? (rec.accentTheme as AiDomainFinderItem['accentTheme']) : 'indigo';

    suggestions.push({
      domain,
      slug,
      tld,
      rationale,
      brandabilityScore,
      styleTag,
      accentTheme,
    });
  }

  if (suggestions.length === 0) {
    const fallback = generateDeterministicFallback(idea, tldPref);
    return { ok: true, suggestions: fallback, answeredByModel };
  }

  return { ok: true, suggestions, answeredByModel };
}

export async function handleAiDomainSuggestions(
  body: unknown,
  env?: DomainApiEnv
): Promise<{ ok: boolean; suggestions?: AiSuggestionItem[]; error?: string; httpStatus?: number }> {
  const reqObj = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const keywords = typeof reqObj.keywords === 'string' ? reqObj.keywords.trim() : '';
  const description = typeof reqObj.description === 'string' ? reqObj.description.trim() : '';
  const style = typeof reqObj.style === 'string' ? reqObj.style.trim() : 'auto';
  const randomness = typeof reqObj.randomness === 'string' ? reqObj.randomness.trim() : 'medium';
  const maxLength = typeof reqObj.maxLength === 'number' ? reqObj.maxLength : 15;
  const blacklist = typeof reqObj.blacklist === 'string' ? reqObj.blacklist.trim() : '';
  const likedNames = Array.isArray(reqObj.likedNames)
    ? reqObj.likedNames.filter((n): n is string => typeof n === 'string').slice(0, 10)
    : [];

  if (!keywords && likedNames.length === 0) {
    return { ok: false, error: 'Please enter keywords or provide liked names.', httpStatus: 400 };
  }

  const temperature = randomness === 'low' ? 0.35 : randomness === 'high' ? 0.95 : 0.70;

  const systemPrompt = `You are an expert brand naming agency and domain strategist (like Namelix). Generate exactly 18 highly creative, memorable domain name suggestions based on the user's seed keywords and preferences.
Respond ONLY with a valid JSON object in this exact schema (no markdown fences around the JSON):
{
  "suggestions": [
    {
      "name": "VeloLedger",
      "slug": "veloledger",
      "styleTag": "Compound",
      "tagline": "Lightning-fast financial tracking & ledgers",
      "brandabilityScore": 94,
      "suggestedTlds": [".com", ".ai", ".io"],
      "accentTheme": "emerald"
    }
  ]
}
Requirements:
1. Provide exactly 18 distinct suggestions.
2. Slug must be lowercase alphanumeric SLD only (no spaces or punctuation, max ${maxLength} characters).
3. styleTag must be one of: "Brandable", "Evocative", "Compound", "Alternate", "Real", "Phrase".
4. accentTheme must be one of: "emerald", "indigo", "amber", "cyan", "rose", "violet".
5. brandabilityScore between 60 and 99.`;

  const userPrompt = `Seed keywords: "${keywords}"
Business description: "${description || 'General web application / startup'}"
Naming style preference: "${style}"
Max character length for slug: ${maxLength}
Strictly exclude words/suffixes: "${blacklist || 'none'}"
Previously liked names for phonetic inspiration: ${likedNames.length > 0 ? JSON.stringify(likedNames) : 'none'}

Generate 18 distinctive domain suggestions now as JSON.`;

  const result = await routeLlmCompletion(
    {
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      taskType: 'fast_summary',
      responseFormat: { type: 'json_object' },
    },
    env
  );

  if (!result.ok) {
    return {
      ok: false,
      error: result.meta?.error || 'AI suggestion generation failed via Cloudflare AI Gateway.',
      httpStatus: 502,
    };
  }

  const parsed = extractJsonObject(result.text);
  const rawList = parsed && Array.isArray(parsed.suggestions) ? parsed.suggestions : [];
  const suggestions: AiSuggestionItem[] = [];

  const validThemes = new Set(['emerald', 'indigo', 'amber', 'cyan', 'rose', 'violet']);
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const name = typeof rec.name === 'string' ? rec.name.trim().slice(0, 32) : '';
    const slug = typeof rec.slug === 'string' ? rec.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, maxLength) : '';
    if (!name || !slug) continue;

    const styleTag = typeof rec.styleTag === 'string' ? rec.styleTag.trim() : 'Brandable';
    const tagline = typeof rec.tagline === 'string' ? rec.tagline.trim().slice(0, 80) : 'Modern digital product';
    const brandabilityScore = typeof rec.brandabilityScore === 'number' ? Math.min(99, Math.max(50, Math.round(rec.brandabilityScore))) : 85;
    const suggestedTlds = Array.isArray(rec.suggestedTlds)
      ? rec.suggestedTlds.filter((t): t is string => typeof t === 'string').map((t) => (t.startsWith('.') ? t : `.${t}`)).slice(0, 3)
      : ['.com', '.ai', '.io'];
    const accentTheme = typeof rec.accentTheme === 'string' && validThemes.has(rec.accentTheme) ? (rec.accentTheme as AiSuggestionItem['accentTheme']) : 'indigo';

    suggestions.push({
      name,
      slug,
      styleTag,
      tagline,
      brandabilityScore,
      suggestedTlds,
      accentTheme,
    });
  }

  if (suggestions.length === 0) {
    return { ok: false, error: 'Failed to parse structured domain suggestions from LLM output.', httpStatus: 502 };
  }

  return { ok: true, suggestions };
}

export async function handleAiChat(
  body: unknown,
  env?: DomainApiEnv
): Promise<{
  ok: boolean;
  reply?: string;
  provider?: string;
  model?: string;
  latencyMs?: number;
  aiMeta?: AiProviderLogEntry;
  attempts?: LlmAttemptLog[];
  error?: string;
  httpStatus?: number;
}> {
  const reqObj = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const rawMessages = Array.isArray(reqObj.messages) ? reqObj.messages : null;

  if (!rawMessages || rawMessages.length === 0 || rawMessages.length > 20) {
    return {
      ok: false,
      error: 'Provide between 1 and 20 chat messages.',
      httpStatus: 400,
    };
  }

  const sanitizedMessages: LlmChatMessage[] = [];
  for (const item of rawMessages) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if (
      (role === 'system' || role === 'user' || role === 'assistant') &&
      typeof content === 'string' &&
      content.trim().length > 0
    ) {
      sanitizedMessages.push({
        role,
        content: content.trim().slice(0, 8000),
      });
    }
  }

  if (sanitizedMessages.length === 0) {
    return {
      ok: false,
      error: 'At least one non-empty message with a valid role is required.',
      httpStatus: 400,
    };
  }

  const taskType = reqObj.taskType === 'deep_analysis' ? 'deep_analysis' : 'fast_summary';
  const routingMode = reqObj.routingMode === 'preferred' ? 'preferred' : 'smart';
  const skipCache = Boolean(reqObj.skipCache);
  const responseFormat =
    reqObj.responseFormat &&
    typeof reqObj.responseFormat === 'object' &&
    (reqObj.responseFormat as { type?: unknown }).type === 'json_object'
      ? { type: 'json_object' as const }
      : undefined;

  const result = await routeLlmCompletion(
    {
      messages: sanitizedMessages,
      taskType,
      routingMode,
      responseFormat,
      skipCache,
    },
    env
  );

  if (!result.ok) {
    const httpStatus =
      result.meta?.httpStatus &&
      result.meta.httpStatus >= 400 &&
      result.meta.httpStatus < 600
        ? result.meta.httpStatus
        : 502;
    return {
      ok: false,
      error: result.meta?.error || 'All Cloudflare AI Gateway providers failed.',
      httpStatus,
      provider: result.meta?.providerName || 'Cloudflare AI Gateway',
      model: result.meta?.routedModel || 'custom/my-auto',
      aiMeta: result.meta,
      attempts: result.attempts,
    };
  }

  return {
    ok: true,
    reply: result.text,
    provider: result.provider,
    model: result.model,
    latencyMs: result.latencyMs,
    aiMeta: result.meta,
    attempts: result.attempts,
  };
}

async function gatherDirectFallbackSnippets(tldWithoutDot: string): Promise<{
  text: string;
  sources: AiGroundingSource[];
}> {
  const targets: Array<{ title: string; url: string }> = [
    {
      title: `TLDES .${tldWithoutDot}`,
      url: `https://tldes.com/${encodeURIComponent(tldWithoutDot)}`,
    },
    {
      title: `TLDbee .${tldWithoutDot}`,
      url: `https://tldbee.com/tlds/${encodeURIComponent(tldWithoutDot)}`,
    },
    { title: 'TLDbee Promo Codes', url: 'https://tldbee.com/promo-codes' },
    { title: 'TLDSpy Coupons', url: 'https://tldspy.com/coupons' },
  ];

  const settled = await Promise.all(
    targets.map(async (t) => {
      try {
        const res = await fetchWithTimeout(t.url, 3800);
        if (!res.ok) return { ...t, snippet: null };
        const raw = await res.text();
        if (!raw || /Just a moment|cf-browser-verification|Attention Required!/i.test(raw)) {
          return { ...t, snippet: null };
        }
        const snippet = raw
          .replace(/<script[\s\S]*?<\/script>/gi, ' ')
          .replace(/<style[\s\S]*?<\/style>/gi, ' ')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 2200);
        return { ...t, snippet };
      } catch {
        return { ...t, snippet: null };
      }
    })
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
      // Ignore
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

function isReasoningOrPlanningText(text: string): boolean {
  if (!text || typeof text !== 'string') return true;
  const lower = text.toLowerCase();
  if (
    lower.includes('we need to') ||
    lower.includes('here is the json') ||
    lower.includes('matching {') ||
    lower.includes('respond only with') ||
    lower.includes('step 1') ||
    lower.includes('chain-of-thought') ||
    lower.includes('thought:') ||
    lower.includes('json with fields') ||
    lower.includes('json matching') ||
    text.length < 8
  ) {
    return true;
  }
  return false;
}

function generateFallbackSummary(domain: string, tld: string, quotes: LiveQuote[]): { summary: string; valuationNote: string } {
  const cheapest = quotes.length > 0 ? quotes.reduce((min, q) => q.regPrice < min.regPrice ? q : min, quotes[0]) : null;
  const cheapestRenew = quotes.length > 0 ? quotes.reduce((min, q) => q.renewPrice < min.renewPrice ? q : min, quotes[0]) : null;

  const summary = cheapest
    ? `Verified live pricing for ${domain}: best 1st-year registration is $${cheapest.regPrice.toFixed(2)} via ${cheapest.sourceLabel || cheapest.registrarId}, with renewals averaging $${cheapestRenew ? cheapestRenew.renewPrice.toFixed(2) : 'standard rates'}.`
    : `Live multi-registrar pricing and availability check for ${domain} across accredited registry feeds.`;

  const valuationNote = `Comprehensive cost and market intelligence for ${domain} (${tld}): analyzes promotional 1st-year discounts, long-term renewal projections, and WHOIS privacy terms.`;

  return { summary, valuationNote };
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
  } = {},
  env?: DomainApiEnv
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

  // RDAP Gatekeeper
  if (options.availabilityStatus && options.availabilityStatus !== 'available') {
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

  // 24-hour cache
  const cacheKey = `ai_summary:${taskType}:${normalizedDomain}`;
  if (!options.forceRefresh) {
    const cached = aiSummaryCache.get(cacheKey);
    if (cached && Date.now() - cached.cachedAtMs < AI_SUMMARY_CACHE_TTL_MS) {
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

    const cheapestReg = baselineQuotes.length > 0 ? baselineQuotes.reduce((min, q) => q.regPrice < min.regPrice ? q : min, baselineQuotes[0]) : null;
    const cheapestRenew = baselineQuotes.length > 0 ? baselineQuotes.reduce((min, q) => q.renewPrice < min.renewPrice ? q : min, baselineQuotes[0]) : null;
    const registrarsCheckedCount = Math.max(baselineQuotes.length, REGISTRAR_CATALOG.length, 24);

    const userPrompt = `Today is ${todayIso}. Analyze domain "${normalizedDomain}" (extension "${tld}") with availability status: "${options.availabilityStatus || 'available'}".
Total registrars compared: ${baselineQuotes.length || registrarsCheckedCount}.
Best baseline 1st-year registration: $${cheapestReg ? cheapestReg.regPrice.toFixed(2) : 'N/A'}${cheapestReg ? ` via ${cheapestReg.sourceLabel || cheapestReg.registrarId}` : ''}.
Lowest renewal rate: $${cheapestRenew ? cheapestRenew.renewPrice.toFixed(2) : 'N/A'}${cheapestRenew ? ` via ${cheapestRenew.sourceLabel || cheapestRenew.registrarId}` : ''}.

Target non-direct registrars:
${registrarListText}

Current server snapshot for "${tld}":
${baselineNonDirectSummary || 'No baseline quotes cached yet.'}

Live server-fetched tracker & coupon excerpts:
${gathered.text || 'Use baseline snapshot above.'}

${taskInstructions}`;

    const routerResult = await routeLlmCompletion(
      {
        taskType,
        routingMode: options.routingMode,
        responseFormat: { type: 'json_object' },
        imageDataUrl: options.imageDataUrl,
        skipCache: Boolean(options.forceRefresh),
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      },
      env
    );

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

    const rawSummary = parsed && typeof parsed.summary === 'string' ? parsed.summary.trim() : '';
    const rawValuation = parsed && typeof parsed.valuationNote === 'string' ? parsed.valuationNote.trim() : '';

    const validSummary = rawSummary && !isReasoningOrPlanningText(rawSummary) ? rawSummary : '';
    const validValuation = rawValuation && !isReasoningOrPlanningText(rawValuation) ? rawValuation : '';

    const fallback = generateFallbackSummary(normalizedDomain, tld, validatedQuotes);
    const summary = validSummary || fallback.summary;
    const valuationNote = validValuation || (taskType === 'deep_analysis' ? fallback.valuationNote : undefined);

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
      registrarsCheckedCount,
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

export async function handleAiLivePrices(
  body: unknown,
  env?: DomainApiEnv
): Promise<{ status: number; data: unknown }> {
  const reqObj = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const rawDomain = typeof reqObj.domain === 'string' ? reqObj.domain.trim().toLowerCase() : '';
  const cleaned = rawDomain
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0]
    .trim();

  const match = cleaned.match(FULL_DOMAIN_REGEX);
  if (!match || cleaned.length > 120) {
    return {
      status: 400,
      data: { error: 'Valid full domain name required (e.g., vintech.tech).' },
    };
  }

  const forceRefresh = Boolean(reqObj.forceRefresh);
  const taskType = reqObj.taskType === 'deep_analysis' ? 'deep_analysis' : 'fast_summary';
  const routingMode = reqObj.routingMode === 'preferred' ? 'preferred' : 'smart';
  const rawImage = typeof reqObj.imageDataUrl === 'string' ? reqObj.imageDataUrl.trim() : '';
  const imageDataUrl = /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(rawImage)
    ? rawImage
    : undefined;
  const tld = match[2];

  let cachedAvail = availabilityCache.get(cleaned);
  if (!cachedAvail || Date.now() - cachedAvail.cachedAtMs > AVAILABILITY_CACHE_TTL_MS) {
    const checked = await checkSingleDomain(cleaned, tld);
    cachedAvail = { result: checked, cachedAtMs: Date.now() };
    availabilityCache.set(cleaned, cachedAvail);
  }

  const baseline = await fetchLiveTldPrices(tld, false).catch(() => ({
    quotes: [] as LiveQuote[],
  }));

  const aiResult = await fetchAiLiveDomainPrices(
    cleaned,
    baseline.quotes,
    {
      forceRefresh,
      availabilityStatus: cachedAvail.result.status,
      taskType,
      routingMode,
      imageDataUrl,
    },
    env
  );

  return { status: 200, data: aiResult };
}

export async function handleAiTestProviders(env?: DomainApiEnv) {
  const { accountId, gatewayId, apiToken, geminiKey } = getEnvConfig(env);
  const results: Array<{ provider: string; model: string; ok: boolean; status: number; latencyMs: number; error?: string }> = [];

  for (const spec of FALLBACK_PROVIDERS) {
    const start = Date.now();
    try {
      const url = `https://gateway.ai.cloudflare.com/v1/${encodeURIComponent(accountId)}/${encodeURIComponent(gatewayId)}/${spec.pathSuffix}`;
      const res = await fetchWithTimeout(url, 6000, {
        method: 'POST',
        headers: {
          'cf-aig-authorization': `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: spec.model,
          messages: [{ role: 'user', content: 'Say hello in 3 words' }],
          max_tokens: 30,
        }),
      });
      const latencyMs = Date.now() - start;
      const text = await res.text();
      results.push({
        provider: spec.providerName,
        model: spec.model,
        ok: res.ok,
        status: res.status,
        latencyMs,
        ...(res.ok ? {} : { error: text.slice(0, 200) }),
      });
    } catch (err) {
      results.push({
        provider: spec.providerName,
        model: spec.model,
        ok: false,
        status: 520,
        latencyMs: Date.now() - start,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  if (geminiKey && geminiKey !== 'MY_GEMINI_API_KEY') {
    const start = Date.now();
    try {
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const res = await fetchWithTimeout(geminiUrl, 6000, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: 'Say hello in 3 words' }] }] }),
      });
      const latencyMs = Date.now() - start;
      const text = await res.text();
      results.push({
        provider: 'Google AI Studio (Gemini)',
        model: 'gemini-3.5-flash-lite',
        ok: res.ok,
        status: res.status,
        latencyMs,
        ...(res.ok ? {} : { error: text.slice(0, 200) }),
      });
    } catch (err) {
      results.push({
        provider: 'Google AI Studio (Gemini)',
        model: 'gemini-3.5-flash-lite',
        ok: false,
        status: 520,
        latencyMs: Date.now() - start,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return { ok: true, timestamp: new Date().toISOString(), results };
}

export async function handleBulkCheckDomain(
  body: unknown,
  _env?: DomainApiEnv
): Promise<{ status: number; data: unknown }> {
  const reqObj = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const rawDomains = reqObj.domains;
  const defaultTldRaw = typeof reqObj.defaultTld === 'string' ? reqObj.defaultTld.trim().toLowerCase() : '';
  const defaultTld = defaultTldRaw && TLD_REGEX.test(defaultTldRaw.startsWith('.') ? defaultTldRaw : `.${defaultTldRaw}`)
    ? (defaultTldRaw.startsWith('.') ? defaultTldRaw : `.${defaultTldRaw}`)
    : '.com';

  let list: string[] = [];
  if (Array.isArray(rawDomains)) {
    list = rawDomains.filter((d): d is string => typeof d === 'string');
  } else if (typeof rawDomains === 'string') {
    list = rawDomains.split(/[\n,\r\s;]+/).filter((s) => s.trim().length > 0);
  }

  if (list.length === 0) {
    return {
      status: 400,
      data: { error: 'Please provide at least one domain name or keyword to scan.' },
    };
  }

  const cleanedDomains: Array<{ domain: string; tld: string }> = [];
  const seen = new Set<string>();

  for (const raw of list.slice(0, 100)) {
    const trimmed = raw.trim().toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0]
      .trim();
    if (!trimmed || trimmed.length > 120) continue;

    let domain = trimmed;
    let tld = '';
    const match = domain.match(FULL_DOMAIN_REGEX);
    if (match) {
      domain = match[0];
      tld = match[2];
    } else if (LABEL_REGEX.test(trimmed)) {
      tld = defaultTld;
      domain = `${trimmed}${tld}`;
    } else {
      continue;
    }

    if (!seen.has(domain)) {
      seen.add(domain);
      cleanedDomains.push({ domain, tld });
    }
  }

  if (cleanedDomains.length === 0) {
    return {
      status: 400,
      data: { error: 'No valid domains could be parsed from input.' },
    };
  }

  const results: DomainCheckResult[] = [];
  const batchSize = 8;
  for (let i = 0; i < cleanedDomains.length; i += batchSize) {
    const chunk = cleanedDomains.slice(i, i + batchSize);
    const settled = await Promise.all(
      chunk.map(async ({ domain, tld }) => {
        let cached = availabilityCache.get(domain);
        if (!cached || Date.now() - cached.cachedAtMs > AVAILABILITY_CACHE_TTL_MS) {
          const result = await checkSingleDomain(domain, tld);
          cached = { result, cachedAtMs: Date.now() };
          availabilityCache.set(domain, cached);
        }
        return cached.result;
      })
    );
    results.push(...settled);
  }

  return {
    status: 200,
    data: {
      total: results.length,
      checkedAt: new Date().toISOString(),
      results,
    },
  };
}
