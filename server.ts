import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import { fetchLiveTldPrices } from './server/livePricing.ts';
import { AiPricingError, fetchAiLiveDomainPrices } from './server/aiLivePricing.ts';
import {
  getAiHealthStatus,
  getAiProviderLogs,
  getLastAiAttempts,
  getLlmRoutingStatus,
  type LlmChatMessage,
  routeLlmCompletion,
} from './server/llmRouter.ts';

const __filename =
  typeof import.meta.url === 'string' && import.meta.url.startsWith('file:')
    ? fileURLToPath(import.meta.url)
    : 'server.ts';
const __dirname =
  typeof import.meta.url === 'string' && import.meta.url.startsWith('file:')
    ? path.dirname(__filename)
    : '.';

export const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '32kb' }));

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

const KNOWN_WHOIS_SERVERS: Record<string, string> = {
  io: 'whois.nic.io',
  co: 'whois.registry.co',
  me: 'whois.nic.me',
  sh: 'whois.nic.sh',
  gg: 'whois.gg',
  so: 'whois.nic.so',
  us: 'whois.nic.us',
  de: 'whois.denic.de',
  ca: 'whois.cira.ca',
  eu: 'whois.eu',
  in: 'whois.nixiregistry.in',
  com: 'whois.verisign-grs.com',
  net: 'whois.verisign-grs.com',
  org: 'whois.publicinterestregistry.org',
  blog: 'whois.nic.blog',
  bot: 'whois.nic.bot',
};

let rdapBootstrapCache: { map: Record<string, string>; fetchedAt: number } | null = null;
const whoisServerCache: Record<string, string> = { ...KNOWN_WHOIS_SERVERS };
const availabilityCache = new Map<string, { result: DomainCheckResult; cachedAtMs: number }>();
const AVAILABILITY_CACHE_TTL_MS = 5 * 60 * 1000;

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

async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/rdap+json, application/json',
      },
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
            const preferredUrl =
              urls.find((u) => u.startsWith('https://')) ?? urls[0];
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
        rdapBootstrapCache = { map: { ...FALLBACK_RDAP_SERVERS }, fetchedAt: now - 23 * 60 * 60 * 1000 };
      }
    }
  }

  return rdapBootstrapCache?.map[tldWithoutDot] ?? FALLBACK_RDAP_SERVERS[tldWithoutDot];
}

function queryWhoisSocket(host: string, query: string, timeoutMs = 3500): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!/^[a-z0-9.-]{3,120}$/i.test(host)) {
      reject(new Error('Invalid WHOIS host'));
      return;
    }

    const socket = net.createConnection({ port: 43, host });
    let data = '';
    let settled = false;

    const finish = (err?: Error) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      if (err) reject(err);
      else resolve(data);
    };

    socket.setTimeout(timeoutMs);
    socket.on('connect', () => {
      const payload = host === 'whois.denic.de' ? `-T dn,ace ${query}\r\n` : `${query}\r\n`;
      socket.write(payload);
    });
    socket.on('data', (chunk) => {
      data += chunk.toString('utf8');
      if (data.length > 64000) finish();
    });
    socket.on('end', () => finish());
    socket.on('timeout', () => finish(new Error('WHOIS timeout')));
    socket.on('error', (err) => finish(err));
  });
}

