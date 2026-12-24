import crypto from 'node:crypto';
import type { AgentInvocation, AgentRunResult, WebhookAgentConfig } from '../types';

const DEFAULT_TIMEOUT_MS = 180_000;

export function extractDotPath(payload: unknown, dotPath: string): unknown {
  const segments = dotPath
    .split('.')
    .map((s) => s.trim())
    .filter(Boolean);

  let current: unknown = payload;
  for (const segment of segments) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return undefined;
    }
    current = (current as Record<string, unknown>)[segment];
  }
  return current;
}

export function computeWebhookSignature(rawBody: string, secret: string): string {
  const hex = crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
  return `sha256=${hex}`;
}

export async function runWebhookAgent(
  config: WebhookAgentConfig,
  invocation: AgentInvocation
): Promise<AgentRunResult> {
  const startedAt = Date.now();
  const timeoutMs = invocation.timeoutMs ?? config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const responsePath = (config.responsePath ?? '').trim() || 'content';

  const rawBody = JSON.stringify({
    taskId: invocation.taskId,
    slotId: invocation.slotId,
    systemPrompt: invocation.systemPrompt,
    userPrompt: invocation.userPrompt,
  });

  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
  };

  if (config.authHeader && config.authHeader.trim()) {
    headers.Authorization = config.authHeader.trim();
  }

  if (config.hmacSecret && config.hmacSecret.trim()) {
    headers['X-FateOps-Signature'] = computeWebhookSignature(rawBody, config.hmacSecret.trim());
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  timer.unref?.();

  try {
    const res = await fetch(config.url, {
      method: 'POST',
      headers,
      body: rawBody,
      signal: controller.signal,
    });

    const responseText = await res.text();
    if (!res.ok) {
      const snippet = responseText.trim().slice(0, 300);
      throw new Error(`Webhook 返回 HTTP ${res.status}${snippet ? `：${snippet}` : ''}`);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(responseText);
    } catch {
      throw new Error('Webhook 响应不是合法 JSON。');
    }

    const extracted = extractDotPath(parsed, responsePath);
    if (typeof extracted !== 'string' || extracted.trim().length === 0) {
      throw new Error(`Webhook 响应字段 "${responsePath}" 缺失、非字符串或为空。`);
    }

    return {
      content: extracted.trim(),
      adapterKind: 'webhook',
      durationMs: Date.now() - startedAt,
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(`Webhook 请求超时（>${timeoutMs}ms）。`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
