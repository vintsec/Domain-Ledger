export interface LiveQuote {
  registrarId: string;
  regPrice: number;
  renewPrice: number;
  transferPrice: number;
  promoCode?: string;
  promoNote?: string;
  whoisPrivacy: boolean;
  sourceType: 'direct' | 'aggregator' | 'ai';
  sourceLabel: string;
  sourceUrl: string;
  fetchedAt: string;
}

export interface LiveTldPricesResponse {
  tld: string;
  fetchedAt: string;
  cached: boolean;
  directSourcesSucceeded: string[];
  aggregatorSourcesSucceeded: string[];
  quotes: LiveQuote[];
}

interface ParsedPriceEntry {
  regPrice?: number;
  renewPrice?: number;
  transferPrice?: number;
  promoCode?: string;
  promoNote?: string;
  whoisPrivacy?: boolean;
  sourceLabel: string;
  sourceUrl: string;
}

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const CATALOG_TTL_MS = 20 * 60 * 1000; // 20 minutes for full-catalog registrar pages
const TLD_FEED_TTL_MS = 15 * 60 * 1000; // 15 minutes for per-TLD live feeds

const catalogCaches: Record<string, CacheEntry<Record<string, ParsedPriceEntry>>> = {};
const catalogInFlight: Record<string, Promise<Record<string, ParsedPriceEntry>>> = {};

const tldesCache: Record<string, CacheEntry<Record<string, ParsedPriceEntry>>> = {};
const tldesInFlight: Record<string, Promise<Record<string, ParsedPriceEntry>>> = {};

const tldBeeCache: Record<string, CacheEntry<Record<string, ParsedPriceEntry>>> = {};
const tldBeeInFlight: Record<string, Promise<Record<string, ParsedPriceEntry>>> = {};

const tldPricingCache: Record<string, CacheEntry<Record<string, ParsedPriceEntry>>> = {};
const tldPricingInFlight: Record<string, Promise<Record<string, ParsedPriceEntry>>> = {};

interface CouponOffer {
  registrarId: string;
  tld: string; // normalized without leading dot, or '*' for all TLDs
  code: string;
  action: 'register' | 'renew' | 'transfer';
  fixedPrice?: number;
  note: string;
  sourceLabel: string;
  sourceUrl: string;
}

let promoCatalogCache: CacheEntry<CouponOffer[]> | null = null;
let promoCatalogInFlight: Promise<CouponOffer[]> | null = null;

let tldSpyCache: CacheEntry<CouponOffer[]> | null = null;
let tldSpyInFlight: Promise<CouponOffer[]> | null = null;

const porkbunTldCache: Record<string, CacheEntry<ParsedPriceEntry | null>> = {};
const gandiTldCache: Record<string, CacheEntry<ParsedPriceEntry | null>> = {};
const d101TldCache: Record<string, CacheEntry<ParsedPriceEntry | null>> = {};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function isValidPrice(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n > 0 && n < 50000;
}

function parseDollarValue(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/,/g, '').match(/\$\s*([0-9]+(?:\.[0-9]{1,2})?)/);
  if (!cleaned?.[1]) return undefined;
  const val = round2(Number(cleaned[1]));
  return isValidPrice(val) ? val : undefined;
}

async function fetchPageText(url: string, timeoutMs = 9000): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/json,application/xhtml+xml,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function getCachedCatalog(
  key: string,
  loader: () => Promise<Record<string, ParsedPriceEntry>>
): Promise<Record<string, ParsedPriceEntry>> {
  const existing = catalogCaches[key];
  const now = Date.now();
  if (existing && now - existing.fetchedAt < CATALOG_TTL_MS) {
    return existing.data;
  }
  if (key in catalogInFlight) {
    return catalogInFlight[key];
  }
  const promise = loader()
    .then((data) => {
      if (Object.keys(data).length > 0) {
        catalogCaches[key] = { data, fetchedAt: Date.now() };
      }
      return data;
    })
    .catch(() => existing?.data ?? {})
    .finally(() => {
      delete catalogInFlight[key];
    });
  catalogInFlight[key] = promise;
  return promise;
}

// 1. Direct Parser: Porkbun Main Pricing Page (https://porkbun.com/products/domains)
async function fetchPorkbunCatalog(): Promise<Record<string, ParsedPriceEntry>> {
  const html = await fetchPageText('https://porkbun.com/products/domains', 9500);
  if (!html) return {};

  const result: Record<string, ParsedPriceEntry> = {};
  const itemRegex = /<div[^>]*data-extension="([a-z0-9-]+)"[^>]*>/gi;
  let match: RegExpExecArray | null;

  while ((match = itemRegex.exec(html)) !== null) {
    const tag = match[0];
    const ext = match[1].toLowerCase();
    const regCents = tag.match(/data-price-registration="(\d+)"/i)?.[1];
    const renCents = tag.match(/data-price-renewal="(\d+)"/i)?.[1];
    const trCents = tag.match(/data-price-transfer="(\d+)"/i)?.[1];

    if (!regCents || !renCents) continue;
    const regPrice = round2(Number(regCents) / 100);
    const renewPrice = round2(Number(renCents) / 100);
    const transferPrice = trCents ? round2(Number(trCents) / 100) : renewPrice;

    if (!isValidPrice(regPrice) || !isValidPrice(renewPrice)) continue;

    result[ext] = {
      regPrice,
      renewPrice,
      transferPrice: isValidPrice(transferPrice) ? transferPrice : renewPrice,
      promoNote: regPrice < renewPrice ? '1st Yr Sale (At-Cost Renewal)' : 'At-Cost Pricing',
      whoisPrivacy: true,
      sourceLabel: 'porkbun.com/products/domains',
      sourceUrl: `https://porkbun.com/tld/${encodeURIComponent(ext)}`,
    };
  }

  return result;
}

// Fallback per-TLD direct parser for Porkbun JSON-LD (https://porkbun.com/tld/{tld})
async function fetchPorkbunSingleTld(tldWithoutDot: string): Promise<ParsedPriceEntry | null> {
  const cached = porkbunTldCache[tldWithoutDot];
  if (cached && Date.now() - cached.fetchedAt < TLD_FEED_TTL_MS) {
    return cached.data;
  }

  const html = await fetchPageText(`https://porkbun.com/tld/${encodeURIComponent(tldWithoutDot)}`, 6000);
  if (!html) return null;

  const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
  if (!ldMatch?.[1]) {
    porkbunTldCache[tldWithoutDot] = { data: null, fetchedAt: Date.now() };
    return null;
  }

  try {
    const parsed = JSON.parse(ldMatch[1]) as {
      offers?: Array<{ name?: string; price?: string | number }>;
    };
    const offers = Array.isArray(parsed.offers) ? parsed.offers : [];
    const findOffer = (keyword: string) => {
      const hit = offers.find((o) => o.name?.toLowerCase().includes(keyword));
      return hit ? round2(Number(hit.price)) : undefined;
    };

    const regFirst = findOffer('first year') ?? findOffer('regular price');
    const renew = findOffer('renewal') ?? findOffer('regular price');
    const transfer = findOffer('transfer') ?? renew;

    if (isValidPrice(regFirst) && isValidPrice(renew)) {
      const entry: ParsedPriceEntry = {
        regPrice: regFirst,
        renewPrice: renew,
        transferPrice: isValidPrice(transfer) ? transfer : renew,
        promoNote: regFirst < renew ? '1st Yr Sale (At-Cost Renewal)' : 'At-Cost Pricing',
        whoisPrivacy: true,
        sourceLabel: `porkbun.com/tld/${tldWithoutDot}`,
        sourceUrl: `https://porkbun.com/tld/${encodeURIComponent(tldWithoutDot)}`,
      };
      porkbunTldCache[tldWithoutDot] = { data: entry, fetchedAt: Date.now() };
      return entry;
    }
  } catch {
    // Ignore malformed JSON-LD
  }

  porkbunTldCache[tldWithoutDot] = { data: null, fetchedAt: Date.now() };
  return null;
}

// 2. Direct Parser: Atom.com Main Pricing Endpoint (https://www.atom.com/static/actions/tld-pricing-json)
async function fetchAtomCatalog(): Promise<Record<string, ParsedPriceEntry>> {
  const raw = await fetchPageText('https://www.atom.com/static/actions/tld-pricing-json', 8500);
  if (!raw) return {};

  try {
    const parsed = JSON.parse(raw) as {
      pricing?: Record<
        string,
        {
          price?: number;
          regular_price?: number;
          renewal_price?: number;
          transfer_price?: number;
          actual_transfer_price?: number;
          icann_fee?: number;
        }
      >;
    };
    if (!parsed.pricing || typeof parsed.pricing !== 'object') return {};

    const result: Record<string, ParsedPriceEntry> = {};
    for (const [extRaw, item] of Object.entries(parsed.pricing)) {
      const ext = extRaw.toLowerCase().replace(/^\./, '');
      const regPrice = round2(Number(item.price));
      const renewPrice = round2(Number(item.renewal_price ?? item.price));
      const icannFee = Number(item.icann_fee ?? 0);
      const rawTransfer = Number(item.transfer_price ?? renewPrice);
      const transferPrice = round2(
        rawTransfer +
          (item.actual_transfer_price !== undefined && item.actual_transfer_price === item.transfer_price
            ? icannFee
            : 0)
      );

      if (!isValidPrice(regPrice) || !isValidPrice(renewPrice)) continue;

      result[ext] = {
        regPrice,
        renewPrice,
        transferPrice: isValidPrice(transferPrice) ? transferPrice : renewPrice,
        promoNote: regPrice < renewPrice ? 'Intro Reg Sale · Free Privacy' : 'Low Margin · Free Privacy',
        whoisPrivacy: true,
        sourceLabel: 'atom.com/domain-registration',
        sourceUrl: 'https://www.atom.com/domain-registration',
      };
    }
    return result;
  } catch {
    return {};
  }
}

