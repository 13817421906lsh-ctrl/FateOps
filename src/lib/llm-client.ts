import OpenAI from 'openai';
import { runLocalCliAgent } from './agent-adapters/local-cli';
import { runWebhookAgent } from './agent-adapters/webhook';
import {
  hasAnyApiProvider,
  isEnvByokConfigured,
  listPublicProviders,
  resolveProviderConfig,
} from './providers-store';
import type {
  AgentInvocation,
  AgentProviderConfig,
  AgentRunResult,
  EngineStatus,
} from './types';

function cleanEnv(value: string | undefined): string {
  return (value ?? '').trim();
}

export function isByokConfigured(): boolean {
  return hasAnyApiProvider();
}

export function getEngineStatus(): EngineStatus {
  const providers = listPublicProviders();
  const hasByok = providers.length > 0;
  const envConfigured = isEnvByokConfigured();
  const defaultProvider = resolveProviderConfig(undefined, false);
  const refereeProvider = resolveProviderConfig(undefined, true);
  const strongModel = cleanEnv(process.env.LLM_STRONG_MODEL);

  return {
    mode: hasByok ? 'byok' : 'bridge',
    hasByok,
    defaultModel: defaultProvider?.model ?? null,
    strongModel: envConfigured && strongModel ? strongModel : null,
    refereeModel: refereeProvider?.model ?? null,
    providerCount: providers.length,
    workspaceRoot: process.cwd(),
  };
}

export function resolveModel(tier: 'default' | 'strong' | 'referee', providerId?: string): string {
  const resolved = resolveProviderConfig(providerId, tier === 'referee');
  if (tier === 'strong' && resolved?.source === 'env') {
    return cleanEnv(process.env.LLM_STRONG_MODEL) || resolved.model;
  }
  return resolved?.model || cleanEnv(process.env.LLM_DEFAULT_MODEL) || 'gpt-4o-mini';
}

export interface ChatCompletionOptions {
  systemPrompt: string;
  userPrompt: string;
  modelTier?: 'default' | 'strong' | 'referee';
  providerId?: string;
  temperature?: number;
  jsonMode?: boolean;
  maxTokens?: number;
}

export interface ChatCompletionResult {
  content: string;
  model: string;
  providerName: string;
  tokenUsage: {
    prompt: number;
    completion: number;
  };
}

export async function executeAgent(
  config: AgentProviderConfig,
  invocation: AgentInvocation
): Promise<AgentRunResult> {
  if (config.kind === 'local_cli') {
    return runLocalCliAgent(config, invocation);
  }

  if (config.kind === 'webhook') {
    return runWebhookAgent(config, invocation);
  }

  const startedAt = Date.now();
  const timeoutMs = invocation.timeoutMs ?? config.timeoutMs ?? 180_000;
  const client = new OpenAI({
    baseURL: config.baseUrl,
    apiKey: config.apiKey || 'ollama',
    timeout: timeoutMs,
  });

  const response = await client.chat.completions.create({
    model: config.model,
    temperature: config.temperature ?? 0.4,
    max_tokens: 2400,
    messages: [
      { role: 'system', content: invocation.systemPrompt },
      { role: 'user', content: invocation.userPrompt },
    ],
  });

  const content = (response.choices[0]?.message?.content ?? '').trim();
  return {
    content,
    adapterKind: 'openai_compatible',
    durationMs: Date.now() - startedAt,
  };
}

export async function chatCompletion(options: ChatCompletionOptions): Promise<ChatCompletionResult> {
  const resolved = resolveProviderConfig(options.providerId, options.modelTier === 'referee');
  if (!resolved) {
    throw new Error('尚未配置 API Provider，当前处于 App-Bridge 通用文件桥接模式。');
  }

  if (resolved.kind !== 'openai_compatible') {
    const res = await executeAgent(resolved.config, {
      taskId: 'direct',
      slotId: options.modelTier ?? 'default',
      systemPrompt: options.systemPrompt,
      userPrompt: options.userPrompt,
    });
    return {
      content: res.content,
      model: resolved.model,
      providerName: resolved.name,
      tokenUsage: { prompt: 0, completion: 0 },
    };
  }

  const model =
    options.modelTier === 'strong' && resolved.source === 'env'
      ? cleanEnv(process.env.LLM_STRONG_MODEL) || resolved.model
      : resolved.model;

  const client = new OpenAI({
    baseURL: resolved.baseUrl,
    apiKey: resolved.apiKey,
  });

  const response = await client.chat.completions.create({
    model,
    temperature: options.temperature ?? 0.4,
    max_tokens: options.maxTokens ?? 2400,
    ...(options.jsonMode ? { response_format: { type: 'json_object' } } : {}),
    messages: [
      { role: 'system', content: options.systemPrompt },
      { role: 'user', content: options.userPrompt },
    ],
  });

  const content = response.choices[0]?.message?.content ?? '';
  return {
    content: content.trim(),
    model,
    providerName: resolved.name,
    tokenUsage: {
      prompt: response.usage?.prompt_tokens ?? 0,
      completion: response.usage?.completion_tokens ?? 0,
    },
  };
}

export function extractJson<T>(raw: string): T {
  const withoutBom = raw.replace(/^\uFEFF/, '').trim();
  const fencedMatch = withoutBom.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : withoutBom;

  try {
    return JSON.parse(candidate) as T;
  } catch {
    const startIdx = candidate.indexOf('{');
    const endIdx = candidate.lastIndexOf('}');
    if (startIdx !== -1 && endIdx > startIdx) {
      const sliced = candidate.slice(startIdx, endIdx + 1);
      return JSON.parse(sliced) as T;
    }
    throw new Error('JSON 解析失败：请检查文件内容是否为合法 JSON。');
  }
}
