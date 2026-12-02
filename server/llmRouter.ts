import { GoogleGenAI, ThinkingLevel } from '@google/genai';

export type LlmTaskType = 'fast_summary' | 'deep_analysis';
export type LlmRoutingMode = 'smart' | 'preferred';
export type AiBillingTier = 'FREE_TIER' | 'TRIAL_CREDITS';
export type AiCacheStatus = 'HIT' | 'MISS' | 'BYPASS';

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

const APP_NAME = 'DomainLedger';
const GATEWAY_TIMEOUT_MS = 12000;
const MAX_STORED_LOGS = 50;

const aiProviderLogs: AiProviderLogEntry[] = [];
let lastAiAttempts: LlmAttemptLog[] = [];

interface TaskParams {
  maxTokens: number;
  temperature: number;
}

interface CloudflareByokConfig {
  accountId: string;
  gatewayId: string;
  apiToken: string;
}

export interface FallbackProviderConfig {
  stepNumber: number;
  providerName: string;
  billingTier: AiBillingTier;
  pathSuffix: string;
  model: string;
  tierMetadata: string;
}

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
    providerName: 'NVIDIA NIM',
    billingTier: 'TRIAL_CREDITS',
    pathSuffix: 'custom-nvidia/v1/chat/completions',
    model: 'meta/llama-3.1-8b-instruct',
    tierMetadata: 'fallback-4-nvidia-trial',
  },
  {
    stepNumber: 5,
    providerName: 'SambaNova',
    billingTier: 'TRIAL_CREDITS',
    pathSuffix: 'custom-sambanova/v1/chat/completions',
    model: 'Meta-Llama-3.3-70B-Instruct',
    tierMetadata: 'fallback-5-sambanova-trial',
  },
  {
    stepNumber: 6,
    providerName: 'Sarvam',
    billingTier: 'TRIAL_CREDITS',
    pathSuffix: 'custom-sarvam/v1/chat/completions',
    model: 'sarvam-m',
    tierMetadata: 'fallback-6-sarvam-trial',
  },
] as const;

function cleanEnvValue(raw: string | undefined): string {
  if (!raw) return '';
  let v = raw.trim();
  if (
    (v.startsWith('"') && v.endsWith('"')) ||
    (v.startsWith("'") && v.endsWith("'"))
  ) {
    v = v.slice(1, -1).trim();
  }
  return v;
}

function getCloudflareByokConfig(): CloudflareByokConfig | null {
  const accountId = cleanEnvValue(process.env.CF_ACCOUNT_ID);
  const gatewayId = cleanEnvValue(process.env.CF_GATEWAY_ID);
  let apiToken = cleanEnvValue(process.env.CF_API_TOKEN);
  if (/^bearer\s+/i.test(apiToken)) {
    apiToken = apiToken.replace(/^bearer\s+/i, '').trim();
  }

  if (!accountId || !gatewayId || !apiToken) {
    return null;
  }

  return { accountId, gatewayId, apiToken };
}

export function getAiHealthStatus(): {
  hasCfAccountId: boolean;
  hasCfGatewayId: boolean;
  hasCfApiToken: boolean;
  cloudflareReady: boolean;
} {
  const hasCfAccountId = Boolean(cleanEnvValue(process.env.CF_ACCOUNT_ID));
  const hasCfGatewayId = Boolean(cleanEnvValue(process.env.CF_GATEWAY_ID));
  const hasCfApiToken = Boolean(
    cleanEnvValue(process.env.CF_API_TOKEN).replace(/^bearer\s+/i, '').trim()
  );

  return {
    hasCfAccountId,
    hasCfGatewayId,
    hasCfApiToken,
    cloudflareReady: hasCfAccountId && hasCfGatewayId && hasCfApiToken,
  };
}

export function getLlmRoutingStatus(): {
  cloudflareGatewayEnabled: boolean;
  primaryModel: string;
  fallbackProviders: number;
  storedLogs: number;
} {
  const cfg = getCloudflareByokConfig();
  return {
    cloudflareGatewayEnabled: Boolean(cfg),
    primaryModel: 'custom/my-auto',
    fallbackProviders: FALLBACK_PROVIDERS.length,
    storedLogs: aiProviderLogs.length,
  };
}

export function getAiProviderLogs(): AiProviderLogEntry[] {
  return [...aiProviderLogs];
}

