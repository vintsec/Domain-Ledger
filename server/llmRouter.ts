export type LlmTaskType = 'fast_summary' | 'deep_analysis';
export type LlmRoutingMode = 'smart' | 'preferred';
export type AiBillingTier = 'FREE_TIER' | 'TRIAL_CREDITS';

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
}

export interface LlmAttemptLog {
  provider: string;
  model: string;
  billingTier: AiBillingTier;
  status: string;
  latencyMs: number;
}

export interface AiProviderLogEntry {
  timestamp: string;
  app: string;
  providerName: string;
  routedModel: string;
  billingTier: AiBillingTier;
  creditBurnAlert: boolean;
  fallbackStep: number;
  cacheStatus: string;
  latencyMs: number;
  logId: string | null;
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

const APP_NAME = 'DomainLedger';
const GATEWAY_TIMEOUT_MS = 15000;
const MAX_STORED_LOGS = 50;

const aiProviderLogs: AiProviderLogEntry[] = [];

interface TaskParams {
  maxTokens: number;
  temperature: number;
}

interface CloudflareByokConfig {
  accountId: string;
  gatewayId: string;
  apiToken: string;
}

interface FallbackProviderSpec {
  stepNumber: number;
  providerName: string;
  billingTier: AiBillingTier;
  pathSuffix: string;
  model: string;
  tierMetadata: string;
}

const FALLBACK_CHAIN: readonly FallbackProviderSpec[] = [
  {
    stepNumber: 1,
    providerName: 'Groq',
    billingTier: 'FREE_TIER',
    pathSuffix: 'groq/openai/v1/chat/completions',
    model: 'llama-3.3-70b-versatile',
    tierMetadata: 'fallback-1-groq-free',
  },
  {
    stepNumber: 2,
    providerName: 'Mistral',
    billingTier: 'FREE_TIER',
    pathSuffix: 'mistral/v1/chat/completions',
    model: 'mistral-small-latest',
    tierMetadata: 'fallback-2-mistral-free',
  },
  {
    stepNumber: 3,
    providerName: 'OpenRouter',
    billingTier: 'FREE_TIER',
    pathSuffix: 'openrouter/v1/chat/completions',
    model: 'openrouter/free',
    tierMetadata: 'fallback-3-openrouter-free',
  },
  {
    stepNumber: 4,
    providerName: 'Synap402',
    billingTier: 'FREE_TIER',
    pathSuffix: 'custom-synap402/v1/chat/completions',
    model: 'qwen3-coder-30b',
    tierMetadata: 'fallback-4-synap402-free',
  },
  {
    stepNumber: 5,
    providerName: 'NVIDIA NIM',
    billingTier: 'TRIAL_CREDITS',
    pathSuffix: 'custom-nvidia/v1/chat/completions',
    model: 'meta/llama-3.1-8b-instruct',
    tierMetadata: 'fallback-5-nvidia-trial',
  },
  {
    stepNumber: 6,
    providerName: 'SambaNova',
    billingTier: 'TRIAL_CREDITS',
    pathSuffix: 'custom-sambanova/v1/chat/completions',
    model: 'Meta-Llama-3.3-70B-Instruct',
    tierMetadata: 'fallback-6-sambanova-trial',
  },
  {
    stepNumber: 7,
    providerName: 'Sarvam',
    billingTier: 'TRIAL_CREDITS',
    pathSuffix: 'custom-sarvam/v1/chat/completions',
    model: 'sarvam-m',
    tierMetadata: 'fallback-7-sarvam-trial',
  },
] as const;

function getCloudflareByokConfig(): CloudflareByokConfig | null {
  const accountId = process.env.CF_ACCOUNT_ID?.trim() || '';
  const gatewayId = process.env.CF_GATEWAY_ID?.trim() || '';
  const apiToken = process.env.CF_API_TOKEN?.trim() || '';

  if (!accountId || !gatewayId || !apiToken) {
    return null;
  }

  return { accountId, gatewayId, apiToken };
}

export function getLlmRoutingStatus(): {
  cloudflareGatewayEnabled: boolean;
  gatewayId: string | null;
  primaryModel: string;
  fallbackProviders: number;
  storedLogs: number;
} {
  const cfg = getCloudflareByokConfig();
  return {
    cloudflareGatewayEnabled: Boolean(cfg),
    gatewayId: cfg ? cfg.gatewayId : null,
    primaryModel: 'custom/my-auto',
    fallbackProviders: FALLBACK_CHAIN.length,
    storedLogs: aiProviderLogs.length,
  };
}

export function getAiProviderLogs(): AiProviderLogEntry[] {
  return [...aiProviderLogs];
}

function recordProviderLog(entry: AiProviderLogEntry): void {
  aiProviderLogs.unshift(entry);
  if (aiProviderLogs.length > MAX_STORED_LOGS) {
    aiProviderLogs.length = MAX_STORED_LOGS;
  }

  const line = `[AI_PROVIDER_LOG] ${JSON.stringify(entry)}`;
  if (entry.billingTier === 'TRIAL_CREDITS') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

function getTaskParams(taskType: LlmTaskType): TaskParams {
  if (taskType === 'deep_analysis') {
    return { maxTokens: 1500, temperature: 0.5 };
  }
  return { maxTokens: 600, temperature: 0.3 };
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

  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string') {
          return (part as { text: string }).text;
        }
        return '';
      })
      .join('')
      .trim();
  }
  return '';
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
  if (lower.includes('synap402') || lower.includes('qwen3-coder')) {
    return { providerName: 'Synap402', billingTier: 'FREE_TIER' };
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
  fallbackStepIndex: number
): {
  providerName: string;
  routedModel: string;
  billingTier: AiBillingTier;
  fallbackStep: number;
  cacheStatus: string;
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

  const rawCacheStatus = headers.get('cf-aig-cache-status')?.trim().toUpperCase();
  const cacheStatus = rawCacheStatus || 'MISS';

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
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const rawText = await res.text();
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${rawText.slice(0, 180)}`);
    }

    try {
      return { data: JSON.parse(rawText), headers: res.headers };
    } catch {
      throw new Error('Invalid JSON payload from Cloudflare AI Gateway');
    }
  } finally {
    clearTimeout(timer);
  }
}

async function callPrimaryAutoPool(
  cfg: CloudflareByokConfig,
  req: LlmRouterRequest,
  params: TaskParams,
  routingMode: LlmRoutingMode
): Promise<{ text: string; data: unknown; headers: Headers }> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfg.accountId)}/ai/v1/chat/completions`;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${cfg.apiToken}`,
    'cf-aig-gateway-id': cfg.gatewayId,
    'cf-aig-request-timeout': String(GATEWAY_TIMEOUT_MS),
    'cf-aig-metadata': JSON.stringify({ app: APP_NAME, tier: 'primary-auto' }),
    'Content-Type': 'application/json',
  };

  const body: Record<string, unknown> = {
    model: 'custom/my-auto',
    messages: formatOpenAiMessages(req.messages, req.imageDataUrl),
    max_tokens: params.maxTokens,
    temperature: params.temperature,
    ...(req.responseFormat ? { response_format: req.responseFormat } : {}),
    ...(routingMode === 'preferred'
      ? { options: { routing: { algorithm: 'preferred' } } }
      : {}),
  };

  const { data, headers: resHeaders } = await postGatewayJson(url, headers, body, GATEWAY_TIMEOUT_MS);
  const text = extractOpenAiContent(data);
  if (!text) {
    throw new Error('Empty completion text from custom/my-auto');
  }
  return { text, data, headers: resHeaders };
}

async function callGatewayFallbackProvider(
  cfg: CloudflareByokConfig,
  spec: FallbackProviderSpec,
  req: LlmRouterRequest,
  params: TaskParams
): Promise<{ text: string; data: unknown; headers: Headers }> {
  const url = `https://gateway.ai.cloudflare.com/v1/${encodeURIComponent(cfg.accountId)}/${encodeURIComponent(cfg.gatewayId)}/${spec.pathSuffix}`;

  // Never send upstream provider Authorization headers — Cloudflare AI Gateway injects stored BYOK keys automatically.
  const headers: Record<string, string> = {
    'cf-aig-authorization': `Bearer ${cfg.apiToken}`,
    'cf-aig-request-timeout': String(GATEWAY_TIMEOUT_MS),
    'cf-aig-metadata': JSON.stringify({ app: APP_NAME, tier: spec.tierMetadata }),
    'Content-Type': 'application/json',
  };

  const body: Record<string, unknown> = {
    model: spec.model,
    messages: formatOpenAiMessages(req.messages, req.imageDataUrl),
    max_tokens: params.maxTokens,
    temperature: params.temperature,
    ...(req.responseFormat ? { response_format: req.responseFormat } : {}),
  };

  const { data, headers: resHeaders } = await postGatewayJson(url, headers, body, GATEWAY_TIMEOUT_MS);
  const text = extractOpenAiContent(data);
  if (!text) {
    throw new Error(`Empty completion text from ${spec.providerName}`);
  }
  return { text, data, headers: resHeaders };
}