// 3. Direct Parser: OVHcloud Main TLD Table (https://www.ovhcloud.com/en/domains/tld/)
async function fetchOvhCatalog(): Promise<Record<string, ParsedPriceEntry>> {
  const html = await fetchPageText('https://www.ovhcloud.com/en/domains/tld/', 9500);
  if (!html) return {};

  const result: Record<string, ParsedPriceEntry> = {};
  const rowRegex = /<tr[^>]*data-extension-name="([a-z0-9-]+)"[^>]*>/gi;
  let match: RegExpExecArray | null;

  while ((match = rowRegex.exec(html)) !== null) {
    const tag = match[0];
    const ext = match[1].toLowerCase();
    const priceRaw = tag.match(/data-price="([0-9.]+)"/i)?.[1];
    const renewRaw = tag.match(/data-renew-price="([0-9.]+)"/i)?.[1];
    const transferRaw = tag.match(/data-transfer-price="([0-9.]+)"/i)?.[1];

    if (!priceRaw || !renewRaw) continue;
    const regPrice = round2(Number(priceRaw));
    const renewPrice = round2(Number(renewRaw));
    const transferPrice = transferRaw ? round2(Number(transferRaw)) : renewPrice;

    if (!isValidPrice(regPrice) || !isValidPrice(renewPrice)) continue;

    result[ext] = {
      regPrice,
      renewPrice,
      transferPrice: isValidPrice(transferPrice) ? transferPrice : renewPrice,
      promoNote: regPrice < renewPrice ? 'OVH Intro Offer' : 'Standard Rate',
      whoisPrivacy: true,
      sourceLabel: 'ovhcloud.com/en/domains/tld',
      sourceUrl: `https://www.ovhcloud.com/en/domains/tld/${encodeURIComponent(ext)}/`,
    };
  }

  return result;
}

// 4. Direct Parser: Name.com Main Pricing Page (https://www.name.com/pricing)
async function fetchNameComCatalog(): Promise<Record<string, ParsedPriceEntry>> {
  const html = await fetchPageText('https://www.name.com/pricing', 7000);
  if (!html) return {};

  const result: Record<string, ParsedPriceEntry> = {};
  const cardRegex =
    /\.([a-z0-9-]+)<\/p>\s*<p[^>]*>[\s\S]{0,220}?\$([0-9]+(?:\.[0-9]{1,2})?)<\/span>(?:\s*<span[^>]*strikethrough[^>]*>\$([0-9]+(?:\.[0-9]{1,2})?)<\/span>)?/gi;
  let match: RegExpExecArray | null;

  while ((match = cardRegex.exec(html)) !== null) {
    const ext = match[1].toLowerCase();
    const regPrice = round2(Number(match[2]));
    const renewPrice = match[3] ? round2(Number(match[3])) : regPrice;

    if (!isValidPrice(regPrice) || !isValidPrice(renewPrice)) continue;

    result[ext] = {
      regPrice,
      renewPrice,
      transferPrice: renewPrice,
      promoNote: regPrice < renewPrice ? '1st-Yr Promo · Privacy extra' : 'Privacy extra ($4.99/yr)',
      whoisPrivacy: false,
      sourceLabel: 'name.com/pricing',
      sourceUrl: 'https://www.name.com/pricing',
    };
  }

  return result;
}

