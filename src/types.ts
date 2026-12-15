export interface DomainAvailabilityItem {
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

export interface DomainSearchResponse {
  label: string;
  primaryDomain: string;
  primaryTld: string;
  checkedAt: string;
  results: DomainAvailabilityItem[];
}

export interface LiveRegistrarQuote {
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
  quotes: LiveRegistrarQuote[];
}

export interface AiGroundingSource {
  title: string;
  uri: string;
}

export type AiTaskType = 'fast_summary' | 'deep_analysis';
export type AiRoutingMode = 'smart' | 'preferred';
export type AiBillingTier = 'FREE_TIER' | 'TRIAL_CREDITS';

export interface AiProviderMetadata {
  timestamp: string;
  app: string;
  ok?: boolean;
  providerName: string;
  routedModel: string;
  billingTier: AiBillingTier;
  creditBurnAlert: boolean;
  fallbackStep: number;
  cacheStatus: string;
  latencyMs: number;
  logId: string | null;
  httpStatus?: number | null;
  error?: string | null;
  cloudflareNotConfigured?: boolean;
}

export interface AiLivePricesResponse {
  domain: string;
  tld: string;
  taskType?: AiTaskType;
  model: string;
  fetchedAt: string;
  cached: boolean;
  summary: string;
  valuationNote?: string;
  isPremiumWarning: boolean;
  quotes: LiveRegistrarQuote[];
  groundingSources: AiGroundingSource[];
  webSearchQueries: string[];
  aiMeta?: AiProviderMetadata;
  registrarsCheckedCount?: number;
}

export interface WatchlistItem {
  id: string;
  domain: string;
  tld: string;
  targetMaxRegPrice: number;
  targetMaxRenewPrice: number;
  notifyOnDrop: boolean;
  notifyOnPriceDrop: boolean;
  lastStatus: 'available' | 'registered' | 'unknown';
  lastCheckedAt: string;
  lastRegistrar?: string;
  lastExpiresAt?: string;
  addedAt: string;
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