export async function routeLlmCompletion(req: LlmRouterRequest): Promise<LlmRouterResponse> {
  const effectiveTaskType: LlmTaskType = req.imageDataUrl
    ? 'deep_analysis'
    : req.taskType ?? 'fast_summary';
  const routingMode: LlmRoutingMode = req.routingMode === 'preferred' ? 'preferred' : 'smart';
  const params = getTaskParams(effectiveTaskType);
  const attempts: LlmAttemptLog[] = [];
  const overallStart = Date.now();

  const cfg = getCloudflareByokConfig();
  if (!cfg) {
    const totalMs = Date.now() - overallStart;
    attempts.push({
      provider: 'Cloudflare AI Gateway',
      model: 'custom/my-auto',
      billingTier: 'FREE_TIER',
      status: 'CF_ACCOUNT_ID, CF_GATEWAY_ID, or CF_API_TOKEN not configured',
      latencyMs: totalMs,
    });
    console.warn(
      `[AI_PROVIDER_LOG] ${JSON.stringify({
        timestamp: new Date().toISOString(),
        app: APP_NAME,
        providerName: 'Direct Feeds',
        routedModel: 'raw-pricing',
        billingTier: 'FREE_TIER',
        creditBurnAlert: false,
        fallbackStep: -1,
        cacheStatus: 'BYPASS',
        latencyMs: totalMs,
        logId: null,
        error: 'CF_ACCOUNT_ID, CF_GATEWAY_ID, or CF_API_TOKEN missing',
      })}`
    );
    return {
      ok: false,
      taskType: effectiveTaskType,
      provider: 'Direct Feeds',
      model: 'raw-pricing',
      latencyMs: totalMs,
      text: '',
      attempts,
    };
  }

  // Step 0: Primary Smart-Routed Pool (custom/my-auto — Free Tier)
  {
    const stepStart = Date.now();
    try {
      const result = await callPrimaryAutoPool(cfg, req, params, routingMode);
      const latencyMs = Date.now() - stepStart;
      const metaFields = extractGatewayHeaders(
        result.headers,
        result.data,
        'Cloudflare AI Gateway',
        'custom/my-auto',
        'FREE_TIER',
        0
      );

      const logEntry: AiProviderLogEntry = {
        timestamp: new Date().toISOString(),
        app: APP_NAME,
        providerName: metaFields.providerName,
        routedModel: metaFields.routedModel,
        billingTier: metaFields.billingTier,
        creditBurnAlert: metaFields.billingTier === 'TRIAL_CREDITS',
        fallbackStep: metaFields.fallbackStep,
        cacheStatus: metaFields.cacheStatus,
        latencyMs,
        logId: metaFields.logId,
      };
      recordProviderLog(logEntry);

      attempts.push({
        provider: logEntry.providerName,
        model: logEntry.routedModel,
        billingTier: logEntry.billingTier,
        status: 'ok',
        latencyMs,
      });

      return {
        ok: true,
        taskType: effectiveTaskType,
        provider: logEntry.providerName,
        model: logEntry.routedModel,
        latencyMs,
        text: result.text,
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
        status: reason.slice(0, 140),
        latencyMs,
      });
    }
  }

  // Steps 1–7: Ordered Automatic Fallback Chain (Free Tiers First, Trial Credits Last)
  for (const spec of FALLBACK_CHAIN) {
    const stepStart = Date.now();
    try {
      const result = await callGatewayFallbackProvider(cfg, spec, req, params);
      const latencyMs = Date.now() - stepStart;
      const metaFields = extractGatewayHeaders(
        result.headers,
        result.data,
        spec.providerName,
        spec.model,
        spec.billingTier,
        spec.stepNumber
      );

      const logEntry: AiProviderLogEntry = {
        timestamp: new Date().toISOString(),
        app: APP_NAME,
        providerName: metaFields.providerName,
        routedModel: metaFields.routedModel,
        billingTier: metaFields.billingTier,
        creditBurnAlert: metaFields.billingTier === 'TRIAL_CREDITS',
        fallbackStep: metaFields.fallbackStep,
        cacheStatus: metaFields.cacheStatus,
        latencyMs,
        logId: metaFields.logId,
      };
      recordProviderLog(logEntry);

      attempts.push({
        provider: logEntry.providerName,
        model: logEntry.routedModel,
        billingTier: logEntry.billingTier,
        status: 'ok',
        latencyMs,
      });

      return {
        ok: true,
        taskType: effectiveTaskType,
        provider: logEntry.providerName,
        model: logEntry.routedModel,
        latencyMs,
        text: result.text,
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
        status: reason.slice(0, 140),
        latencyMs,
      });
    }
  }

  // Hard Safety Net: Return Direct Feeds without failing the domain pricing UI
  const totalMs = Date.now() - overallStart;
  console.warn(
    `[AI_PROVIDER_LOG] ${JSON.stringify({
      timestamp: new Date().toISOString(),
      app: APP_NAME,
      providerName: 'Direct Feeds',
      routedModel: 'raw-pricing',
      billingTier: 'FREE_TIER',
      creditBurnAlert: false,
      fallbackStep: FALLBACK_CHAIN.length + 1,
      cacheStatus: 'MISS',
      latencyMs: totalMs,
      logId: null,
    })}`
  );
  return {
    ok: false,
    taskType: effectiveTaskType,
    provider: 'Direct Feeds',
    model: 'raw-pricing',
    latencyMs: totalMs,
    text: '',
    attempts,
  };
}