async function resolveWhoisHost(tldWithoutDot: string): Promise<string | undefined> {
  if (whoisServerCache[tldWithoutDot]) {
    return whoisServerCache[tldWithoutDot];
  }
  try {
    const ianaRaw = await queryWhoisSocket('whois.iana.org', tldWithoutDot, 3000);
    const match = ianaRaw.match(/^whois:\s*([a-z0-9.-]+)\s*$/mi);
    if (match?.[1]) {
      const discovered = match[1].trim().toLowerCase();
      whoisServerCache[tldWithoutDot] = discovered;
      return discovered;
    }
  } catch {
    // Ignore IANA lookup error
  }
  return undefined;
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

function parseWhoisResponse(raw: string): {
  status: 'available' | 'registered' | 'unknown';
  registrar?: string;
  registeredAt?: string;
  expiresAt?: string;
  note?: string;
} {
  const text = raw.trim();
  if (!text) return { status: 'unknown' };

  if (/TLD is not supported|Invalid query|Query rate exceeded|limit exceeded/i.test(text)) {
    return { status: 'unknown' };
  }

  // Explicit registry-lock / brand protection messages
  if (/protected by the Registry Lock|Registry Lock service/i.test(text)) {
    const regMatch = text.match(/Registrar:\s*(.+)/i);
    const expMatch = text.match(/(?:Registry Expiry Date|Expiration Date|Expires On):\s*([0-9T:\-Z]+)/i);
    const creMatch = text.match(/(?:Creation Date|Created On):\s*([0-9T:\-Z]+)/i);
    return {
      status: 'registered',
      registrar: regMatch?.[1]?.trim() || 'Registry Locked',
      registeredAt: creMatch?.[1]?.slice(0, 10),
      expiresAt: expMatch?.[1]?.slice(0, 10),
      note: 'Registry Lock active',
    };
  }

  // Clear not-found / available patterns across major registries
  if (
    /^(?:Domain not found|NOT FOUND|No Data Found|No match for|The queried object does not exist:\s*DOMAIN NOT FOUND|No Object Found)/im.test(
      text
    ) ||
    /Status:\s*(?:free|available)\b/im.test(text) ||
    /\b(?:DOMAIN NOT FOUND|is available for registration|No entries found)\b/i.test(text)
  ) {
    return { status: 'available' };
  }

  // Clear registered patterns
  if (
    /^(?:Domain Name|Domain|Registry Domain ID|Registrar):/im.test(text) ||
    /Status:\s*connect\b/im.test(text) ||
    /Domain Status:\s*(?:Active|ok|client|server)/im.test(text)
  ) {
    const regMatch = text.match(/^\s*Registrar:\s*(.+)$/im);
    const expMatch = text.match(
      /^\s*(?:Registry Expiry Date|Registrar Registration Expiration Date|Expiration Date|Expires On|paid-till):\s*([0-9T:\-Z.]+)/im
    );
    const creMatch = text.match(
      /^\s*(?:Creation Date|Created On|created|Registered on):\s*([0-9T:\-Z.]+)/im
    );
    return {
      status: 'registered',
      registrar: regMatch?.[1]?.trim(),
      registeredAt: creMatch?.[1]?.slice(0, 10),
      expiresAt: expMatch?.[1]?.slice(0, 10),
    };
  }

  if (/reserved|blocked/i.test(text)) {
    return {
      status: 'registered',
      note: 'Reserved by registry',
    };
  }

  return { status: 'unknown' };
}

async function checkSingleDomain(domain: string, tld: string): Promise<DomainCheckResult> {
  const start = Date.now();
  const tldWithoutDot = tld.replace(/^\./, '').toLowerCase();

  // 1. Authoritative Registry RDAP lookup (via IANA bootstrap, avoiding blocked proxies)
  const rdapBase = await getRdapBaseUrl(tldWithoutDot);
  if (rdapBase) {
    const baseNormalized = rdapBase.endsWith('/') ? rdapBase : `${rdapBase}/`;
    const rdapUrl = `${baseNormalized}domain/${encodeURIComponent(domain)}`;
    try {
      const rdapRes = await fetchWithTimeout(rdapUrl, 3400);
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
          // Plain 404 body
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
      // Fall through to authoritative WHOIS / DNS
    }
  }

  // 2. Authoritative Registry WHOIS lookup (crucial for .io, .co, .me, .sh, .gg, .us, .de)
  const whoisHost = await resolveWhoisHost(tldWithoutDot);
  if (whoisHost) {
    try {
      const rawWhois = await queryWhoisSocket(whoisHost, domain, 3400);
      const parsed = parseWhoisResponse(rawWhois);
      if (parsed.status !== 'unknown') {
        return {
          domain,
          tld,
          status: parsed.status,
          source: 'WHOIS',
          registrar: parsed.registrar,
          registeredAt: parsed.registeredAt,
          expiresAt: parsed.expiresAt,
          note: parsed.note,
          latencyMs: Date.now() - start,
        };
      }
    } catch {
      // Fall through to DNS check
    }
  }

  // 3. Fallback DNS check — only confirms "registered" if active DNS exists;
  // never falsely marks NXDOMAIN as "available" when RDAP/WHOIS could not verify.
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
    }
  } catch {
    // Ignore DNS network errors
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

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, llmRouting: getLlmRoutingStatus() });
});

app.get('/api/ai-health', (_req, res) => {
  res.json(getAiHealthStatus());
});

app.get('/api/ai-logs', (_req, res) => {
  res.json({ logs: getAiProviderLogs(), lastAttempts: getLastAiAttempts() });
});

