import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AgentAdapterKind,
  AgentProviderConfig,
  LocalCliAgentConfig,
  LocalProviderConfig,
  OpenAICompatibleAgentConfig,
  PublicProviderSummary,
  WebhookAgentConfig,
} from './types';
import { DATA_ROOT } from './data-root';

export const PROVIDERS_LOCAL_PATH = path.join(DATA_ROOT, 'config', 'providers.local.json');

const ENV_PLACEHOLDER_TOKENS = [
  'your_api_key_here',
  'your-openai-compatible-endpoint',
  'your-default-model-name',
  'sk-xxx',
];

function cleanEnv(value: string | undefined): string {
  return (value ?? '').trim();
}

function isPlaceholder(value: string): boolean {
  if (!value) return true;
  const lower = value.toLowerCase();
  return ENV_PLACEHOLDER_TOKENS.some((token) => lower.includes(token));
}

export function isEnvByokConfigured(): boolean {
  const baseUrl = cleanEnv(process.env.LLM_BASE_URL);
  const apiKey = cleanEnv(process.env.LLM_API_KEY);
  return !isPlaceholder(baseUrl) && !isPlaceholder(apiKey);
}

export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return '(empty)';
  if (trimmed.length <= 8) return `${trimmed.slice(0, 2)}***`;
  return `${trimmed.slice(0, 4)}***${trimmed.slice(-4)}`;
}

function parseTimeoutMs(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return Math.round(value);
  }
  return undefined;
}

function parseStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string').map((s) => s.trim()).filter(Boolean);
}

export function normalizeLocalProvider(raw: unknown): AgentProviderConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id.trim() : '';
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  if (!id || !name) return null;

  const rawKind = obj.kind;
  const kind: AgentAdapterKind =
    rawKind === 'local_cli' || rawKind === 'webhook' || rawKind === 'openai_compatible'
      ? rawKind
      : 'openai_compatible';
  const enabled = typeof obj.enabled === 'boolean' ? obj.enabled : true;
  const timeoutMs = parseTimeoutMs(obj.timeoutMs);
  const isReferee = Boolean(obj.isReferee);
  const createdAt = typeof obj.createdAt === 'string' ? obj.createdAt : undefined;

  if (kind === 'local_cli') {
    const command = typeof obj.command === 'string' ? obj.command.trim() : '';
    if (!command) return null;
    const args = Array.isArray(obj.args)
      ? obj.args.filter((a): a is string => typeof a === 'string')
      : [];
    const inputMode = obj.inputMode === 'file' ? 'file' : 'stdin';
    const cwd = typeof obj.cwd === 'string' && obj.cwd.trim() ? obj.cwd.trim() : undefined;
    const envAllowlist = parseStringArray(obj.envAllowlist);
    return {
      id,
      name,
      kind: 'local_cli',
      enabled,
      timeoutMs,
      command,
      args,
      inputMode,
      cwd,
      envAllowlist: envAllowlist.length > 0 ? envAllowlist : undefined,
      isReferee,
      createdAt,
    };
  }

  if (kind === 'webhook') {
    const url = typeof obj.url === 'string' ? obj.url.trim() : '';
    if (!url) return null;
    const authHeader =
      typeof obj.authHeader === 'string' && obj.authHeader.trim() ? obj.authHeader.trim() : undefined;
    const hmacSecret =
      typeof obj.hmacSecret === 'string' && obj.hmacSecret.trim() ? obj.hmacSecret.trim() : undefined;
    const responsePath =
      typeof obj.responsePath === 'string' && obj.responsePath.trim()
        ? obj.responsePath.trim()
        : 'content';
    return {
      id,
      name,
      kind: 'webhook',
      enabled,
      timeoutMs,
      url,
      authHeader,
      hmacSecret,
      responsePath,
      isReferee,
      createdAt,
    };
  }

  const baseUrl = typeof obj.baseUrl === 'string' ? obj.baseUrl.trim() : '';
  const model = typeof obj.model === 'string' ? obj.model.trim() : '';
  if (!baseUrl || !model) return null;
  const apiKey = typeof obj.apiKey === 'string' ? obj.apiKey : '';
  const temperature =
    typeof obj.temperature === 'number' && Number.isFinite(obj.temperature)
      ? obj.temperature
      : undefined;
  return {
    id,
    name,
    kind: 'openai_compatible',
    enabled,
    timeoutMs,
    baseUrl,
    apiKey,
    model,
    temperature,
    isReferee,
    createdAt,
  };
}

