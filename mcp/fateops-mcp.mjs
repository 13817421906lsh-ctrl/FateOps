#!/usr/bin/env node
/**
 * FateOps Zero-Dependency MCP Server (JSON-RPC 2.0 over stdio)
 *
 * Uses Node.js built-in modules and global fetch only (no npm dependencies).
 *
 * Environment variables:
 *   FATEOPS_BASE_URL   Base URL of a FateOps instance (default: https://fate-ops.vercel.app)
 *   FATEOPS_LEASE_KEY  Optional fo_lease_xxx key used by hire_twin when omitted in tool args
 */

import path from 'node:path';
import readline from 'node:readline';
import { pathToFileURL } from 'node:url';

export const PROTOCOL_VERSION = '2024-11-05';
export const DEFAULT_BASE_URL = 'https://fate-ops.vercel.app';
export const SERVER_INFO = {
  name: 'fateops-mcp',
  version: '2.0.0',
};

export const MCP_TOOLS = [
  {
    name: 'list_twins',
    description:
      'List sanitized public AI digital twins from the FateOps Talent Hub. Supports filtering by industry, capability level, MBTI, gold rating, and keyword.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        industry: {
          type: 'string',
          description:
            'Industry ID filter (e.g. product_design, ai_engineering, investing_mental_models, startup_leverage, science_education, writing_media, legal_governance, consumer_brand, health_psychology, arts_philosophy).',
        },
        level: {
          type: 'string',
          enum: ['L1', 'L2', 'L3', 'L4', 'L5'],
          description: 'Capability tier filter (L1-L5).',
        },
        mbti: {
          type: 'string',
          description: 'MBTI filter (e.g. INTJ, ENTJ, INTP, ENTP).',
        },
        goldOnly: {
          type: 'boolean',
          description: 'Return only Gold Employees (>=3 user reviews averaging >=4.5).',
        },
        q: {
          type: 'string',
          description: 'Free-text keyword query matching name, tagline, or specialties.',
        },
      },
    },
  },
  {
    name: 'hire_twin',
    description:
      'Send a task prompt to a FateOps AI digital twin via the OpenAI-compatible Lease Gateway (POST /api/v1/chat/completions). Requires a revocable fo_lease_xxx key via args.leaseKey or FATEOPS_LEASE_KEY.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['twinId', 'prompt'],
      properties: {
        twinId: {
          type: 'string',
          description: 'Target digital twin ID (e.g. sample_craft_product). Optional fateops/ prefix is stripped automatically.',
        },
        prompt: {
          type: 'string',
          description: 'Question or task prompt to send to the digital twin.',
        },
        leaseKey: {
          type: 'string',
          description:
            'Optional FateOps Lease API Key (fo_lease_xxx). Overrides FATEOPS_LEASE_KEY env var for this call only.',
        },
        locale: {
          type: 'string',
          enum: ['en', 'zh'],
          description: 'Optional preferred response locale hint.',
        },
      },
    },
  },
  {
    name: 'list_topics',
    description:
      'List curated bilingual Roundtable starter topics along with suggested digital twin guest IDs.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        topicId: {
          type: 'string',
          description: 'Optional topic ID filter (e.g. topic_product_focus, topic_ai_security).',
        },
      },
    },
  },
];

export function normalizeBaseUrl(raw) {
  const candidate = String(raw ?? '').trim() || DEFAULT_BASE_URL;
  const trimmed = candidate.replace(/\/+$/, '');
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Invalid FATEOPS_BASE_URL: "${candidate}" (must be http:// or https://).`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Invalid FATEOPS_BASE_URL protocol: "${parsed.protocol}" (expected http: or https:).`);
  }
  return trimmed;
}

export function redactSecret(text, secrets = []) {
  let output = String(text ?? '');
  for (const secret of secrets) {
    if (typeof secret === 'string' && secret.trim().length >= 4) {
      output = output.split(secret.trim()).join('[REDACTED]');
    }
  }
  output = output.replace(/fo_lease_[A-Za-z0-9_-]+/g, '[REDACTED]');
  output = output.replace(/Bearer\s+\S+/gi, 'Bearer [REDACTED]');
  return output;
}

function makeTextResult(text, isError = false) {
  return {
    content: [{ type: 'text', text }],
    isError,
  };
}

function makeJsonRpcError(id, code, message) {
  return {
    jsonrpc: '2.0',
    id,
    error: { code, message },
  };
}

function safeTwinUrl(baseUrl, twinId) {
  return `${baseUrl}/twins/${encodeURIComponent(String(twinId ?? ''))}`;
}

async function readJsonSafe(response) {
  const raw = await response.text();
  if (!raw) return { data: null, raw: '' };
  try {
    return { data: JSON.parse(raw), raw };
  } catch {
    return { data: null, raw };
  }
}