// 5. Direct Parser: Hostinger Domain Checker + Domain Name Search (__NUXT_DATA__)
async function fetchHostingerCatalog(): Promise<Record<string, ParsedPriceEntry>> {
  const [searchHtml, checkerHtml] = await Promise.all([
    fetchPageText('https://www.hostinger.com/domain-name-search', 8500),
    fetchPageText('https://www.hostinger.com/domain-checker', 8500),
  ]);
  if (!searchHtml && !checkerHtml) return {};

  const result: Record<string, ParsedPriceEntry> = {};

  const parseNuxtArray = (html: string | null): unknown[] | null => {
    if (!html) return null;
    const m = html.match(/<script[^>]*id="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
    if (!m?.[1]) return null;
    try {
      const parsed = JSON.parse(m[1]);
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  };

  const searchArr = parseNuxtArray(searchHtml);
  if (searchArr) {
    const deref = (val: unknown): unknown =>
      typeof val === 'number' && val >= 0 && val < searchArr.length ? searchArr[val] : val;
    const meta = searchArr.find(
      (item): item is { mainTlds?: number; additionalTlds?: number } =>
        item !== null && typeof item === 'object' && !Array.isArray(item) && 'mainTlds' in item
    );
    if (meta) {
      const listIds: unknown[] = [];
      const mainList = deref(meta.mainTlds);
      const addList = deref(meta.additionalTlds);
      if (Array.isArray(mainList)) listIds.push(...mainList);
      if (Array.isArray(addList)) listIds.push(...addList);

      for (const id of listIds) {
        const obj = deref(id) as Record<string, unknown> | null;
        if (!obj || typeof obj !== 'object') continue;
        const tldVal = deref(obj.tld);
        const priceObj = deref(obj.price) as Record<string, unknown> | null;
        if (typeof tldVal !== 'string' || !priceObj || typeof priceObj !== 'object') continue;

        const ext = tldVal.toLowerCase().replace(/^\./, '');
        const renewVal = round2(Number(deref(priceObj.renew)));
        const transferVal = round2(Number(deref(priceObj.transfer)));
        if (!isValidPrice(renewVal)) continue;

        result[ext] = {
          renewPrice: renewVal,
          transferPrice: isValidPrice(transferVal) ? transferVal : renewVal,
          whoisPrivacy: true,
          sourceLabel: 'hostinger.com/domain-name-search',
          sourceUrl: 'https://www.hostinger.com/domain-name-search',
        };
      }
    }
  }

  // Featured domain-checker cards include full 1st-yr promo/purchase prices directly from Hostinger
  const checkerArr = parseNuxtArray(checkerHtml);
  if (checkerArr) {
    const deref = (val: unknown): unknown =>
      typeof val === 'number' && val >= 0 && val < checkerArr.length ? checkerArr[val] : val;

    for (const item of checkerArr) {
      if (item === null || typeof item !== 'object' || Array.isArray(item) || !('productSlug' in item)) {
        continue;
      }
      const prod = item as Record<string, unknown>;
      const slug = deref(prod.productSlug);
      if (typeof slug !== 'string' || !slug.toLowerCase().startsWith('domain:.')) continue;

      const ext = slug.slice('domain:.'.length).toLowerCase();
      const priceObj = deref(prod.price) as Record<string, unknown> | null;
      if (!priceObj || typeof priceObj !== 'object') continue;

      const firstYr = round2(Number(deref(priceObj.firstYearPrice)));
      const purchase = round2(Number(deref(priceObj.purchase)));
      const renew = round2(Number(deref(priceObj.renew)));
      const oldPrice = round2(Number(deref(priceObj.old)));
      const transfer = round2(Number(deref(priceObj.transfer)));

      const regPrice = isValidPrice(firstYr) ? firstYr : isValidPrice(purchase) ? purchase : undefined;
      const existing = result[ext];
      const renewPrice = isValidPrice(renew)
        ? renew
        : isValidPrice(oldPrice)
          ? oldPrice
          : existing?.renewPrice;

      if (!isValidPrice(regPrice) || !isValidPrice(renewPrice)) continue;

      result[ext] = {
        regPrice,
        renewPrice,
        transferPrice: isValidPrice(transfer)
          ? transfer
          : existing?.transferPrice ?? renewPrice,
        promoNote:
          regPrice < 0.5
            ? '1st-yr Hostinger promo (w/ hosting plan)'
            : regPrice < renewPrice
              ? '1st-yr Hostinger promo · Free Privacy'
              : 'Free Privacy & SSL',
        whoisPrivacy: true,
        sourceLabel: 'hostinger.com/domain-checker',
        sourceUrl: 'https://www.hostinger.com/domain-checker',
      };
    }
  }

  return result;
}

// 6. Direct Parser: IONOS Live Domain Pricing (domain-name-prices 428-TLD schedule + domain-names welcome offers)
async function fetchIonosCatalog(): Promise<Record<string, ParsedPriceEntry>> {
  const [pricesHtml, namesHtml] = await Promise.all([
    fetchPageText('https://www.ionos.com/domains/domain-name-prices', 10000),
    fetchPageText('https://www.ionos.com/domains/domain-names', 8500),
  ]);
  if (!pricesHtml && !namesHtml) return {};

  const result: Record<string, ParsedPriceEntry> = {};

  if (pricesHtml) {
    const rowRegex = /<tr[\s\S]*?<\/tr>/gi;
    let rowMatch: RegExpExecArray | null;

    while ((rowMatch = rowRegex.exec(pricesHtml)) !== null) {
      const cells = [...rowMatch[0].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((m) =>
        m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
      );
      if (cells.length < 6 || !/^\.[a-z0-9-]+$/i.test(cells[0])) continue;

      const ext = cells[0].slice(1).toLowerCase();
      if (result[ext]) continue; // Desktop table appears first

      const specialPrice = parseDollarValue(cells[1]);
      const welcomePrice = parseDollarValue(cells[3]);
      const renewPrice = parseDollarValue(cells[4]);
      const transferPrice = parseDollarValue(cells[5]);

      if (!isValidPrice(renewPrice)) continue;

      const candidates = [welcomePrice, specialPrice].filter((v): v is number => isValidPrice(v));
      const regPrice = candidates.length > 0 ? Math.min(...candidates) : renewPrice;

      let promoNote: string;
      if (isValidPrice(welcomePrice) && welcomePrice <= regPrice && welcomePrice < renewPrice) {
        promoNote =
          isValidPrice(specialPrice) && specialPrice > welcomePrice
            ? `1st-yr welcome offer · $${specialPrice.toFixed(2)} standard promo`
            : '1st-yr welcome offer (new customers)';
      } else if (regPrice < renewPrice) {
        promoNote = '1st-yr intro promo · Free SSL';
      } else {
        promoNote = 'Standard IONOS rate · Free SSL';
      }

      result[ext] = {
        regPrice,
        renewPrice,
        transferPrice: isValidPrice(transferPrice) ? transferPrice : renewPrice,
        promoNote,
        whoisPrivacy: ext !== 'us' && ext !== 'uk' && ext !== 'de' && ext !== 'in',
        sourceLabel: 'ionos.com/domains',
        sourceUrl: 'https://www.ionos.com/domains/domain-name-prices',
      };
    }
  }

  // Merge featured homepage welcome offers from <script id="__prices__"> on ionos.com/domains/domain-names
  if (namesHtml) {
    const jsonMatch = namesHtml.match(/<script[^>]*id="__prices__"[^>]*>([\s\S]*?)<\/script>/i);
    if (jsonMatch?.[1]) {
      try {
        const featured = JSON.parse(jsonMatch[1]) as Record<string, { html?: string }>;
        for (const [key, entry] of Object.entries(featured)) {
          const extMatch = key.match(/^nk-domains\/([a-z0-9-]+)$/i);
          if (!extMatch || !entry?.html) continue;

          const ext = extMatch[1].toLowerCase();
          const compact = entry.html.replace(/\s+/g, ' ');
          const intPart = compact.match(/price_value[^>]*>\s*([0-9]+)/i)?.[1];
          const decPart = compact.match(/decimal-value[^>]*>\s*([0-9]{1,2})/i)?.[1];
          const origRaw = compact.match(/original-price[^>]*>\s*\$([0-9]+(?:\.[0-9]{1,2})?)/i)?.[1];

          if (!intPart) continue;
          const featuredReg = round2(Number(decPart ? `${intPart}.${decPart}` : intPart));
          const featuredRenew = origRaw ? round2(Number(origRaw)) : undefined;
          if (!isValidPrice(featuredReg)) continue;

          const existing = result[ext];
          if (existing) {
            if (existing.regPrice === undefined || featuredReg < existing.regPrice) {
              existing.regPrice = featuredReg;
              existing.promoNote = '1st-yr welcome offer (new customers)';
            }
          } else if (isValidPrice(featuredRenew)) {
            result[ext] = {
              regPrice: featuredReg,
              renewPrice: featuredRenew,
              transferPrice: featuredRenew,
              promoNote: featuredReg < featuredRenew ? '1st-yr welcome offer (new customers)' : 'Standard IONOS rate',
              whoisPrivacy: ext !== 'us' && ext !== 'uk' && ext !== 'de' && ext !== 'in',
              sourceLabel: 'ionos.com/domains',
              sourceUrl: 'https://www.ionos.com/domains/domain-names',
            };
          }
        }
      } catch {
        // Ignore malformed __prices__ payload
      }
    }
  }

  return result;
}

// 7. Direct Parser: NameSilo Official Pricing API (/public/api/pricing/registrations & /renewal)
async function fetchNameSiloCatalog(): Promise<Record<string, ParsedPriceEntry>> {
  const [regRaw, renRaw] = await Promise.all([
    fetchPageText('https://www.namesilo.com/public/api/pricing/registrations', 8500),
    fetchPageText('https://www.namesilo.com/public/api/pricing/renewal', 8500),
  ]);
  if (!regRaw) return {};

  try {
    const regJson = JSON.parse(regRaw) as {
      data?: { rows?: Array<{ tld?: string; prices?: number[][] }> };
    };
    const renJson = renRaw
      ? (JSON.parse(renRaw) as {
          data?: { rows?: Array<{ tld?: string; prices?: number[][] }> };
        })
      : null;

    const renewMap: Record<string, number> = {};
    for (const row of renJson?.data?.rows ?? []) {
      const ext = row.tld?.toLowerCase().replace(/^\./, '');
      const retailRenew = row.prices?.[0]?.[0];
      if (ext && isValidPrice(retailRenew)) {
        renewMap[ext] = round2(retailRenew);
      }
    }

    const result: Record<string, ParsedPriceEntry> = {};
    for (const row of regJson.data?.rows ?? []) {
      const ext = row.tld?.toLowerCase().replace(/^\./, '');
      const tier1 = row.prices?.[0];
      if (!ext || !Array.isArray(tier1)) continue;

      const regPrice = round2(Number(tier1[0]));
      const regularReg = round2(Number(tier1[1]));
      const renewPrice = renewMap[ext] ?? (isValidPrice(regularReg) ? regularReg : undefined);

      if (!isValidPrice(regPrice) || !isValidPrice(renewPrice)) continue;

      result[ext] = {
        regPrice,
        renewPrice,
        promoNote:
          isValidPrice(regularReg) && regPrice < regularReg
            ? `1st-yr promo (reg $${regularReg.toFixed(2)}) · Free Privacy`
            : 'Free WHOIS Privacy',
        whoisPrivacy: ext !== 'us' && ext !== 'ca' && ext !== 'eu' && ext !== 'uk',
        sourceLabel: 'namesilo.com/pricing',
        sourceUrl: 'https://www.namesilo.com/pricing',
      };
    }
    return result;
  } catch {
    return {};
  }
}

// 8. Direct Parser: OnlyDomains Full Pricing Table (https://www.onlydomains.com/domains/pricing)
async function fetchOnlyDomainsCatalog(): Promise<Record<string, ParsedPriceEntry>> {
  const html = await fetchPageText('https://www.onlydomains.com/domains/pricing', 10000);
  if (!html) return {};

  const result: Record<string, ParsedPriceEntry> = {};
  const rowRegex = /<tr[\s\S]*?<\/tr>/gi;
  let rowMatch: RegExpExecArray | null;

  while ((rowMatch = rowRegex.exec(html)) !== null) {
    const cells = [...rowMatch[0].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) =>
      m[1]
        .replace(/<[^>]+>/g, ' ')
        .replace(/&#36;/g, '$')
        .replace(/&nbsp;/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    );
    if (cells.length < 6) continue;

    const extMatch = cells[0].match(/^\.([a-z0-9-]+)\s/i);
    if (!extMatch) continue;
    const ext = extMatch[1].toLowerCase();
    if (result[ext]) continue;

    const regPrice = parseDollarValue(cells[3]);
    const renewPrice = parseDollarValue(cells[4]);
    const rawTransfer = parseDollarValue(cells[5]);

    if (!isValidPrice(regPrice) || !isValidPrice(renewPrice)) continue;

    const twoYrMin = /2\s*years?/i.test(cells[2]);

    result[ext] = {
      regPrice,
      renewPrice,
      transferPrice: isValidPrice(rawTransfer) ? rawTransfer : undefined,
      promoNote: twoYrMin
        ? '2-yr min term · Global ccTLD registrar'
        : regPrice < renewPrice
          ? 'Intro promo rate'
          : 'Standard retail rate',
      whoisPrivacy: ext !== 'us' && ext !== 'uk' && ext !== 'ca' && ext !== 'de' && ext !== 'in',
      sourceLabel: 'onlydomains.com/domains/pricing',
      sourceUrl: 'https://www.onlydomains.com/domains/pricing',
    };
  }

  return result;
}

// 9. Direct Parser: WordPress.com Official Products API (434 TLDs in USD)
async function fetchWordPressCatalog(): Promise<Record<string, ParsedPriceEntry>> {
  const raw = await fetchPageText(
    'https://public-api.wordpress.com/rest/v1.1/products?locale=en&currency=USD',
    9500
  );
  if (!raw) return {};

  try {
    const parsed = JSON.parse(raw) as Record<
      string,
      {
        is_domain_registration?: boolean;
        product_slug?: string;
        tld?: string;
        cost?: number;
        sale_cost?: number;
        currency_code?: string;
      }
    >;

    const result: Record<string, ParsedPriceEntry> = {};
    for (const item of Object.values(parsed)) {
      if (!item || !item.is_domain_registration || item.currency_code !== 'USD') continue;
      const ext =
        item.product_slug === 'domain_reg'
          ? 'com'
          : String(item.tld || '')
              .toLowerCase()
              .replace(/^\./, '');
      if (!ext || !/^[a-z0-9-]+$/.test(ext)) continue;

      const renewPrice = round2(Number(item.cost));
      const salePrice =
        item.sale_cost !== undefined && item.sale_cost !== null
          ? round2(Number(item.sale_cost))
          : undefined;
      if (!isValidPrice(renewPrice)) continue;

      const regPrice =
        isValidPrice(salePrice) && salePrice < renewPrice ? salePrice : renewPrice;

      result[ext] = {
        regPrice,
        renewPrice,
        transferPrice: renewPrice,
        promoNote:
          regPrice < renewPrice
            ? '1st-yr WordPress promo · Free Privacy'
            : 'Free w/ annual WP plan · Free Privacy',
        whoisPrivacy: true,
        sourceLabel: 'wordpress.com/domains',
        sourceUrl: 'https://wordpress.com/domains/',
      };
    }
    return result;
  } catch {
    return {};
  }
}

// 10. Direct Parser: Unstoppable Domains Official Domain Search API (328 TLDs)
async function fetchUnstoppableCatalog(): Promise<Record<string, ParsedPriceEntry>> {
  const raw = await fetchPageText(
    'https://api.unstoppabledomains.com/api/domain/search?q=domainledgercheck9481.xyz',
    8500
  );
  if (!raw) return {};

  try {
    const parsed = JSON.parse(raw) as {
      exact?: Array<{
        domain?: { extension?: string };
        status?: string;
        price?: number;
      }>;
    };
    const items = Array.isArray(parsed.exact) ? parsed.exact : [];
    const result: Record<string, ParsedPriceEntry> = {};

    for (const item of items) {
      const ext = item.domain?.extension?.toLowerCase().replace(/^\./, '');
      if (!ext || item.status !== 'available' || typeof item.price !== 'number' || item.price <= 0) {
        continue;
      }
      const regPrice = round2(item.price / 100);
      if (!isValidPrice(regPrice)) continue;

      result[ext] = {
        regPrice,
        whoisPrivacy: true,
        promoNote: 'Direct checkout sticker price',
        sourceLabel: 'unstoppabledomains.com/domains',
        sourceUrl: 'https://unstoppabledomains.com/domains',
      };
    }

    return result;
  } catch {
    return {};
  }
}

// 11. Direct Parser: DreamHost Featured Domain Offers (https://www.dreamhost.com/domains/)
async function fetchDreamHostCatalog(): Promise<Record<string, ParsedPriceEntry>> {
  const html = await fetchPageText('https://www.dreamhost.com/domains/', 7500);
  if (!html) return {};

  const clean = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const result: Record<string, ParsedPriceEntry> = {};
  const regex = /\.([a-zA-Z0-9-]{2,12})\s+(?:domains\s+are\s+just\s+)?\$([0-9]+\.[0-9]{2})/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(clean)) !== null) {
    const ext = match[1].toLowerCase();
    const regPrice = round2(Number(match[2]));
    if (!isValidPrice(regPrice) || result[ext]) continue;

    result[ext] = {
      regPrice,
      whoisPrivacy: true,
      promoNote: '1st-yr DreamHost promo · Free Privacy',
      sourceLabel: 'dreamhost.com/domains',
      sourceUrl: 'https://www.dreamhost.com/domains/',
    };
  }

  return result;
}

// 12. Direct Parser: Wix Featured Domains Page (https://www.wix.com/domain/names)
async function fetchWixCatalog(): Promise<Record<string, ParsedPriceEntry>> {
  const html = await fetchPageText('https://www.wix.com/domain/names', 8000);
  if (!html) return {};

  const result: Record<string, ParsedPriceEntry> = {};
  const regex = />(\.[a-z0-9-]{2,12})<[\s\S]{0,1800}?\$([0-9]+\.[0-9]{2})/gi;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(html)) !== null) {
    const ext = match[1].slice(1).toLowerCase();
    const regPrice = round2(Number(match[2]));
    if (!isValidPrice(regPrice) || result[ext]) continue;

    result[ext] = {
      regPrice,
      whoisPrivacy: true,
      promoNote: 'Standalone rate (free 1st yr w/ annual Wix plan)',
      sourceLabel: 'wix.com/domain/names',
      sourceUrl: 'https://www.wix.com/domain/names',
    };
  }

  return result;
}

