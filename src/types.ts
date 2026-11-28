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
