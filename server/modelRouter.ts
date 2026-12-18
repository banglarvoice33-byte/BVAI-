// Multi-provider AI router. No single model or provider can halt the
// newsroom. Chain: Gemini models -> Groq -> OpenRouter -> 【entity-Meta¦canonical_name=Meta】 -> Agnes.
// Gemini uses interactions.create; the rest are OpenAI-compatible
// chat/completions and this file translates between the two formats.
// Keys: env first, then the encrypted vault (ai_provider_keys).
// Override any model list via env: GEMINI_MODELS, GROQ_MODELS,
// OPENROUTER_MODELS, META_MODELS, AGNES_MODELS (comma separated).
// Agnes also needs AGNES_BASE_URL. A provider with no key is skipped.

import { getDecryptedAiProviderKey } from './memory.ts';

type Params = Record<string, any>;

interface ProviderDef {
  id: string;
  envKey: string;
  baseUrl: string;
  defaultModels: string[];
  modelsEnv: string;
}

const OPENAI_PROVIDERS: ProviderDef[] = [
  { id: 'groq', envKey: 'GROQ_API_KEY', baseUrl: 'https://api.groq.com/openai/v1',
    defaultModels: ['openai/gpt-oss-120b', 'llama-3.1-8b-instant', 'llama-3.3-70b-versatile', 'qwen/qwen3-32b'], modelsEnv: 'GROQ_MODELS' },
  { id: 'openrouter', envKey: 'OPENROUTER_API_KEY', baseUrl: 'https://openrouter.ai/api/v1',
    defaultModels: ['【entity-meta¦canonical_name=Meta】-llama/llama-3.3-70b-instruct:free'], modelsEnv: 'OPENROUTER_MODELS' },
  { id: '【entity-meta¦canonical_name=Meta】', envKey: 'META_LLAMA_API_KEY', baseUrl: process.env.META_BASE_URL || 'https://api.llama.com/compat/v1',
    defaultModels: ['Llama-3.3-70B-Instruct'], modelsEnv: 'META_MODELS' },
  { id: 'agnes', envKey: 'AGNES_API_KEY', baseUrl: process.env.AGNES_BASE_URL || '',
    defaultModels: [], modelsEnv: 'AGNES_MODELS' },
];

const GEMINI_DEFAULTS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-2.5-flash'];
const COOLDOWN_MS = 30 * 60 * 1000;
const deadUntil = new Map<string, number>();
let lastGood: string | null = null;
let lastError: string | null = null;
let lastSuccessUtc = 0;
const recentErrors: string[] = [];
const recentErrors: string[] = [];

function modelList(envName: string, defaults: string[]): string[] {
  const fromEnv = (process.env[envName] || '').split(',').map((s) => s.trim()).filter(Boolean);
  return fromEnv.length > 0 ? fromEnv : defaults;
}

function aliveFirst(ids: string[]): string[] {
  const now = Date.now();
  const alive = ids.filter((m) => (deadUntil.get(m) ?? 0) <= now);
  const ordered = alive.length > 0 ? alive : ids;
  if (lastGood && ordered.includes(lastGood)) {
    return [lastGood, ...ordered.filter((m) => m !== lastGood)];
  }
  return ordered;
}

function providerKey(p: ProviderDef): string | null {
  return process.env[p.envKey]?.trim() || getDecryptedAiProviderKey(p.id);
}

function isRetryable(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /\b(400|401|403|404|408|429|500|502|503)\b|no longer available|not found|quota|overloaded|rate limit/i.test(msg);
}

function toChatMessages(params: Params): any[] {
  const messages: any[] = [];
  let system = params.system_instruction || '';
  const schema = params.response_format?.schema;
  if (schema) {
    system += `\nReply ONLY with valid JSON matching this schema, no markdown fences:\n${JSON.stringify(schema)}`;
  }
  if (system) messages.push({ role: 'system', content: system });
  const input = params.input;
  if (typeof input === 'string') {
    messages.push({ role: 'user', content: input });
  } else if (Array.isArray(input)) {
    const content = input.map((part: any) =>
      part.type === 'image'
        ? { type: 'image_url', image_url: { url: `data:${part.mime_type};base64,${part.data}` } }
        : { type: 'text', text: part.text || '' });
    messages.push({ role: 'user', content });
  }
  return messages;
}

async function callOpenAiProvider(p: ProviderDef, model: string, key: string, params: Params) {
  const body: any = { model, messages: toChatMessages(params) };
  if (params.response_format?.schema) body.response_format = { type: 'json_object' };
  const res = await fetch(`${p.baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`${res.status} ${p.id}/${model}: ${data?.error?.message || res.statusText}`);
  }
  const text = data?.choices?.[0]?.message?.content?.trim() || '';
  if (!text) throw new Error(`502 ${p.id}/${model}: empty output`);
  // Same shape the pipeline already consumes from Gemini interactions.
  return { output_text: text, steps: [] as any[] };
}

export async function createInteraction<T>(
  geminiClient: { interactions: { create: (params: any) => Promise<T> } },
  params: Params,
): Promise<T> {
  let lastErr: unknown = null;
  const attempt = async (id: string, fn: () => Promise<any>) => {
    try {
      const result = await fn();
      lastGood = id; lastSuccessUtc = Date.now(); lastError = null;
      return result;
    } catch (err) {
      lastErr = err;
      lastError = err instanceof Error ? err.message : String(err);
      recentErrors.unshift(`${id}: ${lastError}`);
      recentErrors.splice(8);
      recentErrors.unshift(`${id}: ${lastError}`);
      recentErrors.splice(8);
      if (!isRetryable(err)) throw err;
      deadUntil.set(id, Date.now() + COOLDOWN_MS);
      console.error(`[modelRouter] ${id} failed, next in chain: ${lastError}`);
      return null;
    }
  };

  // 1) Gemini models (only provider with google_search grounding)
  for (const model of aliveFirst(modelList('GEMINI_MODELS', GEMINI_DEFAULTS))) {
    const r = await attempt(`gemini/${model}`,
      () => geminiClient.interactions.create({ ...params, model }));
    if (r) return r;
  }
  // 2) OpenAI-compatible providers. google_search tool is Gemini-only,
  //    so grounded retrieval falls back to wire RSS context upstream.
  const { tools, store, ...rest } = params;
  for (const p of OPENAI_PROVIDERS) {
    const key = providerKey(p);
    if (!key || !p.baseUrl) continue;
    for (const model of aliveFirst(modelList(p.modelsEnv, p.defaultModels).map((m) => `${p.id}/${m}`))) {
      const bare = model.slice(p.id.length + 1);
      const r = await attempt(model, () => callOpenAiProvider(p, bare, key, rest));
      if (r) return r;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('All AI providers failed or unconfigured');
}

export function getModelRouterStatus() {
  return {
    chain: ['gemini', ...OPENAI_PROVIDERS.map((p) => p.id)],
    configuredProviders: ['gemini',
      ...OPENAI_PROVIDERS.filter((p) => providerKey(p) && p.baseUrl).map((p) => p.id)],
    activeModel: lastGood,
    lastSuccessUtc,
    lastError,
    recentErrors,
    recentErrors,
    coolingDown: [...deadUntil.entries()]
      .filter(([, until]) => until > Date.now()).map(([id]) => id),
  };
}
