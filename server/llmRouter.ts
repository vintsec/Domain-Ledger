import { GoogleGenAI, ThinkingLevel } from '@google/genai';

export type LlmTaskType = 'fast_summary' | 'deep_analysis';

export interface LlmChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LlmRouterRequest {
  messages: LlmChatMessage[];
  taskType?: LlmTaskType;
  imageDataUrl?: string;
}

export interface LlmAttemptLog {
  provider: string;
  model: string;
  status: string;
  latencyMs: number;
}

export interface LlmRouterResponse {
  ok: boolean;
  taskType: LlmTaskType;
  provider: string;
  model: string;
  latencyMs: number;
  text: string;
  attempts: LlmAttemptLog[];
}

const STEP_TIMEOUT_MS = 4500;

interface TaskParams {
  maxTokens: number;
  temperature: number;
}

function getTaskParams(taskType: LlmTaskType): TaskParams {
  if (taskType === 'deep_analysis') {
    return { maxTokens: 1500, temperature: 0.5 };
  }
  return { maxTokens: 600, temperature: 0.3 };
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

async function fetchJsonWithTimeout(
  url: string,
  headers: Record<string, string>,
  body: Record<string, unknown>,
  timeoutMs = STEP_TIMEOUT_MS
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const rawText = await res.text();
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${rawText.slice(0, 180)}`);
    }

    try {
      return JSON.parse(rawText);
    } catch {
      throw new Error('Invalid JSON payload from upstream provider');
    }
  } finally {
    clearTimeout(timer);
  }
}

async function callOpenAiCompatibleProvider(opts: {
  url: string;
  apiKey: string;
  model: string;
  messages: LlmChatMessage[];
  imageDataUrl?: string;
  extraBody?: Record<string, unknown>;
}): Promise<string> {
  const formattedMessages = opts.messages.map((msg, idx) => {
    const isLastUser = idx === opts.messages.length - 1 && msg.role === 'user';
    if (isLastUser && opts.imageDataUrl) {
      return {
        role: msg.role,
        content: [
          { type: 'text', text: msg.content },
          { type: 'image_url', image_url: { url: opts.imageDataUrl } },
        ],
      };
    }
    return { role: msg.role, content: msg.content };
  });

  const data = await fetchJsonWithTimeout(
    opts.url,
    { Authorization: `Bearer ${opts.apiKey}` },
    {
      model: opts.model,
      messages: formattedMessages,
      ...opts.extraBody,
    }
  );

  const text = extractOpenAiContent(data);
  if (!text) {
    throw new Error('Empty completion text');
  }
  return text;
}

async function callGeminiModel(
  model: string,
  req: LlmRouterRequest,
  taskType: LlmTaskType,
  params: TaskParams
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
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

  const isGemma = /^gemma-/i.test(model);
  const effectivePrompt = isGemma && systemMsg ? `${systemMsg}\n\n${userPrompt}` : userPrompt;

  const contents = req.imageDataUrl && req.imageDataUrl.startsWith('data:')
    ? (() => {
        const match = req.imageDataUrl.match(/^data:([^;]+);base64,(.+)$/);
        if (!match) return effectivePrompt;
        return {
          parts: [
            { inlineData: { mimeType: match[1], data: match[2] } },
            { text: effectivePrompt },
          ],
        };
      })()
    : effectivePrompt;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), STEP_TIMEOUT_MS);

  try {
    const generatePromise = ai.models.generateContent({
      model,
      contents,
      config: {
        ...(!isGemma && systemMsg ? { systemInstruction: systemMsg } : {}),
        maxOutputTokens: params.maxTokens,
        temperature: params.temperature,
        ...(!isGemma
          ? {
              thinkingConfig: {
                thinkingLevel:
                  taskType === 'fast_summary' ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
              },
            }
          : {}),
        abortSignal: controller.signal,
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error(`Timeout (${STEP_TIMEOUT_MS}ms)`)), STEP_TIMEOUT_MS);
    });

    const response = await Promise.race([generatePromise, timeoutPromise]);
    const text = (response.text ?? '').trim();
    if (!text) {
      throw new Error('Empty response text');
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

async function callNvidiaNimModel(
  apiKey: string | undefined,
  model: string,
  req: LlmRouterRequest,
  taskType: LlmTaskType,
  params: TaskParams
): Promise<string> {
  const key = apiKey?.trim();
  if (!key) throw new Error('NVIDIA API key missing');

  const isVlModel = model === 'nvidia/nemotron-3.5-super-vl-120b-a12b';
  const extraBody: Record<string, unknown> = {
    max_tokens: params.maxTokens,
    temperature: params.temperature,
    top_p: 0.95,
  };

  if (isVlModel && taskType !== 'deep_analysis') {
    extraBody.chat_template_kwargs = { enable_thinking: false };
  }

  return callOpenAiCompatibleProvider({
    url: 'https://integrate.api.nvidia.com/v1/chat/completions',
    apiKey: key,
    model,
    messages: req.messages,
    imageDataUrl: isVlModel ? req.imageDataUrl : undefined,
    extraBody,
  });
}

async function callCloudflareModel(
  model: string,
  messages: LlmChatMessage[]
): Promise<string> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!accountId || !apiToken) {
    throw new Error('Cloudflare credentials missing');
  }

  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`;
  const data = (await fetchJsonWithTimeout(
    url,
    { Authorization: `Bearer ${apiToken}` },
    { messages }
  )) as {
    result?: {
      response?: string;
      choices?: Array<{ message?: { content?: string } }>;
    };
  };

  const text = (
    data?.result?.response ||
    data?.result?.choices?.[0]?.message?.content ||
    ''
  ).trim();
  if (!text) {
    throw new Error('Empty response from Cloudflare Workers AI');
  }
  return text;
}

export async function routeLlmCompletion(req: LlmRouterRequest): Promise<LlmRouterResponse> {
  const effectiveTaskType: LlmTaskType = req.imageDataUrl
    ? 'deep_analysis'
    : req.taskType ?? 'fast_summary';
  const params = getTaskParams(effectiveTaskType);
  const attempts: LlmAttemptLog[] = [];
  const overallStart = Date.now();

  const steps: Array<{
    provider: string;
    model: string;
    run: () => Promise<string>;
  }> = [];

  // Tier 1 – Google Gemini (Intra-Provider Model Hopping)
  const geminiModels =
    effectiveTaskType === 'fast_summary'
      ? ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemma-4-31b-it']
      : ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'];
  for (const model of geminiModels) {
    steps.push({
      provider: 'Google Gemini',
      model,
      run: () => callGeminiModel(model, req, effectiveTaskType, params),
    });
  }

  // Tier 2 – NVIDIA NIM Key 1
  const nvidiaKey1Models =
    effectiveTaskType === 'fast_summary'
      ? ['nvidia/nemotron-3.5-lightning-30b-a3b', 'deepseek-ai/deepseek-v4.1-flash']
      : ['deepseek-ai/deepseek-v4.1-flash', 'nvidia/nemotron-3.5-super-vl-120b-a12b'];
  for (const model of nvidiaKey1Models) {
    steps.push({
      provider: 'NVIDIA NIM (Key 1)',
      model,
      run: () =>
        callNvidiaNimModel(process.env.NVIDIA_API_KEY_1, model, req, effectiveTaskType, params),
    });
  }

  // Tier 3 – NVIDIA NIM Key 2
  const nvidiaKey2Models = ['deepseek-ai/deepseek-v4.1-flash', 'z-ai/glm-5-3-flash'];
  for (const model of nvidiaKey2Models) {
    steps.push({
      provider: 'NVIDIA NIM (Key 2)',
      model,
      run: () =>
        callNvidiaNimModel(process.env.NVIDIA_API_KEY_2, model, req, effectiveTaskType, params),
    });
  }

  // Tier 4 – Cloudflare Workers AI
  const cfModels = [
    '@cf/moonshotai/kimi-k2.7-code',
    '@cf/deepseek-ai/deepseek-v4.1-flash-1017',
  ];
  for (const model of cfModels) {
    steps.push({
      provider: 'Cloudflare Workers AI',
      model,
      run: () => callCloudflareModel(model, req.messages),
    });
  }

  // Tier 5 – Secondary Free Pools
  steps.push({
    provider: 'Z.ai',
    model: 'glm-5.3',
    run: () => {
      const key = process.env.ZAI_API_KEY?.trim();
      if (!key) throw new Error('ZAI_API_KEY missing');
      return callOpenAiCompatibleProvider({
        url: 'https://api.z.ai/api/paas/v4/chat/completions',
        apiKey: key,
        model: 'glm-5.3',
        messages: req.messages,
        extraBody: {
          max_tokens: params.maxTokens,
          temperature: Math.max(0.5, params.temperature),
        },
      });
    },
  });

  steps.push({
    provider: 'Gonka Broker',
    model: 'zai-org/GLM-5.3-Flash',
    run: () => {
      const key = process.env.GONKA_API_KEY?.trim();
      if (!key) throw new Error('GONKA_API_KEY missing');
      return callOpenAiCompatibleProvider({
        url: 'https://proxy.gonkabroker.com/v1/chat/completions',
        apiKey: key,
        model: 'zai-org/GLM-5.3-Flash',
        messages: req.messages,
        extraBody: {
          max_tokens: params.maxTokens,
          temperature: params.temperature,
        },
      });
    },
  });

  steps.push({
    provider: 'Synap402',
    model: 'qwen3-coder-30b',
    run: () => {
      const key = process.env.SYNAP402_API_KEY?.trim();
      if (!key) throw new Error('SYNAP402_API_KEY missing');
      return callOpenAiCompatibleProvider({
        url: 'https://synap402.com/v1/chat/completions',
        apiKey: key,
        model: 'qwen3-coder-30b',
        messages: req.messages,
        extraBody: {
          max_tokens: params.maxTokens,
          temperature: params.temperature,
        },
      });
    },
  });

  steps.push({
    provider: 'MegaNova',
    model: 'default',
    run: () => {
      const key = process.env.MEGANOVA_API_KEY?.trim();
      if (!key) throw new Error('MEGANOVA_API_KEY missing');
      return callOpenAiCompatibleProvider({
        url: 'https://api.meganova.ai/v1/chat/completions',
        apiKey: key,
        model: 'default',
        messages: req.messages,
        extraBody: {
          max_tokens: params.maxTokens,
          temperature: params.temperature,
        },
      });
    },
  });

  steps.push({
    provider: 'Lynkrra',
    model: 'default',
    run: () => {
      const key = process.env.LYNKRRA_API_KEY?.trim();
      const baseUrl = process.env.LYNKRRA_BASE_URL?.trim();
      if (!key || !baseUrl || !/^https?:\/\//i.test(baseUrl)) {
        throw new Error('LYNKRRA_BASE_URL or key unset');
      }
      const endpoint = baseUrl.endsWith('/chat/completions')
        ? baseUrl
        : `${baseUrl.replace(/\/+$/, '')}/v1/chat/completions`;
      return callOpenAiCompatibleProvider({
        url: endpoint,
        apiKey: key,
        model: 'default',
        messages: req.messages,
        extraBody: {
          max_tokens: params.maxTokens,
          temperature: params.temperature,
        },
      });
    },
  });

  // Tier 6 (Last AI Resort) – Vercel AI Gateway
  for (const model of ['google/gemini-3.5-flash-lite', 'google/gemini-2.5-flash-lite']) {
    steps.push({
      provider: 'Vercel AI Gateway',
      model,
      run: () => {
        const key = process.env.VERCEL_AI_GATEWAY_KEY?.trim();
        if (!key) throw new Error('VERCEL_AI_GATEWAY_KEY missing');
        return callOpenAiCompatibleProvider({
          url: 'https://ai-gateway.vercel.sh/v1/chat/completions',
          apiKey: key,
          model,
          messages: req.messages,
          extraBody: {
            max_tokens: params.maxTokens,
            temperature: params.temperature,
          },
        });
      },
    });
  }

  for (const step of steps) {
    const stepStart = Date.now();
    try {
      const text = await step.run();
      const latencyMs = Date.now() - stepStart;
      attempts.push({
        provider: step.provider,
        model: step.model,
        status: 'ok',
        latencyMs,
      });
      console.log(
        `[LLM Router] [${effectiveTaskType}] Served by ${step.provider} (${step.model}) in ${latencyMs}ms`
      );
      return {
        ok: true,
        taskType: effectiveTaskType,
        provider: step.provider,
        model: step.model,
        latencyMs,
        text,
        attempts,
      };
    } catch (err) {
      const latencyMs = Date.now() - stepStart;
      const reason = err instanceof Error ? err.message : String(err);
      attempts.push({
        provider: step.provider,
        model: step.model,
        status: reason.slice(0, 120),
        latencyMs,
      });
    }
  }

  // Tier 7 (Hard Safety Net)
  const totalMs = Date.now() - overallStart;
  console.log(
    `[LLM Router] [${effectiveTaskType}] Served by Direct Feeds (raw-pricing) in ${totalMs}ms`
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