export function readLocalProviders(filePath: string = PROVIDERS_LOCAL_PATH): LocalProviderConfig[] {
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = fs.readFileSync(filePath, 'utf-8').replace(/^\uFEFF/, '');
    const parsed = JSON.parse(raw) as { providers?: unknown[] } | unknown[];
    const list = Array.isArray(parsed) ? parsed : parsed.providers;
    if (!Array.isArray(list)) return [];
    const normalized: LocalProviderConfig[] = [];
    for (const item of list) {
      const valid = normalizeLocalProvider(item);
      if (valid) normalized.push(valid);
    }
    return normalized;
  } catch {
    return [];
  }
}

export function writeLocalProviders(
  providers: LocalProviderConfig[],
  filePath: string = PROVIDERS_LOCAL_PATH
): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(
    filePath,
    `${JSON.stringify({ schemaVersion: '0.2', providers }, null, 2)}\n`,
    'utf-8'
  );
}

export interface UpsertProviderInput {
  id?: string;
  kind?: AgentAdapterKind;
  name: string;
  enabled?: boolean;
  timeoutMs?: number;
  isReferee?: boolean;
  // openai_compatible
  baseUrl?: string;
  apiKey?: string;
  model?: string;
  temperature?: number;
  // local_cli
  command?: string;
  args?: string[];
  inputMode?: 'stdin' | 'file';
  cwd?: string;
  envAllowlist?: string[];
  // webhook
  url?: string;
  authHeader?: string;
  hmacSecret?: string;
  responsePath?: string;
}

export function upsertLocalProvider(
  input: UpsertProviderInput,
  filePath: string = PROVIDERS_LOCAL_PATH
): LocalProviderConfig {
  const name = (input.name ?? '').trim();
  const kind: AgentAdapterKind =
    input.kind === 'local_cli' || input.kind === 'webhook' || input.kind === 'openai_compatible'
      ? input.kind
      : 'openai_compatible';
  const enabled = input.enabled !== false;
  const timeoutMs = parseTimeoutMs(input.timeoutMs);

  if (!name) {
    throw new Error('Provider 名称为必填项。');
  }

  const providers = readLocalProviders(filePath);
  const existingIdx = input.id ? providers.findIndex((p) => p.id === input.id) : -1;
  const prev = existingIdx >= 0 ? providers[existingIdx] : null;
  const id = prev?.id ?? `prov_${crypto.randomBytes(3).toString('hex')}`;
  const createdAt = prev?.createdAt ?? new Date().toISOString();

  let nextConfig: LocalProviderConfig;

  if (kind === 'local_cli') {
    const command = (input.command ?? '').trim();
    if (!command) {
      throw new Error('Local CLI 的 command（可执行命令）为必填项。');
    }
    const args = Array.isArray(input.args)
      ? input.args.filter((a): a is string => typeof a === 'string')
      : [];
    const inputMode = input.inputMode === 'file' ? 'file' : 'stdin';
    const cwd = (input.cwd ?? '').trim() || undefined;
    const envAllowlist = parseStringArray(input.envAllowlist);
    const cliConfig: LocalCliAgentConfig = {
      id,
      name,
      kind: 'local_cli',
      enabled,
      timeoutMs,
      command,
      args,
      inputMode,
      cwd,
      envAllowlist: envAllowlist.length > 0 ? envAllowlist : undefined,
      isReferee: false,
      createdAt,
    };
    nextConfig = cliConfig;
  } else if (kind === 'webhook') {
    const url = (input.url ?? '').trim();
    if (!url || !/^https?:\/\//i.test(url)) {
      throw new Error('Webhook 的 URL 必须以 http:// 或 https:// 开头。');
    }
    const prevWebhook = prev?.kind === 'webhook' ? prev : null;
    const incomingAuth = (input.authHeader ?? '').trim();
    const incomingSecret = (input.hmacSecret ?? '').trim();
    const responsePath = (input.responsePath ?? '').trim() || 'content';
    const webhookConfig: WebhookAgentConfig = {
      id,
      name,
      kind: 'webhook',
      enabled,
      timeoutMs,
      url,
      authHeader: incomingAuth || prevWebhook?.authHeader,
      hmacSecret: incomingSecret || prevWebhook?.hmacSecret,
      responsePath,
      isReferee: false,
      createdAt,
    };
    nextConfig = webhookConfig;
  } else {
    const baseUrl = (input.baseUrl ?? '').trim();
    const model = (input.model ?? '').trim();
    if (!baseUrl || !model) {
      throw new Error('Provider 名称、Base URL 和模型名均为必填项。');
    }
    const prevOpenAI = prev?.kind === 'openai_compatible' ? prev : null;
    const incomingKey = (input.apiKey ?? '').trim();
    const openaiConfig: OpenAICompatibleAgentConfig = {
      id,
      name,
      kind: 'openai_compatible',
      enabled,
      timeoutMs,
      baseUrl,
      apiKey: incomingKey.length > 0 ? incomingKey : prevOpenAI?.apiKey || 'ollama',
      model,
      temperature:
        typeof input.temperature === 'number' && Number.isFinite(input.temperature)
          ? input.temperature
          : prevOpenAI?.temperature,
      isReferee: Boolean(input.isReferee),
      createdAt,
    };
    nextConfig = openaiConfig;
  }

  if (existingIdx >= 0) {
    providers[existingIdx] = nextConfig;
  } else {
    providers.push(nextConfig);
  }

  if (nextConfig.kind === 'openai_compatible' && nextConfig.isReferee) {
    for (const p of providers) {
      if (p.id !== nextConfig.id && p.kind === 'openai_compatible') {
        p.isReferee = false;
      }
    }
  }

  writeLocalProviders(providers, filePath);
  return nextConfig;
}

