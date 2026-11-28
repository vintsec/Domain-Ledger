import type { LiveRegistrarQuote } from '../types';

export type TldCategory = 'Popular' | 'Tech & AI' | 'Country' | 'Creative' | 'Budget';

export interface RegistrarInfo {
  id: string;
  name: string;
  shortName: string;
  urlTemplate: string;
  promoPageUrl: string;
  promoPageLabel: string;
  whoisPrivacyDefault: boolean;
  icannFeeNote: string;
  pricingModel: 'At-Cost' | 'Low Margin' | 'Promo + Standard' | 'Retail';
}

export interface RegistrarTldQuote {
  registrarId: string;
  regPrice: number;
  renewPrice: number;
  transferPrice: number;
  promoCode?: string;
  promoNote?: string;
  sourceAggregator?: 'TLD-List' | 'TLDES' | 'DomComp' | 'NameTracker' | 'DomNest';
  whoisPrivacy: boolean;
  handlesRenewals: boolean;
  liveSourceType?: 'direct' | 'aggregator' | 'ai' | 'baseline';
  liveSourceLabel?: string;
  liveSourceUrl?: string;
}

export interface ComparisonEngineLink {
  id: string;
  name: string;
  buildUrl: (domain: string, tld: string) => string;
}

export const COMPARISON_ENGINES: ComparisonEngineLink[] = [
  {
    id: 'tldes',
    name: 'TLDES',
    buildUrl: (_domain, tld) => `https://tldes.com/${encodeURIComponent(tld.replace(/^\./, ''))}`,
  },
  {
    id: 'tldbee',
    name: 'TLDbee',
    buildUrl: (_domain, tld) => `https://tldbee.com/tlds/${encodeURIComponent(tld.replace(/^\./, ''))}`,
  },
  {
    id: 'tldpricing',
    name: 'TLDPricing',
    buildUrl: (_domain, tld) => `https://tldpricing.com/?tld=${encodeURIComponent(tld.replace(/^\./, ''))}`,
  },
  {
    id: 'tld-list',
    name: 'TLD-List',
    buildUrl: (_domain, tld) => `https://tld-list.com/tld/${encodeURIComponent(tld.replace(/^\./, ''))}`,
  },
  {
    id: 'domcomp',
    name: 'DomComp',
    buildUrl: () => 'https://www.domcomp.com/',
  },
  {
    id: 'nametracker',
    name: 'NameTracker',
    buildUrl: (domain) => `https://nametracker.fyi/?q=${encodeURIComponent(domain)}`,
  },
];

export interface TldHistoryPoint {
  year: number;
  avgReg: number;
  avgRenew: number;
  wholesale: number;
  eventNote?: string;
}

export interface TldRecord {
  tld: string;
  category: TldCategory;
  registry: string;
  icannFee: number;
  wholesale2026: number;
  description: string;
  popular: boolean;
  quotes: RegistrarTldQuote[];
  history: TldHistoryPoint[];
}

export const REGISTRARS: RegistrarInfo[] = [
  {
    id: 'cloudflare',
    name: 'Cloudflare',
    shortName: 'Cloudflare',
    urlTemplate: 'https://domains.cloudflare.com/?domain={domain}',
    promoPageUrl: 'https://domains.cloudflare.com/',
    promoPageLabel: 'At-Cost Pricing',
    whoisPrivacyDefault: true,
    icannFeeNote: 'Included at registry cost',
    pricingModel: 'At-Cost',
  },
  {
    id: 'porkbun',
    name: 'Porkbun',
    shortName: 'Porkbun',
    urlTemplate: 'https://porkbun.com/checkout/search?q={domain}',
    promoPageUrl: 'https://porkbun.com/promos',
    promoPageLabel: 'porkbun.com/promos',
    whoisPrivacyDefault: true,
    icannFeeNote: 'Included in listed price',
    pricingModel: 'Low Margin',
  },
  {
    id: 'spaceship',
    name: 'Spaceship',
    shortName: 'Spaceship',
    urlTemplate: 'https://www.spaceship.com/domain-search/?query={domain}',
    promoPageUrl: 'https://www.spaceship.com/promos/',
    promoPageLabel: 'spaceship.com/promos',
    whoisPrivacyDefault: true,
    icannFeeNote: 'Included in listed price',
    pricingModel: 'Low Margin',
  },
  {
    id: 'dynadot',
    name: 'Dynadot',
    shortName: 'Dynadot',
    urlTemplate: 'https://www.dynadot.com/domain/search?domain={domain}',
    promoPageUrl: 'https://www.dynadot.com/domain/promos',
    promoPageLabel: 'dynadot.com/domain/promos',
    whoisPrivacyDefault: true,
    icannFeeNote: 'Included in listed price',
    pricingModel: 'Low Margin',
  },
  {
    id: 'namecheap',
    name: 'Namecheap',
    shortName: 'Namecheap',
    urlTemplate: 'https://www.namecheap.com/domains/registration/results/?domain={domain}',
    promoPageUrl: 'https://www.namecheap.com/promos/coupons/',
    promoPageLabel: 'namecheap.com/promos/coupons',
    whoisPrivacyDefault: true,
    icannFeeNote: '+$0.18 ICANN fee on gTLDs',
    pricingModel: 'Promo + Standard',
  },
  {
    id: 'namesilo',
    name: 'NameSilo',
    shortName: 'NameSilo',
    urlTemplate: 'https://www.namesilo.com/domain/search-domains?query={domain}',
    promoPageUrl: 'https://www.namesilo.com/coupons',
    promoPageLabel: 'namesilo.com/coupons',
    whoisPrivacyDefault: true,
    icannFeeNote: 'Included in listed price',
    pricingModel: 'Low Margin',
  },
  {
    id: 'namecom',
    name: 'Name.com',
    shortName: 'Name.com',
    urlTemplate: 'https://www.name.com/domain/search/{domain}',
    promoPageUrl: 'https://www.name.com/promo-codes',
    promoPageLabel: 'name.com/promo-codes',
    whoisPrivacyDefault: false,
    icannFeeNote: 'Privacy extra ($4.99/yr)',
    pricingModel: 'Promo + Standard',
  },
  {
    id: 'hover',
    name: 'Hover',
    shortName: 'Hover',
    urlTemplate: 'https://www.hover.com/domains/results?q={domain}',
    promoPageUrl: 'https://www.hover.com/domain-pricing',
    promoPageLabel: 'hover.com/domain-pricing',
    whoisPrivacyDefault: true,
    icannFeeNote: 'Included in listed price',
    pricingModel: 'Retail',
  },
  {
    id: 'sav',
    name: 'Sav.com',
    shortName: 'Sav',
    urlTemplate: 'https://www.sav.com/domains?domain={domain}',
    promoPageUrl: 'https://www.sav.com/domains',
    promoPageLabel: 'sav.com/domains',
    whoisPrivacyDefault: true,
    icannFeeNote: 'Flat wholesale-style pricing',
    pricingModel: 'At-Cost',
  },
  {
    id: 'cosmotown',
    name: 'Cosmotown',
    shortName: 'Cosmotown',
    urlTemplate: 'https://www.cosmotown.com/domain-registration?domain={domain}',
    promoPageUrl: 'https://www.cosmotown.com/domain-registration',
    promoPageLabel: 'cosmotown.com',
    whoisPrivacyDefault: true,
    icannFeeNote: 'Reg = Renew = Transfer policy',
    pricingModel: 'Low Margin',
  },
  {
    id: 'ovh',
    name: 'OVHcloud',
    shortName: 'OVHcloud',
    urlTemplate: 'https://www.ovhcloud.com/en/domains/?domain={domain}',
    promoPageUrl: 'https://www.ovhcloud.com/en/domains/tld/',
    promoPageLabel: 'ovhcloud.com/domains',
    whoisPrivacyDefault: true,
    icannFeeNote: 'Included in listed price',
    pricingModel: 'Promo + Standard',
  },
  {
    id: 'atom',
    name: 'Atom.com',
    shortName: 'Atom',
    urlTemplate: 'https://www.atom.com/domain-registration?search={domain}',
    promoPageUrl: 'https://www.atom.com/domain-registration',
    promoPageLabel: 'atom.com/domains',
    whoisPrivacyDefault: true,
    icannFeeNote: 'Free lifetime WHOIS privacy',
    pricingModel: 'Low Margin',
  },
  {
    id: 'unstoppable',
    name: 'Unstoppable Domains',
    shortName: 'Unstoppable',
    urlTemplate: 'https://unstoppabledomains.com/search?searchTerm={domain}',
    promoPageUrl: 'https://unstoppabledomains.com/promos',
    promoPageLabel: 'unstoppabledomains.com',
    whoisPrivacyDefault: true,
    icannFeeNote: 'ICANN at-cost DNS + Web3 options',
    pricingModel: 'At-Cost',
  },
  {
    id: 'godaddy',
    name: 'GoDaddy',
    shortName: 'GoDaddy',
    urlTemplate: 'https://www.godaddy.com/domainsearch/find?domainToCheck={domain}',
    promoPageUrl: 'https://www.godaddy.com/promos/coupon-codes',
    promoPageLabel: 'godaddy.com/promos',
    whoisPrivacyDefault: true,
    icannFeeNote: '+$0.18 ICANN fee · Basic privacy free',
    pricingModel: 'Promo + Standard',
  },
  {
    id: 'hostinger',
    name: 'Hostinger',
    shortName: 'Hostinger',
    urlTemplate: 'https://www.hostinger.com/domain-name-search?domain={domain}',
    promoPageUrl: 'https://www.hostinger.com/domain-name-search',
    promoPageLabel: 'hostinger.com/domains',
    whoisPrivacyDefault: true,
    icannFeeNote: 'Free WHOIS privacy on supported TLDs',
    pricingModel: 'Promo + Standard',
  },
  {
    id: 'ionos',
    name: 'IONOS',
    shortName: 'IONOS',
    urlTemplate: 'https://www.ionos.com/domains/domain-names?domain={domain}',
    promoPageUrl: 'https://www.ionos.com/domains/domain-names',
    promoPageLabel: 'ionos.com/domains',
    whoisPrivacyDefault: true,
    icannFeeNote: '1st-yr intro promo · Standard Y2+ renewal',
    pricingModel: 'Promo + Standard',
  },
  {
    id: 'domaincom',
    name: 'Domain.com',
    shortName: 'Domain.com',
    urlTemplate: 'https://www.domain.com/registration/?search={domain}',
    promoPageUrl: 'https://www.domain.com/promo-codes',
    promoPageLabel: 'domain.com/promo-codes',
    whoisPrivacyDefault: false,
    icannFeeNote: 'WHOIS privacy extra ($8.99/yr)',
    pricingModel: 'Promo + Standard',
  },
  {
    id: 'networksolutions',
    name: 'Network Solutions',
    shortName: 'NetSolutions',
    urlTemplate: 'https://www.networksolutions.com/domain-name-registration?domain={domain}',
    promoPageUrl: 'https://www.networksolutions.com/domain-names',
    promoPageLabel: 'networksolutions.com',
    whoisPrivacyDefault: false,
    icannFeeNote: 'Private registration extra ($9.99/yr)',
    pricingModel: 'Retail',
  },
  {
    id: 'squarespace',
    name: 'Squarespace Domains',
    shortName: 'Squarespace',
    urlTemplate: 'https://domains.squarespace.com/?query={domain}',
    promoPageUrl: 'https://domains.squarespace.com/',
    promoPageLabel: 'domains.squarespace.com',
    whoisPrivacyDefault: true,
    icannFeeNote: 'Flat reg/renew/transfer · Free privacy',
    pricingModel: 'Retail',
  },
  {
    id: 'gandi',
    name: 'Gandi.net',
    shortName: 'Gandi',
    urlTemplate: 'https://www.gandi.net/en-US/domain/suggest?search={domain}',
    promoPageUrl: 'https://www.gandi.net/en-US/domain',
    promoPageLabel: 'gandi.net/domain',
    whoisPrivacyDefault: true,
    icannFeeNote: 'Includes WHOIS privacy & 2 DNS mailboxes',
    pricingModel: 'Promo + Standard',
  },
  {
    id: 'dreamhost',
    name: 'DreamHost',
    shortName: 'DreamHost',
    urlTemplate: 'https://www.dreamhost.com/domains/?domain={domain}',
    promoPageUrl: 'https://www.dreamhost.com/domains/',
    promoPageLabel: 'dreamhost.com/domains',
    whoisPrivacyDefault: true,
    icannFeeNote: 'Free WHOIS privacy included',
    pricingModel: 'Promo + Standard',
  },
  {
    id: 'wordpress',
    name: 'WordPress.com',
    shortName: 'WordPress',
    urlTemplate: 'https://wordpress.com/domains/search?q={domain}',
    promoPageUrl: 'https://wordpress.com/domains/',
    promoPageLabel: 'wordpress.com/domains',
    whoisPrivacyDefault: true,
    icannFeeNote: 'At-cost/low margin registration · Free privacy',
    pricingModel: 'Low Margin',
  },
  {
    id: 'wix',
    name: 'Wix Domains',
    shortName: 'Wix',
    urlTemplate: 'https://www.wix.com/domain/names?query={domain}',
    promoPageUrl: 'https://www.wix.com/domain/names',
    promoPageLabel: 'wix.com/domain/names',
    whoisPrivacyDefault: true,
    icannFeeNote: '1st-yr promo · Higher renewal',
    pricingModel: 'Promo + Standard',
  },
  {
    id: '101domain',
    name: '101domain',
    shortName: '101domain',
    urlTemplate: 'https://www.101domain.com/domain-registration.htm?domain={domain}',
    promoPageUrl: 'https://www.101domain.com/',
    promoPageLabel: '101domain.com',
    whoisPrivacyDefault: false,
    icannFeeNote: 'Global ccTLD specialist · Privacy extra',
    pricingModel: 'Retail',
  },
  {
    id: 'onlydomains',
    name: 'OnlyDomains',
    shortName: 'OnlyDomains',
    urlTemplate: 'https://www.onlydomains.com/domains/search?domain={domain}',
    promoPageUrl: 'https://www.onlydomains.com/',
    promoPageLabel: 'onlydomains.com',
    whoisPrivacyDefault: true,
    icannFeeNote: 'Global extension coverage',
    pricingModel: 'Retail',
  },
];