export function createMcpHandler(options = {}) {
  const env = options.env ?? process.env;
  const baseUrl = normalizeBaseUrl(options.baseUrl ?? env.FATEOPS_BASE_URL ?? DEFAULT_BASE_URL);
  const defaultLeaseKey = String(options.leaseKey ?? env.FATEOPS_LEASE_KEY ?? '').trim();
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;

  if (typeof fetchImpl !== 'function') {
    throw new Error('Global fetch is unavailable. Use Node.js 18+ or pass fetchImpl.');
  }

  async function callListTwins(rawArgs) {
    const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {};
    const params = new URLSearchParams();
    if (typeof args.industry === 'string' && args.industry.trim()) {
      params.set('industry', args.industry.trim());
    }
    if (typeof args.level === 'string' && args.level.trim()) {
      params.set('level', args.level.trim());
    }
    if (typeof args.mbti === 'string' && args.mbti.trim()) {
      params.set('mbti', args.mbti.trim());
    }
    if (args.goldOnly === true) {
      params.set('goldOnly', 'true');
    }
    if (typeof args.q === 'string' && args.q.trim()) {
      params.set('q', args.q.trim());
    }

    const qs = params.toString();
    const url = `${baseUrl}/api/twins${qs ? `?${qs}` : ''}`;

    let response;
    try {
      response = await fetchImpl(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
    } catch (err) {
      const msg = redactSecret(err instanceof Error ? err.message : 'Network error', [defaultLeaseKey]);
      return makeTextResult(`Failed to list twins from FateOps: ${msg}`, true);
    }

    const { data, raw } = await readJsonSafe(response);
    if (!response.ok) {
      const errMsg =
        (data && typeof data.error === 'string' && data.error) ||
        (data && data.error && typeof data.error.message === 'string' && data.error.message) ||
        raw.slice(0, 240) ||
        `HTTP ${response.status}`;
      return makeTextResult(
        `FateOps /api/twins error (HTTP ${response.status}): ${redactSecret(errMsg, [defaultLeaseKey])}`,
        true
      );
    }

    const rawTwins = Array.isArray(data?.twins) ? data.twins : [];
    const twins = rawTwins.map((t) => ({
      id: t.id,
      name: t.name,
      tagline: t.tagline,
      twinOrigin: t.twinOrigin ?? (t.isDemo ? 'sample_template' : 'local_user'),
      industryId: t.industryId,
      professionId: t.professionId,
      capabilityLevel: t.capabilityLevel,
      currentMbti: t.currentMbti ?? null,
      age: t.age ?? null,
      ageStage: t.ageStage ?? null,
      specialties: Array.isArray(t.specialties) ? t.specialties : [],
      stats: t.stats ?? null,
      hasExternalUpstream: Boolean(t.hasExternalUpstream),
      publicUrl: safeTwinUrl(baseUrl, t.id),
    }));

    return makeTextResult(JSON.stringify({ count: twins.length, baseUrl, twins }, null, 2), false);
  }

  async function callHireTwin(rawArgs) {
    const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {};
    const rawTwinId = typeof args.twinId === 'string' ? args.twinId.trim() : '';
    const twinId = rawTwinId.startsWith('fateops/')
      ? rawTwinId.slice('fateops/'.length).trim()
      : rawTwinId;
    const prompt = typeof args.prompt === 'string' ? args.prompt.trim() : '';
    const argLeaseKey = typeof args.leaseKey === 'string' ? args.leaseKey.trim() : '';
    const effectiveKey = argLeaseKey || defaultLeaseKey;
    const secrets = [argLeaseKey, defaultLeaseKey].filter(Boolean);

    if (!twinId) {
      return makeTextResult('Missing required parameter: twinId.', true);
    }
    if (!prompt) {
      return makeTextResult('Missing required parameter: prompt.', true);
    }
    if (!effectiveKey) {
      return makeTextResult(
        'Missing lease key: provide args.leaseKey or set the FATEOPS_LEASE_KEY environment variable (mint a revocable fo_lease_xxx key in FateOps -> Deploy to My Agent).',
        true
      );
    }

    const body = {
      model: `fateops/${twinId}`,
      stream: false,
      messages: [{ role: 'user', content: prompt }],
    };
    if (args.locale === 'en' || args.locale === 'zh') {
      body.locale = args.locale;
    }

    let response;
    try {
      response = await fetchImpl(`${baseUrl}/api/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${effectiveKey}`,
        },
        body: JSON.stringify(body),
      });
    } catch (err) {
      const msg = redactSecret(err instanceof Error ? err.message : 'Network error', secrets);
      return makeTextResult(`FateOps hire_twin request failed: ${msg}`, true);
    }

    const { data, raw } = await readJsonSafe(response);
    if (!response.ok) {
      const code =
        data && data.error && typeof data.error.code === 'string' ? data.error.code : '';
      const serverMsg =
        (data && data.error && typeof data.error.message === 'string' && data.error.message) ||
        (data && typeof data.error === 'string' && data.error) ||
        raw.slice(0, 240) ||
        `HTTP ${response.status}`;
      const codeSuffix = code ? ` [${code}]` : '';
      return makeTextResult(
        `FateOps Lease Gateway error (HTTP ${response.status}${codeSuffix}): ${redactSecret(serverMsg, secrets)}`,
        true
      );
    }

    const choiceContent = data?.choices?.[0]?.message?.content;
    if (typeof choiceContent === 'string') {
      return makeTextResult(redactSecret(choiceContent, secrets), false);
    }

    return makeTextResult(
      redactSecret(
        raw ? raw.slice(0, 2000) : 'Empty completion returned by FateOps Lease Gateway.',
        secrets
      ),
      true
    );
  }

  async function callListTopics(rawArgs) {
    const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {};
    const url = `${baseUrl}/api/topics`;

    let response;
    try {
      response = await fetchImpl(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
    } catch (err) {
      const msg = redactSecret(err instanceof Error ? err.message : 'Network error', [defaultLeaseKey]);
      return makeTextResult(`Failed to list Roundtable topics from FateOps: ${msg}`, true);
    }

    const { data, raw } = await readJsonSafe(response);
    if (!response.ok) {
      const errMsg =
        (data && typeof data.error === 'string' && data.error) ||
        raw.slice(0, 240) ||
        `HTTP ${response.status}`;
      return makeTextResult(
        `FateOps /api/topics error (HTTP ${response.status}): ${redactSecret(errMsg, [defaultLeaseKey])}`,
        true
      );
    }

    const rawTopics = Array.isArray(data?.topics) ? data.topics : [];
    const requestedTopicId =
      typeof args.topicId === 'string' && args.topicId.trim() ? args.topicId.trim() : '';
    const topics = requestedTopicId
      ? rawTopics.filter((item) => item && item.id === requestedTopicId)
      : rawTopics;

    return makeTextResult(JSON.stringify({ count: topics.length, baseUrl, topics }, null, 2), false);
  }

  async function handleMessage(message) {
    if (!message || typeof message !== 'object' || Array.isArray(message)) {
      return makeJsonRpcError(null, -32600, 'Invalid Request: expected JSON-RPC 2.0 object.');
    }

    const hasId = Object.prototype.hasOwnProperty.call(message, 'id') && message.id !== undefined;
    const id = hasId ? message.id : null;

    if (message.jsonrpc !== '2.0' || typeof message.method !== 'string' || !message.method) {
      return makeJsonRpcError(id, -32600, 'Invalid Request: jsonrpc "2.0" and method are required.');
    }

    // Notifications (no id) must not receive a response frame
    if (!hasId) {
      return null;
    }

    try {
      switch (message.method) {
        case 'initialize':
          return {
            jsonrpc: '2.0',
            id,
            result: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: {
                tools: {},
              },
              serverInfo: SERVER_INFO,
            },
          };

        case 'ping':
          return {
            jsonrpc: '2.0',
            id,
            result: {},
          };

        case 'tools/list':
          return {
            jsonrpc: '2.0',
            id,
            result: {
              tools: MCP_TOOLS,
            },
          };

        case 'tools/call': {
          const params = message.params && typeof message.params === 'object' ? message.params : {};
          const toolName = typeof params.name === 'string' ? params.name : '';
          const toolArgs = params.arguments;

          if (toolName === 'list_twins') {
            return { jsonrpc: '2.0', id, result: await callListTwins(toolArgs) };
          }
          if (toolName === 'hire_twin') {
            return { jsonrpc: '2.0', id, result: await callHireTwin(toolArgs) };
          }
          if (toolName === 'list_topics') {
            return { jsonrpc: '2.0', id, result: await callListTopics(toolArgs) };
          }
          return makeJsonRpcError(id, -32602, `Unknown tool: ${toolName || '(missing name)'}`);
        }

        default:
          return makeJsonRpcError(id, -32601, `Method not found: ${message.method}`);
      }
    } catch (err) {
      const safeErr = redactSecret(
        err instanceof Error ? err.message : 'Internal server error',
        [defaultLeaseKey]
      );
      return makeJsonRpcError(id, -32603, safeErr);
    }
  }

  async function handleRawLine(line) {
    const trimmed = String(line ?? '').trim();
    if (!trimmed) return null;

    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return makeJsonRpcError(null, -32700, 'Parse error: invalid JSON.');
    }

    return handleMessage(parsed);
  }

  return {
    baseUrl,
    handleMessage,
    handleRawLine,
  };
}

export async function startStdioServer(options = {}) {
  const handler = createMcpHandler(options);
  const input = options.input ?? process.stdin;
  const output = options.output ?? process.stdout;
  const rl = readline.createInterface({
    input,
    crlfDelay: Infinity,
  });

  for await (const line of rl) {
    const response = await handler.handleRawLine(line);
    if (response !== null) {
      output.write(`${JSON.stringify(response)}\n`);
    }
  }
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  startStdioServer().catch((err) => {
    const safeMsg = redactSecret(err instanceof Error ? err.message : String(err), [
      process.env.FATEOPS_LEASE_KEY,
    ]);
    process.stderr.write(`[fateops-mcp] Fatal error: ${safeMsg}\n`);
    process.exit(1);
  });
}