// 13. Direct Per-TLD Parser: Gandi.net Official TLD Page (https://www.gandi.net/en-US/domain/tld/{tld})
async function fetchGandiSingleTld(tldWithoutDot: string): Promise<ParsedPriceEntry | null> {
  const cached = gandiTldCache[tldWithoutDot];
  if (cached && Date.now() - cached.fetchedAt < TLD_FEED_TTL_MS) {
    return cached.data;
  }

  const html = await fetchPageText(
    `https://www.gandi.net/en-US/domain/tld/${encodeURIComponent(tldWithoutDot)}`,
    7000
  );
  if (!html) return null;

  const clean = html
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');

  const regMatch = clean.match(
    /Registration\s+(?:From\s+)?\$([0-9,]+(?:\.[0-9]{1,2})?)(?:\s+\$([0-9,]+(?:\.[0-9]{1,2})?))?/i
  );
  const trMatch = clean.match(
    /Transfer\s+(?:Promo\s+)?\$([0-9,]+(?:\.[0-9]{1,2})?)(?:\s+\$([0-9,]+(?:\.[0-9]{1,2})?))?/i
  );
  const renSection = clean.match(/Renewal[\s\S]{0,260}/i)?.[0] ?? '';
  const renOneYr = renSection.match(
    /For\s+1\s+to\s+[0-9]+\s+years:\s*\$([0-9,]+(?:\.[0-9]{1,2})?)/i
  )?.[1];
  const renFirst = renSection.match(/Renewal\s+(?:From\s+)?\$([0-9,]+(?:\.[0-9]{1,2})?)/i)?.[1];

  const parseNum = (s: string | undefined) => (s ? round2(Number(s.replace(/,/g, ''))) : undefined);

  const regFirst = parseNum(regMatch?.[1]);
  const regSale = parseNum(regMatch?.[2]);
  const regPrice = isValidPrice(regSale) ? regSale : regFirst;
  const renewPrice = parseNum(renOneYr) ?? parseNum(renFirst);
  const transferPrice = parseNum(trMatch?.[2]) ?? parseNum(trMatch?.[1]) ?? renewPrice;

  if (isValidPrice(regPrice) && isValidPrice(renewPrice)) {
    const entry: ParsedPriceEntry = {
      regPrice,
      renewPrice,
      transferPrice: isValidPrice(transferPrice) ? transferPrice : renewPrice,
      promoNote:
        isValidPrice(regSale) && isValidPrice(regFirst) && regSale < regFirst
          ? `1st-yr Gandi promo (reg $${regFirst.toFixed(2)})`
          : 'Gandi standard rate · Free SSL & Privacy',
      whoisPrivacy: extSupportsPrivacy(tldWithoutDot),
      sourceLabel: `gandi.net/tld/${tldWithoutDot}`,
      sourceUrl: `https://www.gandi.net/en-US/domain/tld/${encodeURIComponent(tldWithoutDot)}`,
    };
    gandiTldCache[tldWithoutDot] = { data: entry, fetchedAt: Date.now() };
    return entry;
  }

  gandiTldCache[tldWithoutDot] = { data: null, fetchedAt: Date.now() };
  return null;
}

// 14. Direct Per-TLD Parser: 101domain Official TLD Page (https://www.101domain.com/{tld}.htm)
async function fetch101DomainSingleTld(tldWithoutDot: string): Promise<ParsedPriceEntry | null> {
  const cached = d101TldCache[tldWithoutDot];
  if (cached && Date.now() - cached.fetchedAt < TLD_FEED_TTL_MS) {
    return cached.data;
  }

  const html = await fetchPageText(
    `https://www.101domain.com/${encodeURIComponent(tldWithoutDot)}.htm`,
    7000
  );
  if (!html) return null;

  const clean = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const section =
    clean.match(/Technical information for \.[a-z0-9-]+ TLD[\s\S]{0,450}/i)?.[0] ?? clean;

  const regListRaw = section.match(/Registration\s+([0-9,]+(?:\.[0-9]{1,2})?)/i)?.[1];
  const regSaleRaw =
    section.match(/On Sale\s+([0-9,]+(?:\.[0-9]{1,2})?)\s*USD\s*first year only/i)?.[1] ??
    section.match(
      /Registration\s+[0-9,]+(?:\.[0-9]{1,2})?\s+([0-9,]+(?:\.[0-9]{1,2})?)\s*USD\s*\(first year only\)/i
    )?.[1];
  const renewRaw = section.match(/Renewal\s+([0-9,]+(?:\.[0-9]{1,2})?)\s*USD/i)?.[1];
  const transferRaw = section.match(/Transfer\s+([0-9,]+(?:\.[0-9]{1,2})?)\s*USD/i)?.[1];

  const parseNum = (s: string | undefined) => (s ? round2(Number(s.replace(/,/g, ''))) : undefined);

  const regList = parseNum(regListRaw);
  const regSale = parseNum(regSaleRaw);
  const regPrice = isValidPrice(regSale) ? regSale : regList;
  const renewPrice = parseNum(renewRaw);
  const transferPrice = parseNum(transferRaw) ?? renewPrice;

  if (isValidPrice(regPrice) && isValidPrice(renewPrice)) {
    const twoYrReq = /2-year purchase required/i.test(section);
    const entry: ParsedPriceEntry = {
      regPrice,
      renewPrice,
      transferPrice: isValidPrice(transferPrice) ? transferPrice : renewPrice,
      promoNote: twoYrReq
        ? '1st-yr sale (2-yr min reg) · Privacy extra'
        : isValidPrice(regSale)
          ? '1st-yr sale · Privacy extra'
          : 'Global ccTLD specialist · Privacy extra',
      whoisPrivacy: false,
      sourceLabel: `101domain.com/${tldWithoutDot}.htm`,
      sourceUrl: `https://www.101domain.com/${encodeURIComponent(tldWithoutDot)}.htm`,
    };
    d101TldCache[tldWithoutDot] = { data: entry, fetchedAt: Date.now() };
    return entry;
  }

  d101TldCache[tldWithoutDot] = { data: null, fetchedAt: Date.now() };
  return null;
}