export function getLastAiAttempts(): LlmAttemptLog[] {
  return [...lastAiAttempts];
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

function recordProviderLog(entry: AiProviderLogEntry): void {
  aiProviderLogs.unshift(entry);
  if (aiProviderLogs.length > MAX_STORED_LOGS) {
    aiProviderLogs.length = MAX_STORED_LOGS;
  }

  const line = `[AI_PROVIDER_LOG] ${JSON.stringify(entry)}`;
  if (!entry.ok || entry.billingTier === 'TRIAL_CREDITS') {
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
    if (res.status !== 200) {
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
    ...(req.skipCache ? { 'cf-aig-skip-cache': 'true' } : {}),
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
  spec: FallbackProviderConfig,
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
    ...(req.skipCache ? { 'cf-aig-skip-cache': 'true' } : {}),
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

async function callDirectGeminiLastResort(
  model: string,
  req: LlmRouterRequest,
  taskType: LlmTaskType,
  params: TaskParams
): Promise<string> {
  const apiKey = cleanEnvValue(process.env.GEMINI_API_KEY);
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY not configured');
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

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

  const contents =
    req.imageDataUrl && req.imageDataUrl.startsWith('data:')
      ? (() => {
          const match = req.imageDataUrl.match(/^data:([^;]+);base64,(.+)$/);
          if (!match) return userPrompt;
          return {
            parts: [
              { inlineData: { mimeType: match[1], data: match[2] } },
              { text: userPrompt },
            ],
          };
        })()
      : userPrompt;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const generatePromise = ai.models.generateContent({
      model,
      contents,
      config: {
        ...(systemMsg ? { systemInstruction: systemMsg } : {}),
        maxOutputTokens: params.maxTokens,
        temperature: params.temperature,
        ...(req.responseFormat &&
        (req.responseFormat as { type?: unknown }).type === 'json_object'
          ? { responseMimeType: 'application/json' }
          : {}),
        thinkingConfig: {
          thinkingLevel:
            taskType === 'fast_summary' ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
        },
        abortSignal: controller.signal,
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Gemini direct timeout (8000ms)')), 8000);
    });

    const response = await Promise.race([generatePromise, timeoutPromise]);
    const text = (response.text ?? '').trim();
    if (!text) {
      throw new Error('Empty response text from Gemini last-resort fallback');
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

export async function routeLlmCompletion(req: LlmRouterRequest): Promise<LlmRouterResponse> {
  const effectiveTaskType: LlmTaskType = req.imageDataUrl
    ? 'deep_analysis'
    : req.taskType ?? 'fast_summary';
  const routingMode: LlmRoutingMode = req.routingMode === 'preferred' ? 'preferred' : 'smart';
  const skipCache = Boolean(req.skipCache);
  const params = getTaskParams(effectiveTaskType);
  const attempts: LlmAttemptLog[] = [];
  const overallStart = Date.now();

  const cfg = getCloudflareByokConfig();
  const cloudflareNotConfigured = !cfg;

  if (!cfg) {
    console.warn(
      '[AI_ROUTER] Cloudflare AI Gateway not configured (missing CF_ACCOUNT_ID, CF_GATEWAY_ID, or CF_API_TOKEN); falling back directly to @google/genai.'
    );
    attempts.push({
      provider: 'Cloudflare AI Gateway',
      model: 'custom/my-auto',
      billingTier: 'FREE_TIER',
      status: 'Cloudflare not configured',
      httpStatus: 503,
      latencyMs: 0,
    });
  } else {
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
          0,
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
          status: reason.slice(0, 180),
          httpStatus: extractHttpStatus(reason),
          latencyMs,
        });
      }
    }

    // Steps 1–6: Editable Ordered Automatic Fallback Chain (Free Tiers First, Trial Credits Last)
    for (const spec of FALLBACK_PROVIDERS) {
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
          spec.stepNumber,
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
          status: reason.slice(0, 180),
          httpStatus: extractHttpStatus(reason),
          latencyMs,
        });
      }
    }
  }

  // Last Resort: Direct @google/genai fallback only if Cloudflare is unconfigured or every gateway attempt failed
  const directGeminiModels =
    effectiveTaskType === 'fast_summary'
      ? ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']
      : ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];

  for (const model of directGeminiModels) {
    const stepStart = Date.now();
    try {
      const text = await callDirectGeminiLastResort(model, req, effectiveTaskType, params);
      const latencyMs = Date.now() - stepStart;

      attempts.push({
        provider: 'Google AI Studio (Last Resort)',
        model,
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
        routedModel: model,
        billingTier: 'FREE_TIER',
        creditBurnAlert: false,
        fallbackStep: cloudflareNotConfigured ? 1 : FALLBACK_PROVIDERS.length + 1,
        cacheStatus: 'BYPASS',
        latencyMs,
        logId: null,
        httpStatus: 200,
        error: null,
        ...(cloudflareNotConfigured ? { cloudflareNotConfigured: true } : {}),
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
        provider: 'Google AI Studio (Last Resort)',
        model,
        billingTier: 'FREE_TIER',
        status: reason.slice(0, 180),
        httpStatus: extractHttpStatus(reason),
        latencyMs,
      });
    }
  }

  // Record exact failure reason & HTTP status in /api/ai-logs
  lastAiAttempts = [...attempts];
  const totalMs = Date.now() - overallStart;
  const primaryAttempt = attempts[0];
  const lastAttempt = attempts[attempts.length - 1];
  const failureStatus = primaryAttempt?.httpStatus ?? lastAttempt?.httpStatus ?? 502;
  const failureProvider = primaryAttempt?.provider ?? lastAttempt?.provider ?? 'Cloudflare AI Gateway';
  const failureModel = primaryAttempt?.model ?? lastAttempt?.model ?? 'custom/my-auto';
  const failureReason = primaryAttempt?.status || lastAttempt?.status || 'All AI providers failed';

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
    ...(cloudflareNotConfigured ? { cloudflareNotConfigured: true } : {}),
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