export const REGISTRAR_MAP = Object.fromEntries(REGISTRARS.map((r) => [r.id, r]));

interface TldSeed {
  tld: string;
  category: TldCategory;
  registry: string;
  icannFee: number;
  wholesale2026: number;
  description: string;
  popular: boolean;
  quotes: RegistrarTldQuote[];
  history: TldHistoryPoint[];
}

function buildHistory(
  baseReg2018: number,
  baseRenew2018: number,
  wholesale2018: number,
  endReg2026: number,
  endRenew2026: number,
  wholesale2026: number,
  events: Record<number, string> = {}
): TldHistoryPoint[] {
  const years = [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];
  return years.map((year, idx) => {
    const progress = idx / (years.length - 1);
    const wave = idx % 2 === 1 ? 0.015 : 0;
    const avgReg = Number((baseReg2018 + (endReg2026 - baseReg2018) * (progress + wave)).toFixed(2));
    const avgRenew = Number(
      (baseRenew2018 + (endRenew2026 - baseRenew2018) * progress).toFixed(2)
    );
    const wholesale = Number(
      (wholesale2018 + (wholesale2026 - wholesale2018) * progress).toFixed(2)
    );
    return {
      year,
      avgReg: idx === years.length - 1 ? endReg2026 : avgReg,
      avgRenew: idx === years.length - 1 ? endRenew2026 : avgRenew,
      wholesale: idx === years.length - 1 ? wholesale2026 : wholesale,
      eventNote: events[year],
    };
  });
}