function extSupportsPrivacy(ext: string): boolean {
  return !['us', 'uk', 'ca', 'de', 'in', 'eu', 'fr', 'au'].includes(ext);
}

// Map TLDES registrar names to our 25 RegistrarInfo IDs
function mapTldesRegistrarId(names: string[]): string | null {
  const normalized = names.map((n) => n.toLowerCase().replace(/[^a-z0-9]/g, ''));
  for (const key of normalized) {
    switch (key) {
      case 'cloudflare':
        return 'cloudflare';
      case 'porkbun':
        return 'porkbun';
      case 'spaceship':
        return 'spaceship';
      case 'dynadot':
        return 'dynadot';
      case 'namecheap':
        return 'namecheap';
      case 'namesilo':
        return 'namesilo';
      case 'namecom':
        return 'namecom';
      case 'hover':
        return 'hover';
      case 'sav':
        return 'sav';
      case 'cosmotown':
        return 'cosmotown';
      case 'ovhcloud':
      case 'ovh':
        return 'ovh';
      case 'atom':
      case 'atomcom':
        return 'atom';
      case 'unstoppable':
      case 'unstoppabledomains':
        return 'unstoppable';
      case 'godaddy':
        return 'godaddy';
      case 'hostinger':
        return 'hostinger';
      case 'ionos':
        return 'ionos';
      case 'domaincom':
        return 'domaincom';
      case 'netsol':
      case 'networksolutions':
        return 'networksolutions';
      case 'squarespace':
        return 'squarespace';
      case 'gandi':
      case 'gandinet':
        return 'gandi';
      case 'dreamhost':
        return 'dreamhost';
      case 'wordpress':
      case 'wordpresscom':
        return 'wordpress';
      case 'wix':
        return 'wix';
      case '101domain':
        return '101domain';
      case 'onlydomains':
        return 'onlydomains';
    }
  }
  return null;
}

function defaultPrivacyForRegistrar(registrarId: string, ext: string): boolean {
  if (!extSupportsPrivacy(ext)) return false;
  if (
    registrarId === 'namecom' ||
    registrarId === 'domaincom' ||
    registrarId === 'networksolutions' ||
    registrarId === '101domain'
  ) {
    return false;
  }
  return true;
}

function extractPromoFromTldesHtml(htmlSnippet?: string): {
  promoCode?: string;
  regularPrice?: number;
  limitNote?: string;
} {
  if (!htmlSnippet) return {};
  const codeMatch = htmlSnippet.match(/(?:with|use)\s+promo\s+code[\s\S]{0,80}?<b>([A-Z0-9_-]{3,24})<\/b>/i);
  const regPriceMatch = htmlSnippet.match(/<b>\$([0-9.]+)<\/b>\s*regular\s*price/i);
  const cleanText = htmlSnippet
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const limitMatch = cleanText.match(/(limit\s+\d+\s+per\s+(?:customer|order|new customer)|new customers only)/i);

  return {
    promoCode: codeMatch?.[1]?.trim(),
    regularPrice: regPriceMatch?.[1] ? round2(Number(regPriceMatch[1])) : undefined,
    limitNote: limitMatch?.[1]?.trim(),
  };
}

// 15. Live Multi-Registrar Aggregator Feed: TLDES (https://tldes.com/{tld})
async function fetchTldesForTld(tldWithoutDot: string): Promise<Record<string, ParsedPriceEntry>> {
  const existing = tldesCache[tldWithoutDot];
  const now = Date.now();
  if (existing && now - existing.fetchedAt < TLD_FEED_TTL_MS) {
    return existing.data;
  }
  if (tldWithoutDot in tldesInFlight) {
    return tldesInFlight[tldWithoutDot];
  }

  const promise = (async () => {
    const html = await fetchPageText(`https://tldes.com/${encodeURIComponent(tldWithoutDot)}`, 8500);
    if (!html) return existing?.data ?? {};

    const dataMatch = html.match(/window\.aData\s*=\s*(\[[\s\S]*?\]);\s*(?:window\.aData2|<\/script>)/);
    if (!dataMatch?.[1]) return existing?.data ?? {};

    try {
      const entries = JSON.parse(dataMatch[1]) as Array<{
        names?: string[];
        prices?: { p?: string[]; s0?: string; s2?: string };
        foldText?: string;
      }>;

      const result: Record<string, ParsedPriceEntry> = {};

      for (const row of entries) {
        if (!Array.isArray(row.names) || !row.prices?.p) continue;
        const registrarId = mapTldesRegistrarId(row.names);
        if (!registrarId) continue;

        const [rawRegStr, rawRenStr, rawTrStr] = row.prices.p;
        let regPrice = rawRegStr ? round2(Number(rawRegStr)) : 0;
        let renewPrice = rawRenStr ? round2(Number(rawRenStr)) : 0;
        let transferPrice = rawTrStr ? round2(Number(rawTrStr)) : 0;

        if (!isValidPrice(regPrice)) continue;

        const fold = row.foldText || '';
        const hasFreePrivacy = !/Whois privacy:\s*\$([1-9]|0\.[1-9])/i.test(fold);

        // Unstoppable Domains includes a 3% card processing fee on tldes.com; recover base checkout price
        let customNote: string | undefined;
        if (registrarId === 'unstoppable' && /3%/.test(fold)) {
          regPrice = round2(regPrice / 1.03);
          if (isValidPrice(renewPrice)) renewPrice = round2(renewPrice / 1.03);
          if (isValidPrice(transferPrice)) transferPrice = round2(transferPrice / 1.03);
          customNote = 'Base checkout rate (+3% card fee if applicable)';
        }

        // Squarespace often lists only registration price; renewals/transfers match registration rate
        if (registrarId === 'squarespace') {
          if (!isValidPrice(renewPrice)) renewPrice = regPrice;
          if (!isValidPrice(transferPrice)) transferPrice = regPrice;
        }

        if (!isValidPrice(renewPrice)) continue;
        if (!isValidPrice(transferPrice)) transferPrice = renewPrice;

        const promoInfo = extractPromoFromTldesHtml(row.prices.s0);
        const transferPromoInfo = extractPromoFromTldesHtml(row.prices.s2);

        const noteParts: string[] = [];
        if (customNote) noteParts.push(customNote);
        if (promoInfo.regularPrice && promoInfo.regularPrice > regPrice) {
          noteParts.push(`Reg $${promoInfo.regularPrice.toFixed(2)} w/o code`);
        }
        if (promoInfo.limitNote) {
          noteParts.push(promoInfo.limitNote);
        }

        result[registrarId] = {
          regPrice,
          renewPrice,
          transferPrice,
          promoCode: promoInfo.promoCode ?? transferPromoInfo.promoCode,
          promoNote: noteParts.length > 0 ? noteParts.join(' · ') : undefined,
          whoisPrivacy:
            registrarId === 'namecom' || registrarId === 'domaincom' || registrarId === 'networksolutions'
              ? false
              : hasFreePrivacy,
          sourceLabel: `tldes.com/${tldWithoutDot}`,
          sourceUrl: `https://tldes.com/${encodeURIComponent(tldWithoutDot)}`,
        };
      }

      if (Object.keys(result).length > 0) {
        tldesCache[tldWithoutDot] = { data: result, fetchedAt: Date.now() };
      }
      return result;
    } catch {
      return existing?.data ?? {};
    }
  })().finally(() => {
    delete tldesInFlight[tldWithoutDot];
  });

  tldesInFlight[tldWithoutDot] = promise;
  return promise;
}