export function deleteLocalProvider(id: string, filePath: string = PROVIDERS_LOCAL_PATH): boolean {
  const providers = readLocalProviders(filePath);
  const next = providers.filter((p) => p.id !== id);
  if (next.length === providers.length) return false;
  writeLocalProviders(next, filePath);
  return true;
}

export function toPublicProvider(p: LocalProviderConfig): PublicProviderSummary {
  if (p.kind === 'local_cli') {
    const argPreview = p.args.length > 0 ? ` ${p.args.join(' ')}` : '';
    return {
      id: p.id,
      name: p.name,
      kind: 'local_cli',
      enabled: p.enabled,
      timeoutMs: p.timeoutMs,
      baseUrl: `${p.command}${argPreview}`,
      model: `CLI · ${p.inputMode}`,
      hasApiKey: false,
      maskedApiKey: p.inputMode,
      source: 'local',
      isReferee: false,
      command: p.command,
      args: p.args,
      inputMode: p.inputMode,
      cwd: p.cwd,
      envAllowlist: p.envAllowlist,
    };
  }

  if (p.kind === 'webhook') {
    return {
      id: p.id,
      name: p.name,
      kind: 'webhook',
      enabled: p.enabled,
      timeoutMs: p.timeoutMs,
      baseUrl: p.url,
      model: `Webhook · ${p.responsePath || 'content'}`,
      hasApiKey: Boolean(p.authHeader),
      maskedApiKey: p.authHeader ? maskApiKey(p.authHeader) : '(no auth)',
      source: 'local',
      isReferee: false,
      url: p.url,
      hasAuthHeader: Boolean(p.authHeader),
      maskedAuthHeader: p.authHeader ? maskApiKey(p.authHeader) : undefined,
      hasHmacSecret: Boolean(p.hmacSecret),
      responsePath: p.responsePath || 'content',
    };
  }

  return {
    id: p.id,
    name: p.name,
    kind: 'openai_compatible',
    enabled: p.enabled,
    timeoutMs: p.timeoutMs,
    baseUrl: p.baseUrl,
    model: p.model,
    hasApiKey: Boolean(p.apiKey && p.apiKey.trim().length > 0),
    maskedApiKey: maskApiKey(p.apiKey ?? ''),
    source: 'local',
    isReferee: Boolean(p.isReferee),
  };
}