app.post('/api/ai/chat', async (req, res) => {
  try {
    const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : null;
    if (!rawMessages || rawMessages.length === 0 || rawMessages.length > 20) {
      res.status(400).json({
        ok: false,
        error: 'Provide between 1 and 20 chat messages.',
        httpStatus: 400,
      });
      return;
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
      res.status(400).json({
        ok: false,
        error: 'At least one non-empty message with a valid role is required.',
        httpStatus: 400,
      });
      return;
    }

    const taskType =
      req.body?.taskType === 'deep_analysis' ? 'deep_analysis' : 'fast_summary';
    const routingMode =
      req.body?.routingMode === 'preferred' ? 'preferred' : 'smart';
    const skipCache = Boolean(req.body?.skipCache);
    const responseFormat =
      req.body?.responseFormat &&
      typeof req.body.responseFormat === 'object' &&
      (req.body.responseFormat as { type?: unknown }).type === 'json_object'
        ? { type: 'json_object' as const }
        : undefined;

    const routerResult = await routeLlmCompletion({
      messages: sanitizedMessages,
      taskType,
      routingMode,
      responseFormat,
      skipCache,
    });

    if (!routerResult.ok) {
      const httpStatus =
        routerResult.meta?.httpStatus &&
        routerResult.meta.httpStatus >= 400 &&
        routerResult.meta.httpStatus < 600
          ? routerResult.meta.httpStatus
          : 502;
      res.status(httpStatus).json({
        ok: false,
        error: routerResult.meta?.error || 'All Cloudflare AI Gateway providers failed.',
        httpStatus,
        provider: routerResult.meta?.providerName || 'Cloudflare AI Gateway',
        model: routerResult.meta?.routedModel || 'custom/my-auto',
        aiMeta: routerResult.meta,
        attempts: routerResult.attempts,
      });
      return;
    }

    res.json({
      ok: true,
      reply: routerResult.text,
      provider: routerResult.provider,
      model: routerResult.model,
      latencyMs: routerResult.latencyMs,
      aiMeta: routerResult.meta,
      attempts: routerResult.attempts,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to complete AI chat request.';
    res.status(500).json({
      ok: false,
      error: message,
      httpStatus: 500,
    });
  }
});

app.post('/api/check-domain', async (req, res) => {
  try {
    const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim().toLowerCase() : '';
    const requestedTlds = Array.isArray(req.body?.tlds) ? req.body.tlds : null;

    if (!rawQuery || rawQuery.length > 120) {
      res.status(400).json({ error: 'Enter a valid domain name or keyword (2-63 characters).' });
      return;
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
      res.status(400).json({
        error: 'Domain labels may only contain letters, numbers, and interior hyphens.',
      });
      return;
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
        const result = await checkSingleDomain(domain, tld);
        availabilityCache.set(domain, { result, cachedAtMs: Date.now() });
        return result;
      })
    );

    res.json({
      label,
      primaryDomain: `${label}${primaryTld}`,
      primaryTld,
      checkedAt: new Date().toISOString(),
      results,
    });
  } catch {
    res.status(500).json({ error: 'Unable to complete domain availability check.' });
  }
});

app.get('/api/whois', async (req, res) => {
  try {
    const rawDomain = typeof req.query?.domain === 'string' ? req.query.domain.trim().toLowerCase() : '';
    const match = rawDomain.match(FULL_DOMAIN_REGEX);
    if (!match) {
      res.status(400).json({ error: 'Valid full domain name required (e.g., example.com).' });
      return;
    }

    const domain = rawDomain;
    const tldWithoutDot = match[2].replace(/^\./, '');
    const whoIsUrl = `https://who.is/whois/${encodeURIComponent(domain)}`;

    let rawText = '';
    let source: 'RDAP' | 'WHOIS' = 'RDAP';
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
        const rdapRes = await fetchWithTimeout(`${baseNormalized}domain/${encodeURIComponent(domain)}`, 3500);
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
              .map((ns) => (ns && typeof ns === 'object' ? (ns as Record<string, unknown>).ldhName : undefined))
              .filter((n): n is string => typeof n === 'string');
          }
        } else if (rdapRes.status === 404) {
          const json404 = JSON.parse(text) as Record<string, unknown>;
          const block = detectRdapBlockOrReserve(json404);
          status = block ? 'registered (blocked/reserved)' : 'available';
          if (block) registrar = block;
        }
      } catch {
        // Fallback to WHOIS below
      }
    }

    if (!rawText || status === 'unknown') {
      const whoisHost = await resolveWhoisHost(tldWithoutDot);
      if (whoisHost) {
        try {
          const whoisRaw = await queryWhoisSocket(whoisHost, domain, 3500);
          if (whoisRaw.trim()) {
            source = 'WHOIS';
            rawText = whoisRaw.slice(0, 6000);
            const parsed = parseWhoisResponse(whoisRaw);
            status = parsed.status;
            registrar = parsed.registrar ?? registrar;
            registeredAt = parsed.registeredAt ?? registeredAt;
            expiresAt = parsed.expiresAt ?? expiresAt;
            const nsMatches = whoisRaw.match(/^\s*Name Server:\s*(.+)$/gim);
            if (nsMatches) {
              nameservers = nsMatches
                .map((line) => line.split(':')[1]?.trim().toLowerCase())
                .filter((v): v is string => Boolean(v));
            }
          }
        } catch {
          // Ignore socket error
        }
      }
    }

    res.json({
      domain,
      source,
      status,
      registrar,
      registeredAt,
      expiresAt,
      nameservers,
      rdapStatuses,
      whoIsUrl,
      rawText: rawText || 'No raw WHOIS/RDAP text returned by registry.',
    });
  } catch {
    res.status(500).json({ error: 'Unable to fetch WHOIS record.' });
  }
});