// 16. Live Multi-Registrar Aggregator Feed: TLDbee (https://tldbee.com/tlds/{tld})
async function fetchTldBeeForTld(tldWithoutDot: string): Promise<Record<string, ParsedPriceEntry>> {
  const existing = tldBeeCache[tldWithoutDot];
  const now = Date.now();
  if (existing && now - existing.fetchedAt < TLD_FEED_TTL_MS) {
    return existing.data;
  }
  if (tldWithoutDot in tldBeeInFlight) {
    return tldBeeInFlight[tldWithoutDot];
  }

  const promise = (async () => {
    const html = await fetchPageText(`https://tldbee.com/tlds/${encodeURIComponent(tldWithoutDot)}`, 8500);
    if (!html) return existing?.data ?? {};

    const firstTbody = html.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i)?.[1];
    if (!firstTbody) return existing?.data ?? {};

    const result: Record<string, ParsedPriceEntry> = {};
    const rows = firstTbody.match(/<tr[\s\S]*?<\/tr>/gi) ?? [];

    for (const row of rows) {
      const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
      if (cells.length < 6) continue;

      const regAnchor = cells[0].match(/<a[^>]*>([\s\S]*?)<\/a>/i)?.[1];
      const regName = regAnchor ? regAnchor.replace(/<[^>]+>/g, '').trim() : '';
      if (!regName) continue;

      const registrarId = mapTldesRegistrarId([regName]);
      if (!registrarId) continue;

      const stripText = (s: string) =>
        s
          .replace(/<!--[\s\S]*?-->/g, '')
          .replace(/<[^>]+>/g, ' ')
          .replace(/&nbsp;/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();

      let regPrice = parseDollarValue(stripText(cells[1]));
      let renewPrice = parseDollarValue(stripText(cells[2]));
      let transferPrice = parseDollarValue(stripText(cells[3]));

      if (!isValidPrice(regPrice) || !isValidPrice(renewPrice)) continue;

      // Extract promo code + price pairs inside cell[0] (e.g. "COMPROS → $3.18")
      const promoPairs: Array<{ code: string; price?: number }> = [];
      const promoBtnRegex =
        /<button[^>]*>([A-Z0-9_-]{3,24})<svg[\s\S]{0,600}?<\/button>(?:[\s\S]{0,120}?→\s*\$(?:<!--[\s\S]*?-->)?\s*([0-9]+(?:\.[0-9]{1,2})?))?/gi;
      let pm: RegExpExecArray | null;
      while ((pm = promoBtnRegex.exec(cells[0])) !== null) {
        const code = pm[1].trim();
        const price = pm[2] ? round2(Number(pm[2])) : undefined;
        promoPairs.push({ code, price: isValidPrice(price) ? price : undefined });
      }
      promoPairs.sort((a, b) => (a.price ?? 99999) - (b.price ?? 99999));
      const bestPromo = promoPairs[0];

      if (registrarId === 'unstoppable') {
        // Normalize if needed; direct API already overrides Unstoppable
        regPrice = round2(regPrice);
      }

      if (!isValidPrice(transferPrice)) transferPrice = renewPrice;

      result[registrarId] = {
        regPrice,
        renewPrice,
        transferPrice,
        promoCode: bestPromo?.code,
        promoNote: bestPromo?.code
          ? `Verified code ${bestPromo.code} · via TLDbee`
          : 'Live comparison rate via TLDbee',
        whoisPrivacy: defaultPrivacyForRegistrar(registrarId, tldWithoutDot),
        sourceLabel: `tldbee.com/tlds/${tldWithoutDot}`,
        sourceUrl: `https://tldbee.com/tlds/${encodeURIComponent(tldWithoutDot)}`,
      };
    }

    if (Object.keys(result).length > 0) {
      tldBeeCache[tldWithoutDot] = { data: result, fetchedAt: Date.now() };
    }
    return result;
  })().finally(() => {
    delete tldBeeInFlight[tldWithoutDot];
  });

  tldBeeInFlight[tldWithoutDot] = promise;
  return promise;
}

// 17. Live Multi-Registrar Aggregator Feed: TLDPricing (https://tldpricing.com/?tld={tld})
async function fetchTldPricingForTld(tldWithoutDot: string): Promise<Record<string, ParsedPriceEntry>> {
  const existing = tldPricingCache[tldWithoutDot];
  const now = Date.now();
  if (existing && now - existing.fetchedAt < TLD_FEED_TTL_MS) {
    return existing.data;
  }
  if (tldWithoutDot in tldPricingInFlight) {
    return tldPricingInFlight[tldWithoutDot];
  }

  const promise = (async () => {
    const html = await fetchPageText(`https://tldpricing.com/?tld=${encodeURIComponent(tldWithoutDot)}`, 8000);
    if (!html) return existing?.data ?? {};

    const result: Record<string, ParsedPriceEntry> = {};
    const rowTagRegex = /<tr[^>]*class="registrar-row[^"]*"[^>]*>/gi;
    let match: RegExpExecArray | null;

    while ((match = rowTagRegex.exec(html)) !== null) {
      const tag = match[0];
      const dataName = tag.match(/data-name="([^"]+)"/i)?.[1] ?? '';
      const dataRegistrar = tag.match(/data-registrar="([^"]+)"/i)?.[1] ?? '';
      const registrarId = mapTldesRegistrarId([dataName, dataRegistrar]);
      if (!registrarId) continue;

      const regRaw = tag.match(/data-registration="([0-9.]+)"/i)?.[1];
      const renRaw = tag.match(/data-renewal="([0-9.]+)"/i)?.[1];
      const trRaw = tag.match(/data-transfer="([0-9.]+)"/i)?.[1];
      const regularRaw = tag.match(/data-regular="([0-9.]+)"/i)?.[1];
      const offersRaw = tag.match(/data-offers-json="([^"]*)"/i)?.[1];

      const regPrice = regRaw ? round2(Number(regRaw)) : 0;
      const renewPrice = renRaw ? round2(Number(renRaw)) : 0;
      const rawTransfer = trRaw ? round2(Number(trRaw)) : 0;
      const regularPrice = regularRaw ? round2(Number(regularRaw)) : undefined;

      if (!isValidPrice(regPrice) || !isValidPrice(renewPrice)) continue;

      let bestCode: string | undefined;
      if (offersRaw) {
        try {
          const decoded = offersRaw.replace(/&quot;/g, '"').replace(/&amp;/g, '&');
          const offers = JSON.parse(decoded) as Array<{ price?: string | number; coupon?: string }>;
          if (Array.isArray(offers) && offers.length > 0) {
            offers.sort((a, b) => Number(a.price ?? 99999) - Number(b.price ?? 99999));
            const top = offers[0];
            if (top?.coupon && top.coupon.trim()) {
              bestCode = top.coupon.trim();
            }
          }
        } catch {
          // Ignore malformed JSON attribute
        }
      }

      const transferPrice = isValidPrice(rawTransfer) ? rawTransfer : renewPrice;
      const noteParts: string[] = [];
      if (bestCode) noteParts.push(`Coupon ${bestCode}`);
      if (isValidPrice(regularPrice) && regularPrice > regPrice) {
        noteParts.push(`Reg $${regularPrice.toFixed(2)} w/o code`);
      }

      result[registrarId] = {
        regPrice,
        renewPrice,
        transferPrice,
        promoCode: bestCode,
        promoNote: noteParts.length > 0 ? noteParts.join(' · ') : 'Live rate via TLDPricing',
        whoisPrivacy: defaultPrivacyForRegistrar(registrarId, tldWithoutDot),
        sourceLabel: `tldpricing.com/?tld=${tldWithoutDot}`,
        sourceUrl: `https://tldpricing.com/?tld=${encodeURIComponent(tldWithoutDot)}`,
      };
    }

    if (Object.keys(result).length > 0) {
      tldPricingCache[tldWithoutDot] = { data: result, fetchedAt: Date.now() };
    }
    return result;
  })().finally(() => {
    delete tldPricingInFlight[tldWithoutDot];
  });

  tldPricingInFlight[tldWithoutDot] = promise;
  return promise;
}

// 18. Live Coupon Catalog: TLDbee Promo Codes (https://tldbee.com/promo-codes)
async function fetchTldBeePromoCatalog(): Promise<CouponOffer[]> {
  if (promoCatalogCache && Date.now() - promoCatalogCache.fetchedAt < CATALOG_TTL_MS) {
    return promoCatalogCache.data;
  }
  if (promoCatalogInFlight) return promoCatalogInFlight;

  promoCatalogInFlight = (async () => {
    const html = await fetchPageText('https://tldbee.com/promo-codes', 8500);
    if (!html) return promoCatalogCache?.data ?? [];

    const rows = html.match(/<tr[\s\S]*?<\/tr>/gi) ?? [];
    const offers: CouponOffer[] = [];

    for (const row of rows.slice(1)) {
      const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) =>
        m[1]
          .replace(/<!--[\s\S]*?-->/g, '')
          .replace(/<[^>]+>/g, ' ')
          .replace(/&nbsp;/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
      );
      if (cells.length < 4) continue;

      const code = cells[0].replace(/[^A-Za-z0-9_-]/g, '');
      const registrarName = cells[1].replace(/✓/g, '').trim();
      const promoDesc = cells[2];
      const tldCell = cells[3].toLowerCase().replace(/^\./, '').trim();

      const registrarId = mapTldesRegistrarId([registrarName]);
      if (!code || !registrarId || !tldCell) continue;

      const action: 'register' | 'renew' | 'transfer' = /transfer/i.test(promoDesc)
        ? 'transfer'
        : /renew/i.test(promoDesc)
          ? 'renew'
          : 'register';

      const fixedMatch = promoDesc.match(/\$\s*([0-9]+(?:\.[0-9]{1,2})?)/);
      const fixedPrice =
        fixedMatch?.[1] && !/%|off/i.test(promoDesc)
          ? round2(Number(fixedMatch[1]))
          : undefined;

      offers.push({
        registrarId,
        tld: tldCell === 'all tlds' || tldCell === 'all' ? '*' : tldCell,
        code,
        action,
        fixedPrice: isValidPrice(fixedPrice) ? fixedPrice : undefined,
        note: `${promoDesc} · TLDbee verified`,
        sourceLabel: 'tldbee.com/promo-codes',
        sourceUrl: 'https://tldbee.com/promo-codes',
      });
    }

    if (offers.length > 0) {
      promoCatalogCache = { data: offers, fetchedAt: Date.now() };
    }
    return offers;
  })().finally(() => {
    promoCatalogInFlight = null;
  });

  return promoCatalogInFlight;
}