export function listPublicProviders(): PublicProviderSummary[] {
  const result: PublicProviderSummary[] = [];

  if (isEnvByokConfigured()) {
    const envModel = cleanEnv(process.env.LLM_DEFAULT_MODEL) || 'gpt-4o-mini';
    const envKey = cleanEnv(process.env.LLM_API_KEY);
    result.push({
      id: 'env_default',
      name: 'ENV Default (.env.local)',
      kind: 'openai_compatible',
      enabled: true,
      baseUrl: cleanEnv(process.env.LLM_BASE_URL),
      model: envModel,
      hasApiKey: true,
      maskedApiKey: maskApiKey(envKey),
      source: 'env',
      isReferee: false,
    });
  }

  for (const local of readLocalProviders()) {
    result.push(toPublicProvider(local));
  }

  return result;
}

export function hasAnyApiProvider(): boolean {
  return isEnvByokConfigured() || readLocalProviders().some((p) => p.enabled !== false);
}

export interface ResolvedProvider {
  id: string;
  name: string;
  kind: AgentAdapterKind;
  baseUrl: string;
  apiKey: string;
  model: string;
  source: 'local' | 'env';
  config: AgentProviderConfig;
}

function wrapLocalResolved(hit: LocalProviderConfig): ResolvedProvider {
  if (hit.kind === 'local_cli') {
    return {
      id: hit.id,
      name: hit.name,
      kind: 'local_cli',
      baseUrl: hit.command,
      apiKey: '',
      model: `CLI(${hit.command})`,
      source: 'local',
      config: hit,
    };
  }
  if (hit.kind === 'webhook') {
    return {
      id: hit.id,
      name: hit.name,
      kind: 'webhook',
      baseUrl: hit.url,
      apiKey: hit.authHeader ?? '',
      model: 'Webhook',
      source: 'local',
      config: hit,
    };
  }
  return {
    id: hit.id,
    name: hit.name,
    kind: 'openai_compatible',
    baseUrl: hit.baseUrl,
    apiKey: hit.apiKey || 'ollama',
    model: hit.model,
    source: 'local',
    config: hit,
  };
}

function buildEnvResolved(preferReferee: boolean): ResolvedProvider | null {
  if (!isEnvByokConfigured()) return null;
  const defaultModel = cleanEnv(process.env.LLM_DEFAULT_MODEL) || 'gpt-4o-mini';
  const refModel = cleanEnv(process.env.LLM_REFEREE_MODEL);
  const model = preferReferee && !isPlaceholder(refModel) ? refModel : defaultModel;
  const baseUrl = cleanEnv(process.env.LLM_BASE_URL);
  const apiKey = cleanEnv(process.env.LLM_API_KEY);
  const config: OpenAICompatibleAgentConfig = {
    id: 'env_default',
    name: 'ENV Default',
    kind: 'openai_compatible',
    enabled: true,
    baseUrl,
    apiKey,
    model,
  };
  return {
    id: 'env_default',
    name: 'ENV Default',
    kind: 'openai_compatible',
    baseUrl,
    apiKey,
    model,
    source: 'env',
    config,
  };
}

export function resolveProviderConfig(
  providerId?: string,
  preferReferee = false
): ResolvedProvider | null {
  const locals = readLocalProviders().filter((p) => p.enabled !== false);

  if (providerId === 'env_default') {
    return buildEnvResolved(preferReferee);
  }

  if (providerId && providerId !== 'bridge') {
    const hit = locals.find((p) => p.id === providerId);
    if (hit) {
      return wrapLocalResolved(hit);
    }
  }

  if (preferReferee) {
    const refereeLocal = locals.find((p) => p.kind === 'openai_compatible' && p.isReferee);
    if (refereeLocal) {
      return wrapLocalResolved(refereeLocal);
    }
  }

  const envResolved = buildEnvResolved(preferReferee);
  if (envResolved) return envResolved;

  if (preferReferee) {
    const firstOpenAI = locals.find((p) => p.kind === 'openai_compatible');
    if (firstOpenAI) return wrapLocalResolved(firstOpenAI);
  }

  if (locals.length > 0) {
    return wrapLocalResolved(locals[0]);
  }

  return null;
}