const RAW_TLDS: TldSeed[] = [
  {
    tld: '.com',
    category: 'Popular',
    registry: 'Verisign',
    icannFee: 0.18,
    wholesale2026: 10.26,
    description: 'Global commercial standard with annual registry wholesale cap adjustments.',
    popular: true,
    quotes: [
      { registrarId: 'spaceship', regPrice: 2.90, renewPrice: 10.98, transferPrice: 9.88, promoCode: 'COMPROS', promoNote: 'New 1st-yr reg · Transfer: SPSCOMTR', sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'sav', regPrice: 10.38, renewPrice: 10.38, transferPrice: 10.38, promoNote: 'Flat at-cost pricing', sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 10.44, renewPrice: 10.44, transferPrice: 10.44, sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cosmotown', regPrice: 10.49, renewPrice: 10.49, transferPrice: 10.49, promoNote: 'Flat reg & renew', sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 10.06, renewPrice: 11.06, transferPrice: 10.06, promoCode: 'AWESOMENESS', promoNote: '$1 off 1st yr · Transfer: EXODUS', sourceAggregator: 'DomNest', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 8.99, renewPrice: 11.62, transferPrice: 10.88, promoCode: '899COM', promoNote: '1st-yr promo rate', sourceAggregator: 'NameTracker', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 6.48, renewPrice: 16.98, transferPrice: 11.28, promoCode: 'NEWCOM648', promoNote: 'New customer 1st yr', sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ovh', regPrice: 11.75, renewPrice: 13.99, transferPrice: 11.75, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecom', regPrice: 6.99, renewPrice: 21.99, transferPrice: 12.99, promoNote: 'Heavy renewal jump', sourceAggregator: 'NameTracker', whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'namesilo', regPrice: 12.95, renewPrice: 17.29, transferPrice: 12.95, promoCode: 'VIP16888', promoNote: '$1 off first order', sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hover', regPrice: 16.99, renewPrice: 18.99, transferPrice: 16.99, sourceAggregator: 'NameTracker', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 9.85, renewPrice: 11.65, transferPrice: 11.65, promoCode: 'ATOMEDGE', promoNote: 'AtomEdge promo · $11.65 std', sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 11.38, renewPrice: 11.38, transferPrice: 11.38, promoNote: 'At-cost ICANN pricing', sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 2.99, renewPrice: 19.99, transferPrice: 11.99, promoNote: '1st-yr intro rate', sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 1.00, renewPrice: 20.00, transferPrice: 14.00, promoNote: '$1 1st-yr promo (new cust.)', sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 4.99, renewPrice: 22.99, transferPrice: 11.99, promoCode: 'GDD499COM', promoNote: '1st-yr promo · High renew', sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 11.99, renewPrice: 21.99, transferPrice: 13.99, promoNote: 'Privacy $8.99/yr extra', sourceAggregator: 'NameTracker', whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 20.00, renewPrice: 20.00, transferPrice: 20.00, promoNote: 'Flat Google Domains successor rate', sourceAggregator: 'NameTracker', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'networksolutions', regPrice: 9.99, renewPrice: 29.99, transferPrice: 19.99, promoNote: 'Highest retail renewal tier', sourceAggregator: 'TLD-List', whoisPrivacy: false, handlesRenewals: true },
    ],
    history: [
      { year: 2018, avgReg: 9.15, avgRenew: 11.49, wholesale: 7.85, eventNote: 'Verisign wholesale frozen at $7.85' },
      { year: 2019, avgReg: 9.25, avgRenew: 11.89, wholesale: 7.85 },
      { year: 2020, avgReg: 9.40, avgRenew: 12.25, wholesale: 7.85, eventNote: 'NTIA amendment allows 7% annual cap hikes' },
      { year: 2021, avgReg: 9.65, avgRenew: 12.88, wholesale: 8.39, eventNote: 'Sep 2021: Wholesale increased to $8.39' },
      { year: 2022, avgReg: 9.95, avgRenew: 13.79, wholesale: 8.97, eventNote: 'Sep 2022: Wholesale increased to $8.97' },
      { year: 2023, avgReg: 10.35, avgRenew: 14.58, wholesale: 9.59, eventNote: 'Sep 2023: Wholesale increased to $9.59' },
      { year: 2024, avgReg: 10.89, avgRenew: 15.18, wholesale: 10.26, eventNote: 'Sep 2024: Wholesale reached $10.26' },
      { year: 2025, avgReg: 10.75, avgRenew: 15.42, wholesale: 10.26, eventNote: '2-year wholesale freeze period begins' },
      { year: 2026, avgReg: 10.85, avgRenew: 15.68, wholesale: 10.26, eventNote: 'Next 7% cap increase eligible late 2026' },
    ],
  },
  {
    tld: '.io',
    category: 'Tech & AI',
    registry: 'Identity Digital',
    icannFee: 0,
    wholesale2026: 35.00,
    description: 'Favored by developer startups, API platforms, and SaaS tools.',
    popular: true,
    quotes: [
      { registrarId: 'spaceship', regPrice: 14.98, renewPrice: 41.98, transferPrice: 36.98, promoCode: 'IO85', promoNote: '1st-yr registration discount', sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'sav', regPrice: 39.99, renewPrice: 39.99, transferPrice: 39.99, promoNote: 'Lowest flat renewal', sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 37.75, renewPrice: 42.84, transferPrice: 38.50, promoCode: 'AWESOMENESS', promoNote: '$1 off 1st yr', sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 45.00, renewPrice: 45.00, transferPrice: 45.00, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 32.99, renewPrice: 46.99, transferPrice: 39.99, sourceAggregator: 'NameTracker', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 34.98, renewPrice: 54.98, transferPrice: 44.98, sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namesilo', regPrice: 38.99, renewPrice: 48.99, transferPrice: 41.99, promoCode: 'VIP16888', promoNote: '$1 off new order', sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ovh', regPrice: 24.99, renewPrice: 52.99, transferPrice: 44.99, promoNote: '1st-yr promo · Higher renew', sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecom', regPrice: 39.99, renewPrice: 64.99, transferPrice: 49.99, sourceAggregator: 'NameTracker', whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'hover', regPrice: 49.99, renewPrice: 54.99, transferPrice: 49.99, sourceAggregator: 'NameTracker', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 38.00, renewPrice: 65.00, transferPrice: 65.00, promoNote: 'Intro promo ($65 std)', sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 51.70, renewPrice: 51.70, transferPrice: 51.70, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 50.00, renewPrice: 50.00, transferPrice: 50.00, sourceAggregator: 'NameTracker', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 39.99, renewPrice: 64.99, transferPrice: 49.99, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 35.00, renewPrice: 65.00, transferPrice: 48.00, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 29.99, renewPrice: 69.99, transferPrice: 49.99, promoNote: '1st-yr intro · Steep renew', sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 49.99, renewPrice: 69.99, transferPrice: 52.99, sourceAggregator: 'NameTracker', whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'networksolutions', regPrice: 59.99, renewPrice: 89.99, transferPrice: 64.99, sourceAggregator: 'TLD-List', whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'cosmotown', regPrice: 34.90, renewPrice: 48.86, transferPrice: 48.86, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(31.50, 34.80, 26.00, 37.90, 48.85, 35.00, {
      2021: 'Donuts/Identity Digital acquires Afilias registry ops',
      2023: 'Wholesale pricing tiers standardized upward',
      2025: 'Chagos treaty discussions spark registry renewal focus',
    }),
  },
  {
    tld: '.ai',
    category: 'Tech & AI',
    registry: 'Government of Anguilla / Identity Digital',
    icannFee: 0,
    wholesale2026: 65.00,
    description: 'Requires 2-year minimum registration on most registrars; prices shown per year.',
    popular: true,
    quotes: [
      { registrarId: 'spaceship', regPrice: 68.90, renewPrice: 72.90, transferPrice: 69.90, promoNote: '2-yr min billing', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 72.40, renewPrice: 74.90, transferPrice: 72.40, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 71.90, renewPrice: 78.90, transferPrice: 74.90, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 79.98, renewPrice: 89.98, transferPrice: 82.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namesilo', regPrice: 76.99, renewPrice: 84.99, transferPrice: 78.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecom', regPrice: 79.99, renewPrice: 99.99, transferPrice: 85.00, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'hover', regPrice: 89.99, renewPrice: 94.99, transferPrice: 89.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 82.65, renewPrice: 82.65, transferPrice: 82.65, promoNote: '2-yr min billing', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 90.00, renewPrice: 90.00, transferPrice: 90.00, promoNote: '2-yr min billing', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 90.00, renewPrice: 90.00, transferPrice: 90.00, promoNote: '2-yr min billing', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ovh', regPrice: 74.99, renewPrice: 84.99, transferPrice: 79.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 74.99, renewPrice: 89.99, transferPrice: 79.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 70.00, renewPrice: 95.00, transferPrice: 85.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 79.99, renewPrice: 99.99, transferPrice: 89.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 84.99, renewPrice: 99.99, transferPrice: 89.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 80.00, renewPrice: 80.00, transferPrice: 80.00, promoNote: '2-yr min billing', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'sav', regPrice: 83.19, renewPrice: 83.19, transferPrice: 83.19, promoNote: '2-yr min billing', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cosmotown', regPrice: 85.00, renewPrice: 85.00, transferPrice: 85.00, promoNote: '2-yr min billing', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'networksolutions', regPrice: 94.99, renewPrice: 119.99, transferPrice: 99.99, whoisPrivacy: false, handlesRenewals: true },
    ],
    history: [
      { year: 2018, avgReg: 54.00, avgRenew: 54.00, wholesale: 45.00 },
      { year: 2019, avgReg: 56.50, avgRenew: 56.50, wholesale: 47.00 },
      { year: 2020, avgReg: 59.00, avgRenew: 59.00, wholesale: 50.00 },
      { year: 2021, avgReg: 62.00, avgRenew: 64.00, wholesale: 52.00 },
      { year: 2022, avgReg: 65.00, avgRenew: 68.00, wholesale: 55.00 },
      { year: 2023, avgReg: 74.50, avgRenew: 79.50, wholesale: 62.00, eventNote: 'GenAI boom drives >300% demand surge & registry hike' },
      { year: 2024, avgReg: 77.20, avgRenew: 84.20, wholesale: 65.00, eventNote: 'Identity Digital assumes backend registry management' },
      { year: 2025, avgReg: 76.80, avgRenew: 84.90, wholesale: 65.00 },
      { year: 2026, avgReg: 77.16, avgRenew: 85.24, wholesale: 65.00 },
    ],
  },
  {
    tld: '.dev',
    category: 'Tech & AI',
    registry: 'Google Registry',
    icannFee: 0.18,
    wholesale2026: 10.00,
    description: 'HTTPS-enforced HSTS preload domain built for software engineers and tools.',
    popular: true,
    quotes: [
      { registrarId: 'cloudflare', regPrice: 10.18, renewPrice: 10.18, transferPrice: 10.18, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 11.16, renewPrice: 12.16, transferPrice: 11.16, promoCode: 'AWESOMENESS', promoNote: '$1 off 1st yr', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 11.48, renewPrice: 12.48, transferPrice: 11.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 12.99, renewPrice: 13.99, transferPrice: 12.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 12.98, renewPrice: 17.98, transferPrice: 14.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namesilo', regPrice: 12.99, renewPrice: 14.99, transferPrice: 12.99, promoCode: 'VIP16888', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecom', regPrice: 11.99, renewPrice: 19.99, transferPrice: 15.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'hover', regPrice: 16.99, renewPrice: 18.99, transferPrice: 16.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 13.00, renewPrice: 13.00, transferPrice: 13.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 14.50, renewPrice: 14.50, transferPrice: 14.50, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ovh', regPrice: 13.49, renewPrice: 15.99, transferPrice: 14.49, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 13.99, renewPrice: 19.99, transferPrice: 15.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 12.00, renewPrice: 20.00, transferPrice: 15.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 20.00, renewPrice: 20.00, transferPrice: 20.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 14.99, renewPrice: 21.99, transferPrice: 17.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 14.99, renewPrice: 24.99, transferPrice: 17.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'sav', regPrice: 11.49, renewPrice: 11.49, transferPrice: 11.49, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cosmotown', regPrice: 11.75, renewPrice: 11.75, transferPrice: 11.75, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'networksolutions', regPrice: 18.99, renewPrice: 29.99, transferPrice: 22.99, whoisPrivacy: false, handlesRenewals: true },
    ],
    history: buildHistory(14.00, 15.50, 10.00, 12.84, 15.09, 10.00, {
      2019: 'General availability launch by Google Registry',
      2023: 'SquareSpace acquires Google Domains retail accounts',
    }),
  },
  {
    tld: '.app',
    category: 'Tech & AI',
    registry: 'Google Registry',
    icannFee: 0.18,
    wholesale2026: 12.00,
    description: 'HSTS-secured extension designed for mobile, web, and desktop applications.',
    popular: true,
    quotes: [
      { registrarId: 'dynadot', regPrice: 3.00, renewPrice: 14.50, transferPrice: 13.99, promoNote: 'TLDES promo reg', sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 12.18, renewPrice: 12.18, transferPrice: 12.18, sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'sav', regPrice: 12.95, renewPrice: 12.95, transferPrice: 12.95, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 14.05, renewPrice: 14.05, transferPrice: 14.05, sourceAggregator: 'DomNest', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 13.48, renewPrice: 14.48, transferPrice: 13.98, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 14.98, renewPrice: 19.98, transferPrice: 16.98, sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namesilo', regPrice: 15.79, renewPrice: 16.79, transferPrice: 15.79, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecom', regPrice: 12.99, renewPrice: 22.99, transferPrice: 17.99, sourceAggregator: 'NameTracker', whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'hover', regPrice: 18.99, renewPrice: 20.99, transferPrice: 18.99, sourceAggregator: 'NameTracker', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 15.00, renewPrice: 15.00, transferPrice: 15.00, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 16.50, renewPrice: 16.50, transferPrice: 16.50, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ovh', regPrice: 14.99, renewPrice: 17.99, transferPrice: 15.99, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 20.00, renewPrice: 20.00, transferPrice: 20.00, sourceAggregator: 'NameTracker', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 14.99, renewPrice: 21.99, transferPrice: 16.99, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 14.00, renewPrice: 22.00, transferPrice: 17.00, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 14.99, renewPrice: 22.99, transferPrice: 17.99, sourceAggregator: 'NameTracker', whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 14.99, renewPrice: 24.99, transferPrice: 17.99, sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cosmotown', regPrice: 13.50, renewPrice: 13.50, transferPrice: 13.50, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'networksolutions', regPrice: 18.99, renewPrice: 29.99, transferPrice: 22.99, sourceAggregator: 'TLD-List', whoisPrivacy: false, handlesRenewals: true },
    ],
    history: buildHistory(15.50, 16.80, 12.00, 14.55, 17.05, 12.00, {
      2018: 'Public launch of .app with mandatory HTTPS',
    }),
  },
  {
    tld: '.co',
    category: 'Popular',
    registry: 'GoDaddy Registry (.CO Internet)',
    icannFee: 0,
    wholesale2026: 22.00,
    description: 'Widely recognized global startup alternative with frequent first-year promos.',
    popular: true,
    quotes: [
      { registrarId: 'spaceship', regPrice: 8.88, renewPrice: 24.98, transferPrice: 22.98, promoCode: 'COSTART', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 11.99, renewPrice: 25.99, transferPrice: 24.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 22.50, renewPrice: 22.50, transferPrice: 22.50, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 12.99, renewPrice: 26.99, transferPrice: 25.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 11.98, renewPrice: 32.98, transferPrice: 28.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namesilo', regPrice: 21.99, renewPrice: 26.99, transferPrice: 24.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecom', regPrice: 9.99, renewPrice: 34.99, transferPrice: 29.99, promoNote: '3.5x renewal jump', whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'hover', regPrice: 27.99, renewPrice: 31.99, transferPrice: 27.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 24.00, renewPrice: 26.00, transferPrice: 25.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 24.99, renewPrice: 27.99, transferPrice: 26.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ovh', regPrice: 19.99, renewPrice: 29.99, transferPrice: 26.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 30.00, renewPrice: 30.00, transferPrice: 30.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 10.99, renewPrice: 34.99, transferPrice: 27.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 12.99, renewPrice: 35.99, transferPrice: 29.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 9.00, renewPrice: 38.00, transferPrice: 29.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 11.99, renewPrice: 39.99, transferPrice: 29.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'networksolutions', regPrice: 14.99, renewPrice: 42.99, transferPrice: 34.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'sav', regPrice: 23.95, renewPrice: 25.95, transferPrice: 24.95, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cosmotown', regPrice: 24.10, renewPrice: 25.90, transferPrice: 24.90, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(11.90, 24.50, 18.00, 15.90, 28.42, 22.00, {
      2020: 'GoDaddy acquires Neustar / .CO Internet registry',
      2024: 'Wholesale adjustment to $22 tier',
    }),
  },
  {
    tld: '.net',
    category: 'Popular',
    registry: 'Verisign',
    icannFee: 0.18,
    wholesale2026: 10.91,
    description: 'Legacy infrastructure and network extension operated under Verisign cap.',
    popular: true,
    quotes: [
      { registrarId: 'cloudflare', regPrice: 11.09, renewPrice: 11.09, transferPrice: 11.09, sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 4.98, renewPrice: 11.40, transferPrice: 11.40, promoCode: 'NET19', promoNote: '1st-yr .NET discount', sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cosmotown', regPrice: 11.45, renewPrice: 11.45, transferPrice: 11.45, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'sav', regPrice: 11.50, renewPrice: 11.50, transferPrice: 11.50, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 11.24, renewPrice: 12.24, transferPrice: 11.24, promoCode: 'AWESOMENESS', promoNote: '$1 off 1st yr', sourceAggregator: 'DomNest', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 11.88, renewPrice: 12.99, transferPrice: 11.88, sourceAggregator: 'NameTracker', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 12.98, renewPrice: 16.98, transferPrice: 13.98, sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namesilo', regPrice: 12.79, renewPrice: 14.99, transferPrice: 12.79, promoCode: 'VIP16888', sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecom', regPrice: 11.99, renewPrice: 21.99, transferPrice: 15.99, sourceAggregator: 'NameTracker', whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'hover', regPrice: 17.99, renewPrice: 19.99, transferPrice: 17.99, sourceAggregator: 'NameTracker', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 12.20, renewPrice: 12.20, transferPrice: 12.20, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 12.95, renewPrice: 13.95, transferPrice: 12.95, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ovh', regPrice: 12.99, renewPrice: 15.99, transferPrice: 13.49, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 11.99, renewPrice: 18.99, transferPrice: 13.99, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 20.00, renewPrice: 20.00, transferPrice: 20.00, sourceAggregator: 'NameTracker', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 8.00, renewPrice: 20.00, transferPrice: 14.00, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 14.99, renewPrice: 21.99, transferPrice: 15.99, sourceAggregator: 'NameTracker', whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 14.99, renewPrice: 22.99, transferPrice: 14.99, sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'networksolutions', regPrice: 14.99, renewPrice: 29.99, transferPrice: 19.99, sourceAggregator: 'TLD-List', whoisPrivacy: false, handlesRenewals: true },
    ],
    history: buildHistory(10.20, 12.10, 9.02, 12.80, 15.28, 10.91, {
      2022: 'Verisign raises .net wholesale +10% to $9.92',
      2024: 'Feb 2024: .net wholesale reaches $10.91',
    }),
  },
  {
    tld: '.org',
    category: 'Popular',
    registry: 'Public Interest Registry (PIR)',
    icannFee: 0.18,
    wholesale2026: 10.11,
    description: 'Non-profit, open-source, and foundation standard with price-cap removal history.',
    popular: true,
    quotes: [
      { registrarId: 'spaceship', regPrice: 3.44, renewPrice: 10.98, transferPrice: 10.48, promoNote: '1st-yr reg deal', sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 10.11, renewPrice: 10.11, transferPrice: 10.11, sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cosmotown', regPrice: 10.35, renewPrice: 10.35, transferPrice: 10.35, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 7.98, renewPrice: 11.84, transferPrice: 11.84, promoNote: '1st Yr Sale (At-Cost Renewal)', sourceAggregator: 'NameTracker', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 9.99, renewPrice: 11.49, transferPrice: 10.49, sourceAggregator: 'NameTracker', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 9.98, renewPrice: 15.98, transferPrice: 12.98, sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namesilo', regPrice: 10.79, renewPrice: 11.99, transferPrice: 10.79, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecom', regPrice: 8.99, renewPrice: 19.99, transferPrice: 13.99, sourceAggregator: 'NameTracker', whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'hover', regPrice: 14.99, renewPrice: 16.99, transferPrice: 14.99, sourceAggregator: 'NameTracker', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 14.00, renewPrice: 14.00, transferPrice: 14.00, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 9.95, renewPrice: 11.95, transferPrice: 11.25, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ovh', regPrice: 11.49, renewPrice: 14.99, transferPrice: 12.49, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 6.99, renewPrice: 17.99, transferPrice: 12.99, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 6.00, renewPrice: 20.00, transferPrice: 14.00, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 20.00, renewPrice: 20.00, transferPrice: 20.00, sourceAggregator: 'NameTracker', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 11.99, renewPrice: 21.99, transferPrice: 15.99, sourceAggregator: 'NameTracker', whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 9.99, renewPrice: 22.99, transferPrice: 14.99, sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'networksolutions', regPrice: 12.99, renewPrice: 29.99, transferPrice: 19.99, sourceAggregator: 'TLD-List', whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'sav', regPrice: 11.64, renewPrice: 13.74, transferPrice: 11.64, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(9.80, 11.50, 9.05, 9.70, 13.53, 10.11, {
      2019: 'ICANN removes price caps on .org registry contract',
      2020: 'ICANN rejects Ethos Capital acquisition of PIR',
    }),
  },
  {
    tld: '.xyz',
    category: 'Budget',
    registry: 'XYZ.COM LLC',
    icannFee: 0.18,
    wholesale2026: 10.00,
    description: 'Low-cost first-year registration; 6–9-digit numeric .xyz has flat low rates.',
    popular: true,
    quotes: [
      { registrarId: 'spaceship', regPrice: 1.88, renewPrice: 11.98, transferPrice: 10.48, promoCode: 'XYZ52', promoNote: 'Promo 1st year', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 1.29, renewPrice: 14.21, transferPrice: 14.21, promoNote: '1st Yr Sale (At-Cost Renewal)', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 2.49, renewPrice: 13.49, transferPrice: 11.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 2.00, renewPrice: 15.98, transferPrice: 12.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namesilo', regPrice: 2.29, renewPrice: 12.99, transferPrice: 11.49, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 10.18, renewPrice: 10.18, transferPrice: 10.18, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecom', regPrice: 2.99, renewPrice: 18.99, transferPrice: 13.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'hover', regPrice: 13.99, renewPrice: 14.99, transferPrice: 13.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'sav', regPrice: 1.97, renewPrice: 16.56, transferPrice: 14.03, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cosmotown', regPrice: 1.19, renewPrice: 14.59, transferPrice: 13.59, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 5.00, renewPrice: 17.00, transferPrice: 17.00, promoNote: 'Intro promo ($17 std)', sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 1.00, renewPrice: 13.30, transferPrice: 13.30, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ovh', regPrice: 2.99, renewPrice: 14.99, transferPrice: 11.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 1.99, renewPrice: 15.99, transferPrice: 12.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 1.00, renewPrice: 17.00, transferPrice: 14.00, promoNote: '$1 1st-yr promo', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 2.99, renewPrice: 19.99, transferPrice: 14.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 20.00, renewPrice: 20.00, transferPrice: 20.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 2.99, renewPrice: 21.99, transferPrice: 15.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'networksolutions', regPrice: 4.99, renewPrice: 24.99, transferPrice: 19.99, whoisPrivacy: false, handlesRenewals: true },
    ],
    history: buildHistory(1.49, 10.80, 8.00, 4.73, 13.95, 10.00, {
      2022: 'Web3 & numeric domain surge lifts renewal tiers',
    }),
  },
  {
    tld: '.si',
    category: 'Country',
    registry: 'ARNES (.si Registry)',
    icannFee: 0,
    wholesale2026: 9.00,
    description: 'Slovenia country extension popular for short brandable hacks and EU startups.',
    popular: false,
    quotes: [
      { registrarId: 'spaceship', regPrice: 6.48, renewPrice: 10.98, transferPrice: 10.48, promoCode: 'SIREGSPS26', promoNote: 'Active Spaceship deal', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 11.20, renewPrice: 12.80, transferPrice: 11.80, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 11.99, renewPrice: 14.99, transferPrice: 12.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 14.98, renewPrice: 18.98, transferPrice: 15.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namesilo', regPrice: 15.99, renewPrice: 17.99, transferPrice: 15.99, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(14.50, 15.90, 10.50, 12.13, 15.15, 9.00, {
      2025: 'Registrar promo campaigns drive sub-$7 first-year pricing',
    }),
  },
  {
    tld: '.fyi',
    category: 'Creative',
    registry: 'Identity Digital',
    icannFee: 0.18,
    wholesale2026: 18.00,
    description: 'Clean informational and tracker extension used by independent web utilities.',
    popular: false,
    quotes: [
      { registrarId: 'porkbun', regPrice: 18.42, renewPrice: 20.12, transferPrice: 18.42, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 18.68, renewPrice: 18.68, transferPrice: 18.68, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 16.98, renewPrice: 19.98, transferPrice: 18.48, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 17.99, renewPrice: 21.99, transferPrice: 19.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 5.98, renewPrice: 25.98, transferPrice: 22.98, promoNote: 'Promo 1st yr only', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namesilo', regPrice: 19.99, renewPrice: 21.99, transferPrice: 19.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hover', regPrice: 24.99, renewPrice: 26.99, transferPrice: 24.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 19.50, renewPrice: 19.50, transferPrice: 19.50, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 20.99, renewPrice: 21.99, transferPrice: 20.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 25.00, renewPrice: 25.00, transferPrice: 25.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 19.99, renewPrice: 29.99, transferPrice: 22.99, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(14.20, 18.40, 15.00, 17.58, 22.25, 18.00, {
      2023: 'Identity Digital wholesale increase across portfolio',
    }),
  },
  {
    tld: '.me',
    category: 'Country',
    registry: 'doMEn (.ME Registry)',
    icannFee: 0,
    wholesale2026: 14.00,
    description: 'Montenegro ccTLD embraced globally for personal portfolios and short links.',
    popular: true,
    quotes: [
      { registrarId: 'spaceship', regPrice: 6.88, renewPrice: 16.98, transferPrice: 14.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 7.45, renewPrice: 16.82, transferPrice: 15.20, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 7.99, renewPrice: 18.99, transferPrice: 16.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 6.98, renewPrice: 21.98, transferPrice: 18.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namesilo', regPrice: 8.99, renewPrice: 18.99, transferPrice: 16.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecom', regPrice: 9.99, renewPrice: 24.99, transferPrice: 19.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'hover', regPrice: 19.99, renewPrice: 22.99, transferPrice: 19.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 16.50, renewPrice: 17.50, transferPrice: 16.50, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 18.99, renewPrice: 19.99, transferPrice: 18.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ovh', regPrice: 8.99, renewPrice: 19.99, transferPrice: 16.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 5.00, renewPrice: 22.00, transferPrice: 18.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 7.99, renewPrice: 22.99, transferPrice: 17.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 11.99, renewPrice: 24.99, transferPrice: 19.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 9.99, renewPrice: 24.99, transferPrice: 19.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 25.00, renewPrice: 25.00, transferPrice: 25.00, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(6.99, 17.50, 12.00, 9.75, 20.25, 14.00),
  },
  {
    tld: '.tech',
    category: 'Tech & AI',
    registry: 'Radix',
    icannFee: 0.18,
    wholesale2026: 34.00,
    description: 'Deep promo discounts in year 1 with higher standard renewal pricing.',
    popular: false,
    quotes: [
      { registrarId: 'spaceship', regPrice: 4.88, renewPrice: 38.98, transferPrice: 34.98, promoNote: '8x renewal delta', sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 5.56, renewPrice: 40.91, transferPrice: 36.90, sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 5.99, renewPrice: 44.99, transferPrice: 38.99, sourceAggregator: 'NameTracker', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 4.98, renewPrice: 54.98, transferPrice: 44.98, promoCode: 'TECHNC', promoNote: 'Official .tech partner promo', sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 35.18, renewPrice: 35.18, transferPrice: 35.18, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 36.00, renewPrice: 36.00, transferPrice: 36.00, promoNote: 'Flat near-wholesale DNS rate', sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ovh', regPrice: 5.99, renewPrice: 41.99, transferPrice: 36.99, promoNote: 'Official .tech registrar promo', sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 5.99, renewPrice: 39.99, transferPrice: 36.99, promoNote: 'Official .tech partner rate', sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 9.99, renewPrice: 42.99, transferPrice: 38.99, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namesilo', regPrice: 6.99, renewPrice: 42.99, transferPrice: 38.99, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 45.00, renewPrice: 45.00, transferPrice: 45.00, promoNote: 'Flat reg & renew', sourceAggregator: 'NameTracker', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 5.00, renewPrice: 45.00, transferPrice: 39.00, promoNote: '9x renewal jump', sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 9.99, renewPrice: 49.99, transferPrice: 41.99, promoNote: 'Privacy extra ($8.99/yr)', sourceAggregator: 'NameTracker', whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 4.99, renewPrice: 59.99, transferPrice: 44.99, promoNote: '12x renewal jump', sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'networksolutions', regPrice: 14.99, renewPrice: 59.99, transferPrice: 49.99, promoNote: 'Official .tech partner', sourceAggregator: 'TLD-List', whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'namecom', regPrice: 6.14, renewPrice: 90.19, transferPrice: 76.69, sourceAggregator: 'TLDES', whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'hover', regPrice: 5.19, renewPrice: 64.19, transferPrice: 64.19, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'sav', regPrice: 8.52, renewPrice: 60.37, transferPrice: 51.16, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cosmotown', regPrice: 53.14, renewPrice: 53.14, transferPrice: 53.14, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(5.50, 34.00, 26.00, 10.60, 42.98, 34.00),
  },
  {
    tld: '.cloud',
    category: 'Tech & AI',
    registry: 'Aruba PEC',
    icannFee: 0.18,
    wholesale2026: 16.00,
    description: 'Infrastructure and distributed computing extension.',
    popular: false,
    quotes: [
      { registrarId: 'cloudflare', regPrice: 16.18, renewPrice: 16.18, transferPrice: 16.18, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 10.64, renewPrice: 18.88, transferPrice: 17.50, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 9.88, renewPrice: 17.98, transferPrice: 16.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 11.99, renewPrice: 19.99, transferPrice: 17.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 7.98, renewPrice: 24.98, transferPrice: 20.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 17.50, renewPrice: 17.50, transferPrice: 17.50, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 18.50, renewPrice: 19.99, transferPrice: 18.50, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ovh', regPrice: 7.99, renewPrice: 21.99, transferPrice: 18.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 8.99, renewPrice: 24.99, transferPrice: 19.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 7.00, renewPrice: 25.00, transferPrice: 20.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 9.99, renewPrice: 27.99, transferPrice: 21.99, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(9.50, 18.00, 14.00, 11.33, 19.60, 16.00),
  },
  {
    tld: '.sh',
    category: 'Tech & AI',
    registry: 'NIC.SH',
    icannFee: 0,
    wholesale2026: 34.00,
    description: 'CLI tools, shell utilities, and developer infrastructure.',
    popular: false,
    quotes: [
      { registrarId: 'porkbun', regPrice: 35.90, renewPrice: 37.90, transferPrice: 35.90, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 33.88, renewPrice: 36.98, transferPrice: 34.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 36.99, renewPrice: 39.99, transferPrice: 36.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 38.98, renewPrice: 46.98, transferPrice: 41.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecom', regPrice: 39.99, renewPrice: 54.99, transferPrice: 44.99, whoisPrivacy: false, handlesRenewals: true },
    ],
    history: buildHistory(31.00, 34.00, 28.00, 37.15, 43.37, 34.00),
  },
  {
    tld: '.gg',
    category: 'Creative',
    registry: 'Island Networks',
    icannFee: 0,
    wholesale2026: 46.00,
    description: 'Gaming, esports, and community platforms.',
    popular: false,
    quotes: [
      { registrarId: 'porkbun', regPrice: 48.80, renewPrice: 50.80, transferPrice: 48.80, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 46.98, renewPrice: 49.98, transferPrice: 47.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 49.99, renewPrice: 54.99, transferPrice: 51.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 56.98, renewPrice: 64.98, transferPrice: 59.98, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(42.00, 46.00, 38.00, 50.69, 55.19, 46.00),
  },
  {
    tld: '.so',
    category: 'Country',
    registry: 'SONIC (.SO)',
    icannFee: 0,
    wholesale2026: 44.00,
    description: 'Minimalist 2-letter extension popularized by SaaS workspaces.',
    popular: false,
    quotes: [
      { registrarId: 'porkbun', regPrice: 45.90, renewPrice: 48.90, transferPrice: 45.90, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 44.48, renewPrice: 47.48, transferPrice: 45.48, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 47.99, renewPrice: 51.99, transferPrice: 48.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 49.98, renewPrice: 58.98, transferPrice: 52.98, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(39.00, 42.00, 35.00, 47.09, 51.84, 44.00),
  },
  {
    tld: '.cc',
    category: 'Budget',
    registry: 'Verisign',
    icannFee: 0,
    wholesale2026: 8.50,
    description: 'Short 2-letter extension managed by Verisign with steady pricing.',
    popular: false,
    quotes: [
      { registrarId: 'cloudflare', regPrice: 8.50, renewPrice: 8.50, transferPrice: 8.50, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 9.28, renewPrice: 9.28, transferPrice: 9.28, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 8.88, renewPrice: 9.48, transferPrice: 8.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 9.49, renewPrice: 10.49, transferPrice: 9.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 9.98, renewPrice: 12.98, transferPrice: 10.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 10.50, renewPrice: 10.50, transferPrice: 10.50, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 11.50, renewPrice: 11.50, transferPrice: 11.50, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ovh', regPrice: 9.49, renewPrice: 11.49, transferPrice: 10.49, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 4.99, renewPrice: 19.99, transferPrice: 14.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 20.00, renewPrice: 20.00, transferPrice: 20.00, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(9.50, 11.20, 8.00, 9.23, 10.15, 8.50),
  },
  {
    tld: '.us',
    category: 'Country',
    registry: 'GoDaddy Registry (.US)',
    icannFee: 0,
    wholesale2026: 7.50,
    description: 'United States ccTLD (requires US nexus; WHOIS privacy restricted by policy).',
    popular: false,
    quotes: [
      { registrarId: 'spaceship', regPrice: 3.48, renewPrice: 8.98, transferPrice: 7.98, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 4.18, renewPrice: 9.48, transferPrice: 8.48, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 7.80, renewPrice: 7.80, transferPrice: 7.80, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 4.99, renewPrice: 10.99, transferPrice: 9.49, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 4.98, renewPrice: 12.98, transferPrice: 10.98, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 2.00, renewPrice: 15.00, transferPrice: 12.00, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 4.99, renewPrice: 14.99, transferPrice: 11.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 8.99, renewPrice: 14.99, transferPrice: 11.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 4.99, renewPrice: 21.99, transferPrice: 14.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 20.00, renewPrice: 20.00, transferPrice: 20.00, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'networksolutions', regPrice: 11.99, renewPrice: 24.99, transferPrice: 17.99, whoisPrivacy: false, handlesRenewals: true },
    ],
    history: buildHistory(4.90, 9.10, 6.80, 5.09, 10.05, 7.50),
  },
  {
    tld: '.uk',
    category: 'Country',
    registry: 'Nominet',
    icannFee: 0,
    wholesale2026: 5.50,
    description: 'United Kingdom primary extension with ultra-low wholesale fees.',
    popular: false,
    quotes: [
      { registrarId: 'cloudflare', regPrice: 5.65, renewPrice: 5.65, transferPrice: 5.65, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 6.18, renewPrice: 6.18, transferPrice: 6.18, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 5.88, renewPrice: 6.28, transferPrice: 5.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 6.49, renewPrice: 7.49, transferPrice: 6.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 6.98, renewPrice: 8.98, transferPrice: 7.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ovh', regPrice: 5.99, renewPrice: 7.99, transferPrice: 6.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 5.99, renewPrice: 10.99, transferPrice: 8.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 1.00, renewPrice: 12.00, transferPrice: 9.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 4.99, renewPrice: 14.99, transferPrice: 11.99, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(5.90, 6.80, 4.90, 6.24, 6.92, 5.50),
  },
  {
    tld: '.de',
    category: 'Country',
    registry: 'DENIC',
    icannFee: 0,
    wholesale2026: 4.80,
    description: 'Germany ccTLD — one of the largest and lowest-cost extensions globally.',
    popular: false,
    quotes: [
      { registrarId: 'spaceship', regPrice: 5.28, renewPrice: 5.98, transferPrice: 5.48, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 5.95, renewPrice: 6.35, transferPrice: 5.95, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 6.49, renewPrice: 7.49, transferPrice: 6.49, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 7.98, renewPrice: 9.98, transferPrice: 8.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ovh', regPrice: 5.49, renewPrice: 7.49, transferPrice: 6.49, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 1.00, renewPrice: 12.00, transferPrice: 9.00, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(5.60, 6.40, 4.50, 6.43, 7.45, 4.80),
  },
  {
    tld: '.design',
    category: 'Creative',
    registry: 'GoDaddy Registry',
    icannFee: 0.18,
    wholesale2026: 32.00,
    description: 'Portfolio and agency branding extension with deep year-1 discounts.',
    popular: false,
    quotes: [
      { registrarId: 'porkbun', regPrice: 8.92, renewPrice: 36.12, transferPrice: 34.12, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 7.88, renewPrice: 34.98, transferPrice: 32.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 32.18, renewPrice: 32.18, transferPrice: 32.18, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 9.98, renewPrice: 44.98, transferPrice: 38.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 14.99, renewPrice: 37.99, transferPrice: 35.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 40.00, renewPrice: 40.00, transferPrice: 40.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 9.99, renewPrice: 49.99, transferPrice: 39.99, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(9.00, 32.00, 26.00, 14.74, 37.07, 32.00),
  },
  {
    tld: '.studio',
    category: 'Creative',
    registry: 'Identity Digital',
    icannFee: 0.18,
    wholesale2026: 22.00,
    description: 'Creative agencies, indie software studios, and media producers.',
    popular: false,
    quotes: [
      { registrarId: 'porkbun', regPrice: 12.64, renewPrice: 24.80, transferPrice: 23.40, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 22.18, renewPrice: 22.18, transferPrice: 22.18, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 11.48, renewPrice: 23.98, transferPrice: 22.48, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 11.98, renewPrice: 29.98, transferPrice: 25.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 16.99, renewPrice: 25.99, transferPrice: 24.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 30.00, renewPrice: 30.00, transferPrice: 30.00, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(12.00, 22.50, 18.00, 14.57, 25.24, 22.00),
  },
  {
    tld: '.tools',
    category: 'Creative',
    registry: 'Identity Digital',
    icannFee: 0.18,
    wholesale2026: 24.00,
    description: 'Utilities, calculators, developer kits, and productivity SaaS.',
    popular: false,
    quotes: [
      { registrarId: 'porkbun', regPrice: 24.90, renewPrice: 26.90, transferPrice: 25.90, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 24.18, renewPrice: 24.18, transferPrice: 24.18, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 23.48, renewPrice: 25.98, transferPrice: 24.48, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 26.98, renewPrice: 32.98, transferPrice: 28.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 30.00, renewPrice: 30.00, transferPrice: 30.00, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(21.00, 24.00, 19.50, 24.89, 27.51, 24.00),
  },
  {
    tld: '.info',
    category: 'Budget',
    registry: 'Identity Digital',
    icannFee: 0.18,
    wholesale2026: 16.50,
    description: 'Long-running generic extension; inexpensive year-1 promos, mid-tier renewals.',
    popular: false,
    quotes: [
      { registrarId: 'spaceship', regPrice: 3.48, renewPrice: 17.98, transferPrice: 16.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 3.92, renewPrice: 18.42, transferPrice: 17.42, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 16.68, renewPrice: 16.68, transferPrice: 16.68, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 3.98, renewPrice: 22.98, transferPrice: 19.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namesilo', regPrice: 4.49, renewPrice: 19.99, transferPrice: 18.49, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 3.99, renewPrice: 21.99, transferPrice: 18.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 4.99, renewPrice: 23.99, transferPrice: 19.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 4.99, renewPrice: 24.99, transferPrice: 19.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'networksolutions', regPrice: 9.99, renewPrice: 29.99, transferPrice: 22.99, whoisPrivacy: false, handlesRenewals: true },
    ],
    history: buildHistory(3.99, 14.50, 11.50, 6.51, 19.21, 16.50),
  },
  {
    tld: '.biz',
    category: 'Budget',
    registry: 'GoDaddy Registry',
    icannFee: 0.18,
    wholesale2026: 15.00,
    description: 'Established small-business extension with promo first-year offers.',
    popular: false,
    quotes: [
      { registrarId: 'spaceship', regPrice: 3.98, renewPrice: 16.48, transferPrice: 15.48, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 4.82, renewPrice: 16.92, transferPrice: 15.92, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 15.18, renewPrice: 15.18, transferPrice: 15.18, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 4.98, renewPrice: 19.98, transferPrice: 17.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 5.99, renewPrice: 24.99, transferPrice: 19.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'networksolutions', regPrice: 11.99, renewPrice: 29.99, transferPrice: 22.99, whoisPrivacy: false, handlesRenewals: true },
    ],
    history: buildHistory(4.50, 14.20, 11.20, 7.24, 17.14, 15.00),
  },
  {
    tld: '.online',
    category: 'Popular',
    registry: 'Radix',
    icannFee: 0.18,
    wholesale2026: 22.00,
    description: 'High-volume generic web presence extension with aggressive year-1 discounts.',
    popular: true,
    quotes: [
      { registrarId: 'ionos', regPrice: 0.99, renewPrice: 35.00, transferPrice: 28.00, promoNote: 'Intro 1st yr · High renewal', sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 1.99, renewPrice: 29.99, transferPrice: 25.99, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 2.18, renewPrice: 24.98, transferPrice: 22.98, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 2.98, renewPrice: 34.98, transferPrice: 28.98, sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 3.12, renewPrice: 26.82, transferPrice: 24.82, sourceAggregator: 'DomNest', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ovh', regPrice: 2.99, renewPrice: 28.99, transferPrice: 24.99, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 22.18, renewPrice: 22.18, transferPrice: 22.18, promoNote: 'Lowest flat renewal', sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 23.50, renewPrice: 23.50, transferPrice: 23.50, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 5.99, renewPrice: 27.99, transferPrice: 25.99, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 4.99, renewPrice: 34.99, transferPrice: 28.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 2.99, renewPrice: 39.99, transferPrice: 29.99, sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 30.00, renewPrice: 30.00, transferPrice: 30.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'networksolutions', regPrice: 9.99, renewPrice: 44.99, transferPrice: 34.99, whoisPrivacy: false, handlesRenewals: true },
    ],
    history: buildHistory(2.99, 24.50, 18.00, 7.60, 30.40, 22.00, {
      2022: 'Radix tiered wholesale standardization',
    }),
  },
  {
    tld: '.store',
    category: 'Popular',
    registry: 'Radix',
    icannFee: 0.18,
    wholesale2026: 35.00,
    description: 'Dedicated e-commerce storefront domain favored by retail and DTC brands.',
    popular: true,
    quotes: [
      { registrarId: 'hostinger', regPrice: 1.99, renewPrice: 42.99, transferPrice: 37.99, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 1.00, renewPrice: 48.00, transferPrice: 41.00, promoNote: 'Intro 1st-yr discount', sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 2.48, renewPrice: 38.98, transferPrice: 35.98, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 3.16, renewPrice: 41.80, transferPrice: 37.80, sourceAggregator: 'DomNest', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 2.98, renewPrice: 52.98, transferPrice: 44.98, sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ovh', regPrice: 3.99, renewPrice: 43.99, transferPrice: 38.99, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 35.18, renewPrice: 35.18, transferPrice: 35.18, sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 36.50, renewPrice: 36.50, transferPrice: 36.50, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 6.99, renewPrice: 43.99, transferPrice: 39.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 4.99, renewPrice: 51.99, transferPrice: 43.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 2.99, renewPrice: 59.99, transferPrice: 44.99, sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 45.00, renewPrice: 45.00, transferPrice: 45.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'networksolutions', regPrice: 9.99, renewPrice: 64.99, transferPrice: 49.99, whoisPrivacy: false, handlesRenewals: true },
    ],
    history: buildHistory(4.99, 36.00, 28.00, 9.48, 46.60, 35.00),
  },
  {
    tld: '.shop',
    category: 'Popular',
    registry: 'GMO Registry',
    icannFee: 0.18,
    wholesale2026: 24.00,
    description: 'Global retail and commerce extension operated by GMO Registry.',
    popular: true,
    quotes: [
      { registrarId: 'hostinger', regPrice: 1.99, renewPrice: 31.99, transferPrice: 26.99, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 1.00, renewPrice: 35.00, transferPrice: 29.00, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 1.88, renewPrice: 27.98, transferPrice: 25.48, sourceAggregator: 'TLDES', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 2.04, renewPrice: 28.40, transferPrice: 25.90, sourceAggregator: 'DomNest', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 2.28, renewPrice: 36.98, transferPrice: 29.98, sourceAggregator: 'TLD-List', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 25.50, renewPrice: 25.50, transferPrice: 25.50, sourceAggregator: 'DomComp', whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 4.99, renewPrice: 29.99, transferPrice: 26.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 3.99, renewPrice: 36.99, transferPrice: 29.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 2.99, renewPrice: 39.99, transferPrice: 29.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 30.00, renewPrice: 30.00, transferPrice: 30.00, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(3.50, 26.00, 20.00, 7.66, 32.28, 24.00),
  },
  {
    tld: '.site',
    category: 'Budget',
    registry: 'Radix',
    icannFee: 0.18,
    wholesale2026: 18.00,
    description: 'All-purpose website TLD with steep year-1 promo offers across retail registrars.',
    popular: false,
    quotes: [
      { registrarId: 'ionos', regPrice: 1.00, renewPrice: 30.00, transferPrice: 23.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 1.99, renewPrice: 24.99, transferPrice: 20.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 1.88, renewPrice: 20.98, transferPrice: 18.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 2.04, renewPrice: 21.84, transferPrice: 19.84, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 2.28, renewPrice: 28.98, transferPrice: 23.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 18.18, renewPrice: 18.18, transferPrice: 18.18, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 19.50, renewPrice: 19.50, transferPrice: 19.50, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ovh', regPrice: 2.99, renewPrice: 23.99, transferPrice: 19.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 3.99, renewPrice: 29.99, transferPrice: 23.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 2.99, renewPrice: 34.99, transferPrice: 24.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'networksolutions', regPrice: 7.99, renewPrice: 39.99, transferPrice: 29.99, whoisPrivacy: false, handlesRenewals: true },
    ],
    history: buildHistory(1.99, 19.50, 15.00, 4.98, 26.68, 18.00),
  },
  {
    tld: '.pro',
    category: 'Popular',
    registry: 'Identity Digital',
    icannFee: 0.18,
    wholesale2026: 14.00,
    description: 'Professional credentials, independent consultants, and specialized tools.',
    popular: false,
    quotes: [
      { registrarId: 'spaceship', regPrice: 2.88, renewPrice: 15.98, transferPrice: 14.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 3.16, renewPrice: 16.42, transferPrice: 15.42, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 14.18, renewPrice: 14.18, transferPrice: 14.18, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 15.50, renewPrice: 15.50, transferPrice: 15.50, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 6.99, renewPrice: 16.99, transferPrice: 15.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 3.98, renewPrice: 22.98, transferPrice: 18.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 3.99, renewPrice: 21.99, transferPrice: 17.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 2.00, renewPrice: 24.00, transferPrice: 18.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 4.99, renewPrice: 27.99, transferPrice: 19.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 20.00, renewPrice: 20.00, transferPrice: 20.00, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(4.50, 16.00, 12.00, 5.77, 19.60, 14.00),
  },
  {
    tld: '.live',
    category: 'Creative',
    registry: 'Identity Digital',
    icannFee: 0.18,
    wholesale2026: 18.00,
    description: 'Livestreams, media broadcasts, interactive events, and real-time feeds.',
    popular: false,
    quotes: [
      { registrarId: 'spaceship', regPrice: 3.88, renewPrice: 19.98, transferPrice: 18.48, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 4.24, renewPrice: 20.80, transferPrice: 19.40, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 18.18, renewPrice: 18.18, transferPrice: 18.18, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 19.50, renewPrice: 19.50, transferPrice: 19.50, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 4.98, renewPrice: 26.98, transferPrice: 22.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 4.99, renewPrice: 25.99, transferPrice: 21.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 5.99, renewPrice: 27.99, transferPrice: 22.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 4.99, renewPrice: 29.99, transferPrice: 22.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 25.00, renewPrice: 25.00, transferPrice: 25.00, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(4.99, 20.00, 16.00, 8.08, 23.82, 18.00),
  },
  {
    tld: '.club',
    category: 'Creative',
    registry: 'GoDaddy Registry',
    icannFee: 0.18,
    wholesale2026: 12.00,
    description: 'Memberships, creator communities, and fan organizations.',
    popular: false,
    quotes: [
      { registrarId: 'spaceship', regPrice: 3.48, renewPrice: 13.48, transferPrice: 12.48, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 4.18, renewPrice: 13.84, transferPrice: 12.84, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 12.18, renewPrice: 12.18, transferPrice: 12.18, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 4.98, renewPrice: 17.98, transferPrice: 14.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 2.00, renewPrice: 18.00, transferPrice: 14.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 4.99, renewPrice: 18.99, transferPrice: 15.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 3.99, renewPrice: 21.99, transferPrice: 16.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 20.00, renewPrice: 20.00, transferPrice: 20.00, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(3.99, 14.50, 10.50, 6.97, 17.05, 12.00),
  },
  {
    tld: '.tv',
    category: 'Creative',
    registry: 'GoDaddy Registry (.TV)',
    icannFee: 0,
    wholesale2026: 26.00,
    description: 'Streaming video, broadcast media, and entertainment channels.',
    popular: false,
    quotes: [
      { registrarId: 'spaceship', regPrice: 24.98, renewPrice: 27.98, transferPrice: 26.48, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 25.80, renewPrice: 28.40, transferPrice: 26.80, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 26.00, renewPrice: 26.00, transferPrice: 26.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 26.99, renewPrice: 29.99, transferPrice: 27.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 28.00, renewPrice: 28.00, transferPrice: 28.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 28.99, renewPrice: 29.99, transferPrice: 28.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 29.98, renewPrice: 36.98, transferPrice: 32.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 29.99, renewPrice: 44.99, transferPrice: 34.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 35.00, renewPrice: 35.00, transferPrice: 35.00, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(24.00, 29.00, 22.00, 28.41, 31.93, 26.00, {
      2022: 'GoDaddy Registry takes over .tv operations from Verisign',
    }),
  },
  {
    tld: '.ca',
    category: 'Country',
    registry: 'CIRA (.CA Registry)',
    icannFee: 0,
    wholesale2026: 9.00,
    description: 'Canada ccTLD requiring Canadian presence; flat low renewals across major registrars.',
    popular: false,
    quotes: [
      { registrarId: 'cloudflare', regPrice: 9.20, renewPrice: 9.20, transferPrice: 9.20, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 8.88, renewPrice: 9.98, transferPrice: 9.48, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 9.48, renewPrice: 10.48, transferPrice: 9.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 9.99, renewPrice: 11.49, transferPrice: 10.49, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 10.98, renewPrice: 13.98, transferPrice: 11.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 2.00, renewPrice: 15.00, transferPrice: 12.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 9.99, renewPrice: 14.99, transferPrice: 11.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 9.99, renewPrice: 21.99, transferPrice: 14.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 20.00, renewPrice: 20.00, transferPrice: 20.00, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(9.80, 12.40, 8.20, 8.94, 14.12, 9.00),
  },
  {
    tld: '.eu',
    category: 'Country',
    registry: 'EURid',
    icannFee: 0,
    wholesale2026: 5.50,
    description: 'European Union cross-border domain popular with EU businesses and organizations.',
    popular: false,
    quotes: [
      { registrarId: 'ovh', regPrice: 5.49, renewPrice: 7.49, transferPrice: 6.49, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 5.88, renewPrice: 6.98, transferPrice: 6.48, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 6.42, renewPrice: 7.42, transferPrice: 6.92, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 6.99, renewPrice: 8.49, transferPrice: 7.49, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 7.98, renewPrice: 9.98, transferPrice: 8.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 1.00, renewPrice: 12.00, transferPrice: 9.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 4.99, renewPrice: 10.99, transferPrice: 8.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 4.99, renewPrice: 15.99, transferPrice: 11.99, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(6.20, 8.10, 4.80, 5.46, 9.92, 5.50),
  },
  {
    tld: '.in',
    category: 'Country',
    registry: 'NIXI (.IN Registry)',
    icannFee: 0,
    wholesale2026: 6.50,
    description: 'India country extension widely adopted for consumer apps and regional startups.',
    popular: false,
    quotes: [
      { registrarId: 'spaceship', regPrice: 5.48, renewPrice: 7.98, transferPrice: 6.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 6.18, renewPrice: 8.48, transferPrice: 7.48, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 6.99, renewPrice: 9.49, transferPrice: 8.49, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 6.98, renewPrice: 10.98, transferPrice: 8.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 4.99, renewPrice: 11.99, transferPrice: 9.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ovh', regPrice: 6.49, renewPrice: 9.99, transferPrice: 8.49, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 4.99, renewPrice: 14.99, transferPrice: 10.99, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(5.50, 8.80, 5.50, 6.01, 10.56, 6.50),
  },
  {
    tld: '.agency',
    category: 'Creative',
    registry: 'Identity Digital',
    icannFee: 0.18,
    wholesale2026: 18.00,
    description: 'Consultancies, creative shops, marketing firms, and talent agencies.',
    popular: false,
    quotes: [
      { registrarId: 'porkbun', regPrice: 18.42, renewPrice: 20.42, transferPrice: 19.42, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 18.18, renewPrice: 18.18, transferPrice: 18.18, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 16.98, renewPrice: 19.98, transferPrice: 18.48, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 19.99, renewPrice: 21.99, transferPrice: 20.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 6.98, renewPrice: 26.98, transferPrice: 22.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 9.99, renewPrice: 27.99, transferPrice: 23.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 25.00, renewPrice: 25.00, transferPrice: 25.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 9.99, renewPrice: 29.99, transferPrice: 24.99, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(15.50, 19.80, 15.00, 15.69, 23.82, 18.00),
  },
  {
    tld: '.digital',
    category: 'Tech & AI',
    registry: 'Identity Digital',
    icannFee: 0.18,
    wholesale2026: 22.00,
    description: 'Software products, digital studios, and technology consultancies.',
    popular: false,
    quotes: [
      { registrarId: 'spaceship', regPrice: 4.88, renewPrice: 23.98, transferPrice: 22.48, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 5.42, renewPrice: 24.82, transferPrice: 23.42, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 22.18, renewPrice: 22.18, transferPrice: 22.18, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 14.99, renewPrice: 25.99, transferPrice: 23.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 5.98, renewPrice: 31.98, transferPrice: 27.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 5.99, renewPrice: 29.99, transferPrice: 25.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 4.00, renewPrice: 32.00, transferPrice: 27.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 6.99, renewPrice: 36.99, transferPrice: 29.99, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(7.50, 23.50, 19.00, 8.80, 28.49, 22.00),
  },
  {
    tld: '.space',
    category: 'Budget',
    registry: 'Radix',
    icannFee: 0.18,
    wholesale2026: 16.00,
    description: 'Low entry-cost workspace, creator, and community domain.',
    popular: false,
    quotes: [
      { registrarId: 'ionos', regPrice: 1.00, renewPrice: 24.00, transferPrice: 19.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 1.99, renewPrice: 21.99, transferPrice: 18.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 1.88, renewPrice: 17.98, transferPrice: 16.48, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 2.04, renewPrice: 18.42, transferPrice: 16.92, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 16.18, renewPrice: 16.18, transferPrice: 16.18, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 2.28, renewPrice: 24.98, transferPrice: 20.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 2.99, renewPrice: 29.99, transferPrice: 22.99, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(1.99, 16.50, 13.00, 4.05, 21.93, 16.00),
  },
  {
    tld: '.blog',
    category: 'Creative',
    registry: 'Knock Knock WHOIS There (Automattic)',
    icannFee: 0.18,
    wholesale2026: 22.00,
    description: 'Editorial publishing, newsletters, and independent engineering blogs.',
    popular: false,
    quotes: [
      { registrarId: 'spaceship', regPrice: 3.88, renewPrice: 24.98, transferPrice: 22.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'porkbun', regPrice: 4.42, renewPrice: 25.80, transferPrice: 23.80, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'cloudflare', regPrice: 22.18, renewPrice: 22.18, transferPrice: 22.18, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 4.98, renewPrice: 31.98, transferPrice: 27.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'hostinger', regPrice: 4.99, renewPrice: 29.99, transferPrice: 25.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'ionos', regPrice: 3.00, renewPrice: 32.00, transferPrice: 27.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'domaincom', regPrice: 5.99, renewPrice: 31.99, transferPrice: 26.99, whoisPrivacy: false, handlesRenewals: true },
      { registrarId: 'squarespace', regPrice: 30.00, renewPrice: 30.00, transferPrice: 30.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 4.99, renewPrice: 34.99, transferPrice: 27.99, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(5.50, 24.00, 19.00, 8.27, 29.32, 22.00),
  },
  {
    tld: '.bot',
    category: 'Tech & AI',
    registry: 'Amazon Registry',
    icannFee: 0.18,
    wholesale2026: 52.00,
    description: 'Autonomous agents, conversational AI assistants, and developer bots.',
    popular: false,
    quotes: [
      { registrarId: 'porkbun', regPrice: 54.40, renewPrice: 56.40, transferPrice: 54.40, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'spaceship', regPrice: 52.98, renewPrice: 54.98, transferPrice: 53.48, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'dynadot', regPrice: 55.99, renewPrice: 58.99, transferPrice: 56.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'atom', regPrice: 56.99, renewPrice: 58.99, transferPrice: 56.99, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'unstoppable', regPrice: 55.00, renewPrice: 55.00, transferPrice: 55.00, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'namecheap', regPrice: 58.98, renewPrice: 64.98, transferPrice: 60.98, whoisPrivacy: true, handlesRenewals: true },
      { registrarId: 'godaddy', regPrice: 59.99, renewPrice: 69.99, transferPrice: 62.99, whoisPrivacy: true, handlesRenewals: true },
    ],
    history: buildHistory(49.00, 52.00, 44.00, 56.33, 59.90, 52.00, {
      2023: 'Amazon opens .bot to general public registration',
    }),
  },
];

export const TLD_DATA: TldRecord[] = RAW_TLDS;
export const TLD_MAP: Record<string, TldRecord> = Object.fromEntries(
  TLD_DATA.map((item) => [item.tld, item])
);

export function getCheapestFromQuotes(
  quotes: RegistrarTldQuote[],
  type: 'reg' | 'renew' | 'transfer'
): RegistrarTldQuote {
  return [...quotes].sort((a, b) => {
    const valA = type === 'reg' ? a.regPrice : type === 'renew' ? a.renewPrice : a.transferPrice;
    const valB = type === 'reg' ? b.regPrice : type === 'renew' ? b.renewPrice : b.transferPrice;
    return valA - valB;
  })[0];
}

export function getCheapestQuote(
  record: TldRecord,
  type: 'reg' | 'renew' | 'transfer'
): RegistrarTldQuote {
  return getCheapestFromQuotes(record.quotes, type);
}

export function mergeLiveQuotes(
  baseQuotes: RegistrarTldQuote[],
  liveQuotes?: LiveRegistrarQuote[],
  aiQuotes?: LiveRegistrarQuote[]
): RegistrarTldQuote[] {
  const byId = new Map<string, RegistrarTldQuote>();
  for (const quote of baseQuotes) {
    byId.set(quote.registrarId, {
      ...quote,
      liveSourceType: 'baseline',
    });
  }
  if (liveQuotes && liveQuotes.length > 0) {
    for (const live of liveQuotes) {
      if (!REGISTRAR_MAP[live.registrarId]) continue;
      const existing = byId.get(live.registrarId);
      byId.set(live.registrarId, {
        registrarId: live.registrarId,
        regPrice: live.regPrice,
        renewPrice: live.renewPrice,
        transferPrice: live.transferPrice,
        promoCode: live.promoCode,
        promoNote: live.promoNote ?? existing?.promoNote,
        sourceAggregator: live.sourceType === 'direct' ? 'NameTracker' : 'TLDES',
        whoisPrivacy: live.whoisPrivacy,
        handlesRenewals: true,
        liveSourceType: live.sourceType,
        liveSourceLabel: live.sourceLabel,
        liveSourceUrl: live.sourceUrl,
      });
    }
  }
  if (aiQuotes && aiQuotes.length > 0) {
    for (const ai of aiQuotes) {
      if (!REGISTRAR_MAP[ai.registrarId]) continue;
      const existing = byId.get(ai.registrarId);
      // Keep verified direct HTTP sticker prices untouched; enrich coupons or update non-direct/missing quotes
      if (existing && existing.liveSourceType === 'direct') {
        if (!existing.promoCode && ai.promoCode) {
          byId.set(ai.registrarId, {
            ...existing,
            promoCode: ai.promoCode,
            promoNote: ai.promoNote ?? existing.promoNote,
          });
        }
        continue;
      }
      byId.set(ai.registrarId, {
        registrarId: ai.registrarId,
        regPrice: ai.regPrice,
        renewPrice: ai.renewPrice,
        transferPrice: ai.transferPrice,
        promoCode: ai.promoCode ?? existing?.promoCode,
        promoNote: ai.promoNote ?? existing?.promoNote,
        sourceAggregator: existing?.sourceAggregator ?? 'NameTracker',
        whoisPrivacy: ai.whoisPrivacy,
        handlesRenewals: true,
        liveSourceType: 'ai',
        liveSourceLabel: ai.sourceLabel,
        liveSourceUrl: ai.sourceUrl,
      });
    }
  }
  return Array.from(byId.values());
}

export function getTcoForQuote(quote: RegistrarTldQuote, years: number): number {
  if (years <= 1) return quote.regPrice;
  return Number((quote.regPrice + quote.renewPrice * (years - 1)).toFixed(2));
}

export function getTransferTcoForQuote(quote: RegistrarTldQuote, years: number): number {
  if (years <= 1) return quote.transferPrice;
  return Number((quote.transferPrice + quote.renewPrice * (years - 1)).toFixed(2));
}

export function getBestTcoFromQuotes(quotes: RegistrarTldQuote[], years: number): {
  quote: RegistrarTldQuote;
  tco: number;
} {
  let best = quotes[0];
  let bestVal = getTcoForQuote(best, years);
  for (const quote of quotes) {
    const val = getTcoForQuote(quote, years);
    if (val < bestVal) {
      best = quote;
      bestVal = val;
    }
  }
  return { quote: best, tco: bestVal };
}

export function getBestTcoQuote(record: TldRecord, years: number): {
  quote: RegistrarTldQuote;
  tco: number;
} {
  return getBestTcoFromQuotes(record.quotes, years);
}

export function getHistoricalRenewalChangePct(record: TldRecord): number {
  const first = record.history[0];
  const last = record.history[record.history.length - 1];
  if (!first || !last || first.avgRenew === 0) return 0;
  return Number((((last.avgRenew - first.avgRenew) / first.avgRenew) * 100).toFixed(1));
}
