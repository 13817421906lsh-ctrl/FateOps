import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { LocalProviderConfig, PublicProviderSummary } from './types';

export const PROVIDERS_LOCAL_PATH = path.join(process.cwd(), 'config', 'providers.local.json');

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

export function readLocalProviders(): LocalProviderConfig[] {
  if (!fs.existsSync(PROVIDERS_LOCAL_PATH)) return [];
  try {
    const raw = fs.readFileSync(PROVIDERS_LOCAL_PATH, 'utf-8').replace(/^\uFEFF/, '');
    const parsed = JSON.parse(raw) as { providers?: LocalProviderConfig[] } | LocalProviderConfig[];
    const list = Array.isArray(parsed) ? parsed : parsed.providers;
    if (!Array.isArray(list)) return [];
    return list.filter(
      (p) =>
        p &&
        typeof p.id === 'string' &&
        typeof p.name === 'string' &&
        typeof p.baseUrl === 'string' &&
        typeof p.model === 'string'
    );
  } catch {
    return [];
  }
}

export function writeLocalProviders(providers: LocalProviderConfig[]): void {
  fs.mkdirSync(path.dirname(PROVIDERS_LOCAL_PATH), { recursive: true });
  fs.writeFileSync(
    PROVIDERS_LOCAL_PATH,
    `${JSON.stringify({ schemaVersion: '0.1', providers }, null, 2)}\n`,
    'utf-8'
  );
}

export function upsertLocalProvider(input: {
  id?: string;
  name: string;
  baseUrl: string;
  apiKey?: string;
  model: string;
  isReferee?: boolean;
}): LocalProviderConfig {
  const name = input.name.trim();
  const baseUrl = input.baseUrl.trim();
  const model = input.model.trim();
  if (!name || !baseUrl || !model) {
    throw new Error('Provider 名称、Base URL 和模型名均为必填项。');
  }

  const providers = readLocalProviders();
  const existingIdx = input.id ? providers.findIndex((p) => p.id === input.id) : -1;
  const incomingKey = (input.apiKey ?? '').trim();

  if (existingIdx >= 0) {
    const prev = providers[existingIdx];
    const updated: LocalProviderConfig = {
      ...prev,
      name,
      baseUrl,
      model,
      apiKey: incomingKey.length > 0 ? incomingKey : prev.apiKey,
      isReferee: Boolean(input.isReferee),
    };
    providers[existingIdx] = updated;
    if (updated.isReferee) {
      for (let i = 0; i < providers.length; i++) {
        if (i !== existingIdx) providers[i].isReferee = false;
      }
    }
    writeLocalProviders(providers);
    return updated;
  }

  const created: LocalProviderConfig = {
    id: `prov_${crypto.randomBytes(3).toString('hex')}`,
    name,
    baseUrl,
    apiKey: incomingKey || 'ollama',
    model,
    isReferee: Boolean(input.isReferee),
    createdAt: new Date().toISOString(),
  };

  if (created.isReferee) {
    for (const p of providers) p.isReferee = false;
  }
  providers.push(created);
  writeLocalProviders(providers);
  return created;
}

export function deleteLocalProvider(id: string): boolean {
  const providers = readLocalProviders();
  const next = providers.filter((p) => p.id !== id);
  if (next.length === providers.length) return false;
  writeLocalProviders(next);
  return true;
}

export function toPublicProvider(p: LocalProviderConfig): PublicProviderSummary {
  return {
    id: p.id,
    name: p.name,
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
  return isEnvByokConfigured() || readLocalProviders().length > 0;
}

export interface ResolvedProvider {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  source: 'local' | 'env';
}

export function resolveProviderConfig(
  providerId?: string,
  preferReferee = false
): ResolvedProvider | null {
  const locals = readLocalProviders();

  if (providerId === 'env_default') {
    if (!isEnvByokConfigured()) return null;
    const defaultModel = cleanEnv(process.env.LLM_DEFAULT_MODEL) || 'gpt-4o-mini';
    const refModel = cleanEnv(process.env.LLM_REFEREE_MODEL);
    return {
      id: 'env_default',
      name: 'ENV Default',
      baseUrl: cleanEnv(process.env.LLM_BASE_URL),
      apiKey: cleanEnv(process.env.LLM_API_KEY),
      model: preferReferee && !isPlaceholder(refModel) ? refModel : defaultModel,
      source: 'env',
    };
  }

  if (providerId && providerId !== 'bridge') {
    const hit = locals.find((p) => p.id === providerId);
    if (hit) {
      return {
        id: hit.id,
        name: hit.name,
        baseUrl: hit.baseUrl,
        apiKey: hit.apiKey || 'ollama',
        model: hit.model,
        source: 'local',
      };
    }
  }

  if (preferReferee) {
    const refereeLocal = locals.find((p) => p.isReferee);
    if (refereeLocal) {
      return {
        id: refereeLocal.id,
        name: refereeLocal.name,
        baseUrl: refereeLocal.baseUrl,
        apiKey: refereeLocal.apiKey || 'ollama',
        model: refereeLocal.model,
        source: 'local',
      };
    }
  }

  if (isEnvByokConfigured()) {
    const defaultModel = cleanEnv(process.env.LLM_DEFAULT_MODEL) || 'gpt-4o-mini';
    const refModel = cleanEnv(process.env.LLM_REFEREE_MODEL);
    return {
      id: 'env_default',
      name: 'ENV Default',
      baseUrl: cleanEnv(process.env.LLM_BASE_URL),
      apiKey: cleanEnv(process.env.LLM_API_KEY),
      model: preferReferee && !isPlaceholder(refModel) ? refModel : defaultModel,
      source: 'env',
    };
  }

  if (locals.length > 0) {
    const first = locals[0];
    return {
      id: first.id,
      name: first.name,
      baseUrl: first.baseUrl,
      apiKey: first.apiKey || 'ollama',
      model: first.model,
      source: 'local',
    };
  }

  return null;
}