app.get('/api/live-prices', async (req, res) => {
  try {
    const rawTld = typeof req.query?.tld === 'string' ? req.query.tld.trim().toLowerCase() : '.com';
    const normalizedTld = rawTld.startsWith('.') ? rawTld : `.${rawTld}`;
    if (!TLD_REGEX.test(normalizedTld)) {
      res.status(400).json({ error: 'Valid TLD required (e.g., .com, .org, .xyz).' });
      return;
    }

    const forceRefresh = req.query?.refresh === 'true' || req.query?.refresh === '1';
    const liveData = await fetchLiveTldPrices(normalizedTld, forceRefresh);
    res.json(liveData);
  } catch {
    res.status(500).json({ error: 'Unable to fetch live registrar prices.' });
  }
});

app.post('/api/ai-live-prices', async (req, res) => {
  try {
    const rawDomain =
      typeof req.body?.domain === 'string' ? req.body.domain.trim().toLowerCase() : '';
    const cleaned = rawDomain
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0]
      .trim();

    const match = cleaned.match(FULL_DOMAIN_REGEX);
    if (!match || cleaned.length > 120) {
      res.status(400).json({
        error: 'Valid full domain name required (e.g., vintech.tech).',
      });
      return;
    }

    const forceRefresh = Boolean(req.body?.forceRefresh);
    const taskType =
      req.body?.taskType === 'deep_analysis' ? 'deep_analysis' : 'fast_summary';
    const routingMode =
      req.body?.routingMode === 'preferred' ? 'preferred' : 'smart';
    const rawImage =
      typeof req.body?.imageDataUrl === 'string' ? req.body.imageDataUrl.trim() : '';
    const imageDataUrl = /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(rawImage)
      ? rawImage
      : undefined;
    const tld = match[2];

    // Check cached or live RDAP/WHOIS availability so taken domains never consume LLM tokens
    let cachedAvail = availabilityCache.get(cleaned);
    if (!cachedAvail || Date.now() - cachedAvail.cachedAtMs > AVAILABILITY_CACHE_TTL_MS) {
      const checked = await checkSingleDomain(cleaned, tld);
      cachedAvail = { result: checked, cachedAtMs: Date.now() };
      availabilityCache.set(cleaned, cachedAvail);
    }

    const baseline = await fetchLiveTldPrices(tld, false).catch(() => ({
      quotes: [],
    }));

    const aiResult = await fetchAiLiveDomainPrices(cleaned, baseline.quotes, {
      forceRefresh,
      availabilityStatus: cachedAvail.result.status,
      taskType,
      routingMode,
      imageDataUrl,
    });
    res.json(aiResult);
  } catch (err) {
    if (err instanceof AiPricingError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({
      error: 'Unable to complete AI live registrar price verification.',
    });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vitePkg = 'vite';
    const { createServer: createViteServer } = await import(/* @vite-ignore */ vitePkg);
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DomainLedger server listening on http://localhost:${PORT}`);
  });
}

const isCloudflareWorker =
  typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';
const isDirectEntry =
  !isCloudflareWorker &&
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1]) &&
  /(?:^|[\\/])server\.[cm]?[jt]s$/i.test(process.argv[1]);

if (isDirectEntry) {
  startServer();
}

export default app;