// 19. Live Coupon Catalog: TLDSpy Verified Coupons (https://tldspy.com/coupons)
async function fetchTldSpyCoupons(): Promise<CouponOffer[]> {
  if (tldSpyCache && Date.now() - tldSpyCache.fetchedAt < CATALOG_TTL_MS) {
    return tldSpyCache.data;
  }
  if (tldSpyInFlight) return tldSpyInFlight;

  tldSpyInFlight = (async () => {
    const html = await fetchPageText('https://tldspy.com/coupons', 8000);
    if (!html) return tldSpyCache?.data ?? [];

    const rows = html.match(/<tr[\s\S]*?<\/tr>/gi) ?? [];
    const offers: CouponOffer[] = [];

    for (const row of rows.slice(1)) {
      const cells = [...row.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((m) =>
        m[1]
          .replace(/<[^>]+>/g, ' ')
          .replace(/&nbsp;/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
      );
      if (cells.length < 4) continue;

      const registrarId = mapTldesRegistrarId([cells[0]]);
      const tldScope = cells[1];
      const offerText = cells[2];
      const code = cells[3].replace(/[^A-Za-z0-9_-]/g, '');

      if (!registrarId || !code) continue;

      const action: 'register' | 'renew' | 'transfer' = /transfer/i.test(offerText)
        ? 'transfer'
        : /renew/i.test(offerText)
          ? 'renew'
          : 'register';

      const fromPriceMatch = offerText.match(/from\s+\$([0-9]+(?:\.[0-9]{1,2})?)/i);

      if (/all\s+tlds/i.test(tldScope)) {
        offers.push({
          registrarId,
          tld: '*',
          code,
          action,
          note: `${offerText} · TLDSpy`,
          sourceLabel: 'tldspy.com/coupons',
          sourceUrl: 'https://tldspy.com/coupons',
        });
      } else {
        const listedTlds = [...tldScope.matchAll(/\.([a-z0-9.-]+)/gi)].map((m) =>
          m[1].toLowerCase()
        );
        const exactFixed =
          listedTlds.length === 1 && fromPriceMatch?.[1] && !/from\s+/i.test(offerText)
            ? round2(Number(fromPriceMatch[1]))
            : undefined;
        for (const tld of listedTlds) {
          offers.push({
            registrarId,
            tld,
            code,
            action,
            fixedPrice: isValidPrice(exactFixed) ? exactFixed : undefined,
            note: `${offerText} · TLDSpy`,
            sourceLabel: 'tldspy.com/coupons',
            sourceUrl: 'https://tldspy.com/coupons',
          });
        }
      }
    }

    if (offers.length > 0) {
      tldSpyCache = { data: offers, fetchedAt: Date.now() };
    }
    return offers;
  })().finally(() => {
    tldSpyInFlight = null;
  });

  return tldSpyInFlight;
}

const ALL_REGISTRAR_IDS = [
  'cloudflare',
  'porkbun',
  'spaceship',
  'dynadot',
  'namecheap',
  'namesilo',
  'namecom',
  'hover',
  'sav',
  'cosmotown',
  'ovh',
  'atom',
  'unstoppable',
  'godaddy',
  'hostinger',
  'ionos',
  'domaincom',
  'networksolutions',
  'squarespace',
  'gandi',
  'dreamhost',
  'wordpress',
  'wix',
  '101domain',
  'onlydomains',
];

export async function fetchLiveTldPrices(
  tldInput: string,
  forceRefresh = false
): Promise<LiveTldPricesResponse> {
  const tldWithoutDot = tldInput.replace(/^\./, '').toLowerCase();
  const normalizedTld = `.${tldWithoutDot}`;

  if (forceRefresh) {
    delete tldesCache[tldWithoutDot];
    delete tldBeeCache[tldWithoutDot];
    delete tldPricingCache[tldWithoutDot];
    promoCatalogCache = null;
    tldSpyCache = null;
    delete porkbunTldCache[tldWithoutDot];
    delete gandiTldCache[tldWithoutDot];
    delete d101TldCache[tldWithoutDot];
    delete catalogCaches.porkbun;
    delete catalogCaches.atom;
    delete catalogCaches.ovh;
    delete catalogCaches.namecom;
    delete catalogCaches.hostinger;
    delete catalogCaches.ionos;
    delete catalogCaches.namesilo;
    delete catalogCaches.onlydomains;
    delete catalogCaches.wordpress;
    delete catalogCaches.unstoppable;
    delete catalogCaches.dreamhost;
    delete catalogCaches.wix;
  }

  const wasCached =
    !forceRefresh &&
    Boolean(tldesCache[tldWithoutDot]) &&
    Date.now() - tldesCache[tldWithoutDot].fetchedAt < TLD_FEED_TTL_MS &&
    Boolean(catalogCaches.porkbun) &&
    Boolean(catalogCaches.ionos) &&
    Boolean(catalogCaches.namesilo);

  // Fetch all 14 direct registrar official pricing pages + 4 live comparison/coupon feeds concurrently
  const [
    porkbunCat,
    atomCat,
    ovhCat,
    nameComCat,
    hostingerCat,
    ionosCat,
    nameSiloCat,
    onlyDomainsCat,
    wordPressCat,
    unstoppableCat,
    dreamHostCat,
    wixCat,
    gandiDirect,
    d101Direct,
    tldesMap,
    tldBeeMap,
    tldPricingMap,
    tldBeePromos,
    tldSpyPromos,
  ] = await Promise.all([
    getCachedCatalog('porkbun', fetchPorkbunCatalog),
    getCachedCatalog('atom', fetchAtomCatalog),
    getCachedCatalog('ovh', fetchOvhCatalog),
    getCachedCatalog('namecom', fetchNameComCatalog),
    getCachedCatalog('hostinger', fetchHostingerCatalog),
    getCachedCatalog('ionos', fetchIonosCatalog),
    getCachedCatalog('namesilo', fetchNameSiloCatalog),
    getCachedCatalog('onlydomains', fetchOnlyDomainsCatalog),
    getCachedCatalog('wordpress', fetchWordPressCatalog),
    getCachedCatalog('unstoppable', fetchUnstoppableCatalog),
    getCachedCatalog('dreamhost', fetchDreamHostCatalog),
    getCachedCatalog('wix', fetchWixCatalog),
    fetchGandiSingleTld(tldWithoutDot),
    fetch101DomainSingleTld(tldWithoutDot),
    fetchTldesForTld(tldWithoutDot),
    fetchTldBeeForTld(tldWithoutDot),
    fetchTldPricingForTld(tldWithoutDot),
    fetchTldBeePromoCatalog(),
    fetchTldSpyCoupons(),
  ]);

  let porkbunDirect = porkbunCat[tldWithoutDot];
  if (!porkbunDirect) {
    const single = await fetchPorkbunSingleTld(tldWithoutDot);
    if (single) porkbunDirect = single;
  }

  const directEntries: Record<string, ParsedPriceEntry | undefined> = {
    porkbun: porkbunDirect,
    atom: atomCat[tldWithoutDot],
    ovh: ovhCat[tldWithoutDot],
    namecom: nameComCat[tldWithoutDot],
    hostinger: hostingerCat[tldWithoutDot],
    ionos: ionosCat[tldWithoutDot],
    namesilo: nameSiloCat[tldWithoutDot],
    onlydomains: onlyDomainsCat[tldWithoutDot],
    wordpress: wordPressCat[tldWithoutDot],
    unstoppable: unstoppableCat[tldWithoutDot],
    dreamhost: dreamHostCat[tldWithoutDot],
    wix: wixCat[tldWithoutDot],
    gandi: gandiDirect ?? undefined,
    '101domain': d101Direct ?? undefined,
  };

  const directSourcesSucceeded: string[] = [];
  if (directEntries.porkbun) directSourcesSucceeded.push('Porkbun');
  if (directEntries.atom) directSourcesSucceeded.push('Atom.com');
  if (directEntries.ovh) directSourcesSucceeded.push('OVHcloud');
  if (directEntries.namecom) directSourcesSucceeded.push('Name.com');
  if (directEntries.hostinger) directSourcesSucceeded.push('Hostinger');
  if (directEntries.ionos) directSourcesSucceeded.push('IONOS');
  if (directEntries.namesilo) directSourcesSucceeded.push('NameSilo');
  if (directEntries.onlydomains) directSourcesSucceeded.push('OnlyDomains');
  if (directEntries.wordpress) directSourcesSucceeded.push('WordPress.com');
  if (directEntries.unstoppable) directSourcesSucceeded.push('Unstoppable');
  if (directEntries.dreamhost) directSourcesSucceeded.push('DreamHost');
  if (directEntries.wix) directSourcesSucceeded.push('Wix');
  if (directEntries.gandi) directSourcesSucceeded.push('Gandi');
  if (directEntries['101domain']) directSourcesSucceeded.push('101domain');

  const aggregatorSourcesSucceeded: string[] = [];
  if (Object.keys(tldesMap).length > 0) aggregatorSourcesSucceeded.push('TLDES');
  if (Object.keys(tldBeeMap).length > 0 || tldBeePromos.length > 0) {
    aggregatorSourcesSucceeded.push('TLDbee');
  }
  if (Object.keys(tldPricingMap).length > 0) aggregatorSourcesSucceeded.push('TLDPricing');
  if (tldSpyPromos.length > 0) aggregatorSourcesSucceeded.push('TLDSpy');

  // Index verified coupons per registrar for this TLD (exact TLD match prioritized over '*' global coupons)
  const allCoupons = [...tldBeePromos, ...tldSpyPromos];
  const findBestCoupon = (registrarId: string, action: 'register' | 'renew' | 'transfer'): CouponOffer | undefined => {
    const exact = allCoupons.filter(
      (c) => c.registrarId === registrarId && c.tld === tldWithoutDot && c.action === action
    );
    if (exact.length > 0) {
      exact.sort((a, b) => (a.fixedPrice ?? 99999) - (b.fixedPrice ?? 99999));
      return exact[0];
    }
    const wildcard = allCoupons.filter(
      (c) => c.registrarId === registrarId && c.tld === '*' && c.action === action
    );
    return wildcard[0];
  };

  // Merge multi-aggregator quotes (TLDES + TLDbee + TLDPricing + verified coupon catalogs)
  const buildMergedAggregator = (registrarId: string): ParsedPriceEntry | undefined => {
    const candidates = [
      tldesMap[registrarId],
      tldBeeMap[registrarId],
      tldPricingMap[registrarId],
    ].filter((c): c is ParsedPriceEntry => Boolean(c && isValidPrice(c.regPrice) && isValidPrice(c.renewPrice)));

    if (candidates.length === 0) return undefined;

    // Pick lowest verified registration price; break ties in favor of TLDES -> TLDbee -> TLDPricing
    candidates.sort((a, b) => (a.regPrice ?? 99999) - (b.regPrice ?? 99999));
    const best = { ...candidates[0] };

    // Cross-fill promo codes and lowest transfer rates from sibling aggregators
    if (!best.promoCode) {
      const withCode = candidates.find((c) => Boolean(c.promoCode));
      if (withCode) {
        best.promoCode = withCode.promoCode;
        if (!best.promoNote) best.promoNote = withCode.promoNote;
      }
    }

    const couponReg = findBestCoupon(registrarId, 'register');
    const couponTr = findBestCoupon(registrarId, 'transfer');
    if (couponReg && (!best.promoCode || (couponReg.fixedPrice && couponReg.fixedPrice < (best.regPrice ?? 99999)))) {
      if (couponReg.fixedPrice && couponReg.fixedPrice < (best.regPrice ?? 99999)) {
        best.regPrice = couponReg.fixedPrice;
      }
      best.promoCode = couponReg.code;
      best.promoNote = couponReg.note;
    } else if (!best.promoCode && couponTr) {
      best.promoCode = couponTr.code;
      best.promoNote = couponTr.note;
    }

    const validTransfers = candidates
      .map((c) => c.transferPrice)
      .filter((p): p is number => isValidPrice(p));
    if (validTransfers.length > 0) {
      best.transferPrice = Math.min(...validTransfers);
    }

    // Prefer TLDES explicit WHOIS privacy detection if present
    const tldesCand = tldesMap[registrarId];
    if (tldesCand && tldesCand.whoisPrivacy !== undefined) {
      best.whoisPrivacy = tldesCand.whoisPrivacy;
    }

    return best;
  };

  const nowIso = new Date().toISOString();
  const quotes: LiveQuote[] = [];

  for (const registrarId of ALL_REGISTRAR_IDS) {
    const direct = directEntries[registrarId];
    const agg = buildMergedAggregator(registrarId);
    const couponReg = findBestCoupon(registrarId, 'register');
    const couponTr = findBestCoupon(registrarId, 'transfer');

    // Case A: Full direct quote from registrar's official pricing page
    if (direct && isValidPrice(direct.regPrice) && isValidPrice(direct.renewPrice)) {
      const transferPrice = isValidPrice(direct.transferPrice)
        ? direct.transferPrice
        : agg && isValidPrice(agg.transferPrice)
          ? agg.transferPrice
          : direct.renewPrice;

      // Attach any verified coupon discovered across aggregators as an optional savings badge
      let promoCode = direct.promoCode;
      let promoNote = direct.promoNote;
      if (agg?.promoCode && agg.regPrice !== undefined && agg.regPrice < direct.regPrice) {
        promoCode = agg.promoCode;
        promoNote = `With code ${agg.promoCode}: $${agg.regPrice.toFixed(2)} (site: $${direct.regPrice.toFixed(2)})`;
      } else if (!promoCode && couponReg) {
        promoCode = couponReg.code;
        promoNote =
          couponReg.fixedPrice && couponReg.fixedPrice < direct.regPrice
            ? `With code ${couponReg.code}: $${couponReg.fixedPrice.toFixed(2)} (site: $${direct.regPrice.toFixed(2)})`
            : couponReg.note;
      } else if (!promoCode && couponTr) {
        promoCode = couponTr.code;
        promoNote = couponTr.note;
      }

      quotes.push({
        registrarId,
        regPrice: direct.regPrice,
        renewPrice: direct.renewPrice,
        transferPrice,
        promoCode,
        promoNote,
        whoisPrivacy: direct.whoisPrivacy ?? true,
        sourceType: 'direct',
        sourceLabel: direct.sourceLabel,
        sourceUrl: direct.sourceUrl,
        fetchedAt: nowIso,
      });
      continue;
    }

    // Case B: Hybrid direct renew/transfer (Hostinger Nuxt additionalTlds) + Aggregator reg/promo
    if (
      direct &&
      !isValidPrice(direct.regPrice) &&
      isValidPrice(direct.renewPrice) &&
      agg &&
      isValidPrice(agg.regPrice)
    ) {
      quotes.push({
        registrarId,
        regPrice: agg.regPrice,
        renewPrice: direct.renewPrice,
        transferPrice: direct.transferPrice ?? agg.transferPrice ?? direct.renewPrice,
        promoCode: agg.promoCode ?? couponReg?.code,
        promoNote: agg.promoNote ?? couponReg?.note,
        whoisPrivacy: direct.whoisPrivacy ?? agg.whoisPrivacy ?? true,
        sourceType: 'direct',
        sourceLabel: `${direct.sourceLabel} + ${agg.sourceLabel.split('/')[0]}`,
        sourceUrl: direct.sourceUrl,
        fetchedAt: nowIso,
      });
      continue;
    }

    // Case C: Hybrid direct regPrice (Unstoppable, DreamHost, Wix) + Aggregator renew/transfer
    if (direct && isValidPrice(direct.regPrice) && !isValidPrice(direct.renewPrice)) {
      const renewPrice = agg && isValidPrice(agg.renewPrice) ? agg.renewPrice : direct.regPrice;
      const transferPrice =
        agg && isValidPrice(agg.transferPrice) ? agg.transferPrice : renewPrice;

      let promoCode = direct.promoCode ?? agg?.promoCode ?? couponReg?.code;
      let promoNote = direct.promoNote;
      if (agg?.promoCode && agg.regPrice !== undefined && agg.regPrice < direct.regPrice) {
        promoCode = agg.promoCode;
        promoNote = `With code ${agg.promoCode}: $${agg.regPrice.toFixed(2)} (site: $${direct.regPrice.toFixed(2)})`;
      } else if (!promoNote) {
        promoNote = agg?.promoNote ?? couponReg?.note;
      }

      quotes.push({
        registrarId,
        regPrice: direct.regPrice,
        renewPrice,
        transferPrice,
        promoCode,
        promoNote,
        whoisPrivacy: direct.whoisPrivacy ?? agg?.whoisPrivacy ?? true,
        sourceType: 'direct',
        sourceLabel: agg ? `${direct.sourceLabel} + ${agg.sourceLabel.split('/')[0]}` : direct.sourceLabel,
        sourceUrl: direct.sourceUrl,
        fetchedAt: nowIso,
      });
      continue;
    }

    // Case D: Multi-aggregator live quote + verified coupon feed
    if (agg && isValidPrice(agg.regPrice) && isValidPrice(agg.renewPrice)) {
      quotes.push({
        registrarId,
        regPrice: agg.regPrice,
        renewPrice: agg.renewPrice,
        transferPrice: agg.transferPrice ?? agg.renewPrice,
        promoCode: agg.promoCode,
        promoNote: agg.promoNote,
        whoisPrivacy: agg.whoisPrivacy ?? true,
        sourceType: 'aggregator',
        sourceLabel: agg.sourceLabel,
        sourceUrl: agg.sourceUrl,
        fetchedAt: nowIso,
      });
    }
  }

  return {
    tld: normalizedTld,
    fetchedAt: nowIso,
    cached: wasCached,
    directSourcesSucceeded,
    aggregatorSourcesSucceeded,
    quotes,
  };
}
