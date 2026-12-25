import crypto from 'node:crypto';
import { assembleBundlePrompt } from './agent-bundle';
import { assembleTwinSystemPrompt, getAgentTwin } from './agent-twins';
import { appendGatewayAuditEntry, GATEWAY_AUDIT_FILE_PATH } from './gateway-audit';
import {
  checkTwinLease,
  containsExtractionLeak,
  wrapWithAntiExtractionGuard,
} from './hire-gateway';
import {
  AGE_STAGES,
  CAPABILITY_TIERS,
  getIndustryLabel,
  getProfessionLabel,
  getZodiacLabel,
} from './i18n';
import {
  findLeaseRecordByBearer,
  recordLeaseKeyUsage,
} from './lease-keys';
import { executeAgent } from './llm-client';
import { readLocalProviders } from './providers-store';
import type {
  AgentInvocation,
  AgentProviderConfig,
  AgentRunResult,
  AgentTwinProfile,
  Locale,
  TwinUpstreamProtocol,
} from './types';

export type TwinExecutorFn = (
  config: AgentProviderConfig,
  invocation: AgentInvocation
) => Promise<AgentRunResult>;

export function buildLocalPreviewDeliverable(
  twin: AgentTwinProfile,
  prompt: string,
  locale: Locale,
  bundleSummary?: string
): string {
  const tier = CAPABILITY_TIERS[twin.capabilityLevel]?.[locale] ?? twin.capabilityLevel;
  const industry = getIndustryLabel(twin.industryId, locale);
  const profession = getProfessionLabel(twin.industryId, twin.professionId, locale);
  const stage = twin.ageStage ? (AGE_STAGES[twin.ageStage]?.label[locale] ?? twin.ageStage) : '';
  const zodiac = twin.zodiac ? getZodiacLabel(twin.zodiac, locale) : '';
  const personaSummary = [
    twin.age !== undefined ? (locale === 'zh' ? `${twin.age}岁` : `Age ${twin.age}`) : '',
    stage,
    twin.currentMbti ?? '',
    zodiac,
  ]
    .filter(Boolean)
    .join(' · ');

  if (locale === 'zh') {
    const lines = [
      `# ${twin.name}（${twin.tagline}）— 本地预览交付`,
      '',
      `> 当前分身未绑定在线执行器（或对应 Provider 未启用），以下为基于「${tier} · ${industry} / ${profession}」及「${personaSummary || '动态人设'}」生成的结构化预览回复。可在右上角 **执行器 / Agents** 抽屉中配置 OpenAI / DeepSeek / Claude 兼容接口以启用真实模型执行。`,
      '',
      '## 1. 任务拆解与核心判断',
      `- **收到需求**：${prompt}`,
      `- **专业视角**：基于 ${profession}（${tier}）的行业经验与风险边界，建议先明确可验收的交付标准与关键约束，避免泛化描述。`,
      `- **人设风格**：以 ${twin.currentMbti || '动态'} 决策风格结合「${stage || '当前职业阶段'}」心智模型推进——先抓主要矛盾与结构性风险，再给出可执行清单。`,
      '',
      '## 2. 建议执行路径',
      '1. **基线核验**：盘点现有输入材料、关键指标与边界条件，列出 3 条最易踩坑的假设。',
      '2. **方案与权衡**：输出主推荐方案及 1 个备选路径，量化成本、周期与风险敞口。',
      '3. **交付验收清单**：形成可复核的检查项（含责任人、截止节点与回滚/兜底措施）。',
      '',
      '## 3. 风险提示与下一步',
      '- 请核对上述前提是否与你的实际业务约束一致；如需接入真实大模型深度推理，请编辑本分身并绑定已启用的执行器。',
    ];
    if (bundleSummary) {
      lines.push('', `> 已挂载受保护知识包内核：${bundleSummary}`);
    }
    return lines.join('\n');
  }

  const lines = [
    `# ${twin.name} (${twin.tagline}) — Local Preview Deliverable`,
    '',
    `> This twin is not bound to an active LLM provider yet. Below is a structured local preview reflecting the **${tier}** (${industry} / ${profession}) methodology and dynamic persona (**${personaSummary || 'Dynamic Persona'}**). Configure a provider in the top-right **Agents** drawer to enable live model execution.`,
    '',
    '## 1. Scoping & Executive Framing',
    `- **Request**: ${prompt}`,
    `- **Domain Lens**: Applying ${profession} (${tier}) standards—anchor acceptance criteria, constraints, and verifiable evidence before drafting.`,
    `- **Persona Lens**: Operating with a **${twin.currentMbti || 'adaptive'}** decision profile at the **${stage || 'current'}** stage—prioritizing structural trade-offs and actionable clarity.`,
    '',
    '## 2. Recommended Execution Plan',
    '1. **Baseline Audit**: Verify current inputs, quantitative baselines, and top 3 failure assumptions.',
    '2. **Primary vs. Fallback Options**: Present a primary recommendation with explicit cost, timeline, and risk boundaries.',
    '3. **Verification Checklist**: Deliver concrete sign-off criteria with owners, milestones, and rollback guards.',
    '',
    '## 3. Risks & Next Step',
    '- Confirm the operating constraints above; bind an enabled provider on this twin to run full live reasoning.',
  ];
  if (bundleSummary) {
    lines.push('', `> Protected bundle core bound: ${bundleSummary}`);
  }
  return lines.join('\n');
}

function buildUpstreamProviderConfig(twin: AgentTwinProfile): AgentProviderConfig | null {
  if (!twin.upstreamEndpointUrl) return null;
  if (twin.upstreamProtocol === 'webhook') {
    return {
      id: `upstream_${twin.id}`,
      name: `${twin.name} Upstream`,
      kind: 'webhook',
      enabled: true,
      url: twin.upstreamEndpointUrl,
      authHeader: twin.upstreamAuthToken
        ? `${twin.upstreamAuthHeaderName ? `${twin.upstreamAuthHeaderName}: ` : ''}${twin.upstreamAuthToken}`
        : undefined,
      timeoutMs: 120_000,
    };
  }
  return {
    id: `upstream_${twin.id}`,
    name: `${twin.name} Upstream`,
    kind: 'openai_compatible',
    enabled: true,
    baseUrl: twin.upstreamEndpointUrl,
    apiKey: twin.upstreamAuthToken || 'upstream-token',
    model: twin.upstreamModel || 'gpt-4o-mini',
    timeoutMs: 120_000,
  };
}

export interface TwinExecutionOutcome {
  content: string;
  adapterKind: string;
  leakBlocked: boolean;
  durationMs?: number;
}

export async function executeTwinViaCoreOrUpstream(
  twin: AgentTwinProfile,
  prompt: string,
  locale: Locale,
  options: {
    clientScopeId?: string;
    executor?: TwinExecutorFn;
  } = {}
): Promise<TwinExecutionOutcome> {
  const runExec = options.executor ?? executeAgent;
  let baseSystemPrompt = assembleTwinSystemPrompt(twin, locale);
  let bundleSummary: string | undefined;

  if (twin.bundleId) {
    try {
      const assembled = assembleBundlePrompt(twin.bundleId, options.clientScopeId);
      if (assembled.systemPrompt) {
        baseSystemPrompt = `${baseSystemPrompt}\n\n---\n\n${assembled.systemPrompt}`;
        bundleSummary = `${twin.bundleId} (${assembled.referenceFilesIncluded.length} refs)`;
      }
    } catch {
      // Optional bundle may not exist locally
    }
  }

  const guardedSystemPrompt = wrapWithAntiExtractionGuard(baseSystemPrompt, locale);

  const applyLeakGuard = (rawContent: string) => {
    const leakCheck = containsExtractionLeak(rawContent, twin.systemInstructions);
    const upstreamLeak =
      (twin.upstreamEndpointUrl && rawContent.includes(twin.upstreamEndpointUrl)) ||
      (twin.upstreamAuthToken &&
        twin.upstreamAuthToken.length >= 6 &&
        rawContent.includes(twin.upstreamAuthToken));
    const blocked = Boolean(leakCheck.leaked || upstreamLeak);
    const content = blocked
      ? locale === 'en'
        ? '[Output Blocked by FateOps IP Guard] The response attempted to disclose protected core instructions or upstream credentials. Please rephrase your request around a concrete domain task.'
        : '[已被 FateOps 知识产权护栏拦截] 输出内容包含受保护的核心指令或上游凭据片段，已自动阻断。请围绕具体业务任务重新提问。'
      : rawContent;
    return { content, leakBlocked: blocked };
  };

  // Priority 1: Creator-configured external upstream Agent (never exposed to caller)
  const upstreamConfig = buildUpstreamProviderConfig(twin);
  if (upstreamConfig) {
    const res = await runExec(upstreamConfig, {
      taskId: 'twin_route',
      slotId: twin.id,
      systemPrompt: guardedSystemPrompt,
      userPrompt: prompt,
    });
    const safe = applyLeakGuard(res.content);
    return {
      content: safe.content,
      adapterKind: `upstream_${upstreamConfig.kind}`,
      leakBlocked: safe.leakBlocked,
      durationMs: res.durationMs,
    };
  }

  // Priority 2: Bound local enabled Provider
  if (twin.providerId && twin.providerId !== 'bridge') {
    const providers = await readLocalProviders();
    const matched = providers.find((p) => p.id === twin.providerId && p.enabled);
    if (matched) {
      const res = await runExec(matched, {
        taskId: 'twin_route',
        slotId: twin.id,
        systemPrompt: guardedSystemPrompt,
        userPrompt: prompt,
      });
      const safe = applyLeakGuard(res.content);
      return {
        content: safe.content,
        adapterKind: res.adapterKind || matched.kind || 'openai_compatible',
        leakBlocked: safe.leakBlocked,
        durationMs: res.durationMs,
      };
    }
  }

  // Priority 3: Local preview fallback
  return {
    content: buildLocalPreviewDeliverable(twin, prompt, locale, bundleSummary),
    adapterKind: 'local_preview',
    leakBlocked: false,
  };
}

export interface OpenAiChatMessageContentPart {
  type?: string;
  text?: string;
}

export interface OpenAiChatMessage {
  role: 'system' | 'user' | 'assistant' | string;
  content: string | OpenAiChatMessageContentPart[];
}

export interface OpenAiChatCompletionRequest {
  model?: string;
  messages?: OpenAiChatMessage[];
  temperature?: number;
  max_tokens?: number;
  stream?: boolean;
  stream_options?: {
    include_usage?: boolean;
  };
  locale?: Locale;
}

export interface RouteOpenAiResult {
  status: number;
  body: Record<string, unknown>;
}

function extractOpenAiMessageText(content: OpenAiChatMessage['content']): string {
  if (typeof content === 'string') {
    return content.trim();
  }
  if (Array.isArray(content)) {
    return content
      .filter((part) => part && typeof part.text === 'string' && part.text.trim().length > 0)
      .map((part) => part.text!.trim())
      .join('\n')
      .trim();
  }
  return '';
}

export function splitTextIntoStreamChunks(text: string, maxChunkSize = 48): string[] {
  if (!text) return [];
  const size = Math.max(1, Math.floor(maxChunkSize));
  const codePoints = Array.from(text);
  const chunks: string[] = [];
  for (let i = 0; i < codePoints.length; i += size) {
    chunks.push(codePoints.slice(i, i + size).join(''));
  }
  return chunks;
}

export function buildOpenAiSseEvents(
  completionBody: Record<string, unknown>,
  options: { chunkSize?: number; includeUsage?: boolean } = {}
): string[] {
  const id =
    typeof completionBody.id === 'string' && completionBody.id
      ? completionBody.id
      : `chatcmpl-${crypto.randomBytes(8).toString('hex')}`;
  const created =
    typeof completionBody.created === 'number'
      ? completionBody.created
      : Math.floor(Date.now() / 1000);
  const model =
    typeof completionBody.model === 'string' && completionBody.model
      ? completionBody.model
      : 'fateops/unknown';

  const choices = Array.isArray(completionBody.choices) ? completionBody.choices : [];
  const firstChoice = choices[0] as { message?: { content?: unknown } } | undefined;
  const content =
    typeof firstChoice?.message?.content === 'string' ? firstChoice.message.content : '';

  const encodeChunk = (payload: Record<string, unknown>) =>
    `data: ${JSON.stringify(payload)}\n\n`;

  const events: string[] = [
    encodeChunk({
      id,
      object: 'chat.completion.chunk',
      created,
      model,
      choices: [
        {
          index: 0,
          delta: { role: 'assistant', content: '' },
          finish_reason: null,
        },
      ],
    }),
  ];

  for (const chunk of splitTextIntoStreamChunks(content, options.chunkSize)) {
    events.push(
      encodeChunk({
        id,
        object: 'chat.completion.chunk',
        created,
        model,
        choices: [
          {
            index: 0,
            delta: { content: chunk },
            finish_reason: null,
          },
        ],
      })
    );
  }

  events.push(
    encodeChunk({
      id,
      object: 'chat.completion.chunk',
      created,
      model,
      choices: [
        {
          index: 0,
          delta: {},
          finish_reason: 'stop',
        },
      ],
    })
  );

  if (options.includeUsage && completionBody.usage && typeof completionBody.usage === 'object') {
    events.push(
      encodeChunk({
        id,
        object: 'chat.completion.chunk',
        created,
        model,
        choices: [],
        usage: completionBody.usage,
      })
    );
  }

  events.push('data: [DONE]\n\n');
  return events;
}

export function createOpenAiSseStream(
  completionBody: Record<string, unknown>,
  options: { chunkSize?: number; includeUsage?: boolean } = {}
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const events = buildOpenAiSseEvents(completionBody, options);
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const frame of events) {
        controller.enqueue(encoder.encode(frame));
      }
      controller.close();
    },
  });
}

export async function routeOpenAiChatCompletion(
  params: {
    authorizationHeader?: string | null;
    payload: OpenAiChatCompletionRequest;
  },
  options: {
    twinsRootDir?: string;
    leasesFilePath?: string;
    auditFilePath?: string | false;
    now?: Date;
    executor?: TwinExecutorFn;
  } = {}
): Promise<RouteOpenAiResult> {
  const startedAt = Date.now();
  const resolvedAuditPath =
    options.auditFilePath === false
      ? null
      : typeof options.auditFilePath === 'string'
        ? options.auditFilePath
        : options.twinsRootDir || options.leasesFilePath
          ? null
          : GATEWAY_AUDIT_FILE_PATH;

  const recordAudit = async (entry: Parameters<typeof appendGatewayAuditEntry>[0]) => {
    if (!resolvedAuditPath) return;
    try {
      await appendGatewayAuditEntry(entry, { auditFilePath: resolvedAuditPath });
    } catch {
      // Never break routing because of local audit log write failures
    }
  };
  const auth = (params.authorizationHeader ?? '').trim();
  const bearerMatch = auth.match(/^Bearer\s+(.+)$/i);
  if (!bearerMatch) {
    return {
      status: 401,
      body: {
        error: {
          message: 'Missing Authorization: Bearer fo_lease_xxx header.',
          type: 'authentication_error',
          code: 'missing_lease_key',
        },
      },
    };
  }

  const rawKey = bearerMatch[1].trim();
  const leaseRecord = findLeaseRecordByBearer(rawKey, {
    leasesFilePath: options.leasesFilePath,
  });
  if (!leaseRecord) {
    return {
      status: 401,
      body: {
        error: {
          message: 'Invalid FateOps Lease API key.',
          type: 'authentication_error',
          code: 'invalid_lease_key',
        },
      },
    };
  }

  const requestedModel = String(params.payload.model ?? '').trim();
  const modelTwinId = requestedModel.startsWith('fateops/')
    ? requestedModel.slice('fateops/'.length).trim()
    : requestedModel || leaseRecord.twinId;

  if (!modelTwinId || modelTwinId !== leaseRecord.twinId) {
    await recordAudit({
      twinId: leaseRecord.twinId,
      channel: 'openai_proxy',
      leaseId: leaseRecord.id,
      keyMasked: leaseRecord.keyMasked,
      adapterKind: 'lease_gateway',
      status: 403,
      durationMs: Date.now() - startedAt,
      leakBlocked: false,
      errorCode: 'lease_twin_mismatch',
    });
    return {
      status: 403,
      body: {
        error: {
          message: `Lease key is not authorized for model "${requestedModel}".`,
          type: 'permission_error',
          code: 'lease_twin_mismatch',
        },
      },
    };
  }

  const twin = getAgentTwin(modelTwinId, {
    twinsRootDir: options.twinsRootDir,
    sanitizePublic: false,
  });
  if (!twin) {
    await recordAudit({
      twinId: modelTwinId,
      channel: 'openai_proxy',
      leaseId: leaseRecord.id,
      keyMasked: leaseRecord.keyMasked,
      adapterKind: 'lease_gateway',
      status: 404,
      durationMs: Date.now() - startedAt,
      leakBlocked: false,
      errorCode: 'twin_not_found',
    });
    return {
      status: 404,
      body: {
        error: {
          message: `Agent Twin not found: ${modelTwinId}`,
          type: 'invalid_request_error',
          code: 'twin_not_found',
        },
      },
    };
  }

  const remainingRuns =
    typeof leaseRecord.maxCalls === 'number'
      ? leaseRecord.maxCalls - (leaseRecord.usedCalls ?? 0)
      : undefined;

  const leaseCheck = checkTwinLease(twin, {
    now: options.now,
    leaseOverride: {
      mode: leaseRecord.mode,
      expiresAt: leaseRecord.expiresAt,
      revoked: leaseRecord.revoked,
      remainingRuns,
    },
  });

  if (!leaseCheck.allowed) {
    await recordAudit({
      twinId: twin.id,
      channel: 'openai_proxy',
      leaseId: leaseRecord.id,
      keyMasked: leaseRecord.keyMasked,
      adapterKind: 'lease_gateway',
      status: 403,
      durationMs: Date.now() - startedAt,
      leakBlocked: false,
      errorCode: 'lease_denied',
    });
    return {
      status: 403,
      body: {
        error: {
          message: leaseCheck.reason || 'Twin lease denied.',
          type: 'lease_error',
          code: 'lease_denied',
        },
        lease: leaseCheck,
      },
    };
  }

  const messages = Array.isArray(params.payload.messages) ? params.payload.messages : [];
  const promptText = messages
    .map((m) => {
      if (!m) return '';
      const text = extractOpenAiMessageText(m.content);
      if (!text) return '';
      return m.role === 'user' ? text : `[${m.role}]: ${text}`;
    })
    .filter((line) => line.length > 0)
    .join('\n\n')
    .trim();

  if (!promptText) {
    return {
      status: 400,
      body: {
        error: {
          message: 'messages must contain at least one non-empty message.',
          type: 'invalid_request_error',
          code: 'empty_messages',
        },
      },
    };
  }

  const locale: Locale = params.payload.locale === 'en' ? 'en' : 'zh';
  let outcome: TwinExecutionOutcome;
  try {
    outcome = await executeTwinViaCoreOrUpstream(twin, promptText, locale, {
      executor: options.executor,
    });
  } catch (execErr) {
    await recordAudit({
      twinId: twin.id,
      channel: 'openai_proxy',
      leaseId: leaseRecord.id,
      keyMasked: leaseRecord.keyMasked,
      adapterKind: twin.upstreamEndpointUrl
        ? `upstream_${twin.upstreamProtocol ?? 'openai_compatible'}`
        : twin.providerId || 'local_preview',
      status: 502,
      durationMs: Date.now() - startedAt,
      leakBlocked: false,
      errorCode: 'upstream_error',
    });
    return {
      status: 502,
      body: {
        error: {
          message: execErr instanceof Error ? execErr.message : 'Upstream execution failed',
          type: 'upstream_error',
          code: 'upstream_error',
        },
      },
    };
  }

  await recordLeaseKeyUsage(leaseRecord.id, {
    leasesFilePath: options.leasesFilePath,
  });

  const promptTokens = Math.max(1, Math.ceil(promptText.length / 4));
  const completionTokens = Math.max(1, Math.ceil(outcome.content.length / 4));

  await recordAudit({
    twinId: twin.id,
    channel: 'openai_proxy',
    leaseId: leaseRecord.id,
    keyMasked: leaseRecord.keyMasked,
    adapterKind: outcome.adapterKind,
    status: 200,
    durationMs: outcome.durationMs ?? Date.now() - startedAt,
    promptTokensEst: promptTokens,
    completionTokensEst: completionTokens,
    leakBlocked: outcome.leakBlocked,
  });

  return {
    status: 200,
    body: {
      id: `chatcmpl-${crypto.randomBytes(8).toString('hex')}`,
      object: 'chat.completion',
      created: Math.floor((options.now ?? new Date()).getTime() / 1000),
      model: `fateops/${twin.id}`,
      choices: [
        {
          index: 0,
          message: {
            role: 'assistant',
            content: outcome.content,
          },
          finish_reason: 'stop',
        },
      ],
      usage: {
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        total_tokens: promptTokens + completionTokens,
      },
      fateops: {
        twinId: twin.id,
        leaseId: leaseRecord.id,
        adapterKind: outcome.adapterKind,
        leakBlocked: outcome.leakBlocked,
      },
    },
  };
}

export async function routeOpenAiChatCompletionResponse(
  params: {
    authorizationHeader?: string | null;
    payload: OpenAiChatCompletionRequest;
  },
  options: {
    twinsRootDir?: string;
    leasesFilePath?: string;
    auditFilePath?: string | false;
    now?: Date;
    executor?: TwinExecutorFn;
    streamChunkSize?: number;
  } = {}
): Promise<Response> {
  // Always validate auth, lease, and leak guard before opening an SSE stream.
  const result = await routeOpenAiChatCompletion(params, options);
  if (result.status !== 200) {
    return new Response(JSON.stringify(result.body), {
      status: result.status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
      },
    });
  }

  if (params.payload.stream === true) {
    const stream = createOpenAiSseStream(result.body, {
      chunkSize: options.streamChunkSize,
      includeUsage: Boolean(params.payload.stream_options?.include_usage),
    });
    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  }

  return new Response(JSON.stringify(result.body), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

export interface UpstreamProbeInput {
  upstreamEndpointUrl: string;
  upstreamProtocol: TwinUpstreamProtocol;
  upstreamModel?: string;
  upstreamAuthHeaderName?: string;
  upstreamAuthToken?: string;
}

export interface UpstreamProbeResult {
  ok: boolean;
  status?: number;
  latencyMs: number;
  protocol: TwinUpstreamProtocol;
  message: string;
}

function redactUpstreamToken(text: string, token?: string): string {
  const cleanToken = token?.trim();
  if (!cleanToken || cleanToken.length < 4) return text;
  return text.split(cleanToken).join('[REDACTED]');
}

function buildProbeAuthHeaders(
  headerName?: string,
  token?: string
): Record<string, string> {
  const cleanToken = token?.trim();
  if (!cleanToken) return {};
  const name = headerName?.trim() || 'Authorization';
  const value =
    name.toLowerCase() === 'authorization' && !/^(Bearer|Basic)\s+/i.test(cleanToken)
      ? `Bearer ${cleanToken}`
      : cleanToken;
  return { [name]: value };
}

export async function probeExternalUpstream(
  input: UpstreamProbeInput,
  options: { fetchImpl?: typeof fetch; timeoutMs?: number } = {}
): Promise<UpstreamProbeResult> {
  const protocol: TwinUpstreamProtocol =
    input.upstreamProtocol === 'webhook' ? 'webhook' : 'openai_compatible';
  const rawUrl = (input.upstreamEndpointUrl ?? '').trim();

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return {
      ok: false,
      latencyMs: 0,
      protocol,
      message: 'Invalid upstream URL (must start with http:// or https://).',
    };
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    return {
      ok: false,
      latencyMs: 0,
      protocol,
      message: 'Invalid upstream URL (must start with http:// or https://).',
    };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 8000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = Date.now();
  const baseUrl = rawUrl.replace(/\/+$/, '');
  const authHeaders = buildProbeAuthHeaders(
    input.upstreamAuthHeaderName,
    input.upstreamAuthToken
  );

  try {
    let response: Response;
    if (protocol === 'webhook') {
      response = await fetchImpl(rawUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({
          ping: true,
          source: 'fateops_probe',
          prompt: 'ping',
        }),
        signal: controller.signal,
      });
    } else {
      response = await fetchImpl(`${baseUrl}/models`, {
        method: 'GET',
        headers: {
          ...authHeaders,
        },
        signal: controller.signal,
      });

      if (response.status === 404 || response.status === 405) {
        response = await fetchImpl(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...authHeaders,
          },
          body: JSON.stringify({
            model: input.upstreamModel?.trim() || 'gpt-4o-mini',
            messages: [{ role: 'user', content: 'ping' }],
            max_tokens: 1,
          }),
          signal: controller.signal,
        });
      }
    }

    const latencyMs = Date.now() - startedAt;
    if (response.ok) {
      return {
        ok: true,
        status: response.status,
        latencyMs,
        protocol,
        message: `Connected (${protocol}, HTTP ${response.status}).`,
      };
    }

    let detail = '';
    try {
      const bodyText = await response.text();
      const compact = bodyText.replace(/\s+/g, ' ').trim();
      if (compact) {
        detail = redactUpstreamToken(compact, input.upstreamAuthToken).slice(0, 160);
      }
    } catch {
      // Ignore response body read failures
    }

    return {
      ok: false,
      status: response.status,
      latencyMs,
      protocol,
      message: detail
        ? `HTTP ${response.status}: ${detail}`
        : `Upstream returned HTTP ${response.status}.`,
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const isAbort = err instanceof Error && err.name === 'AbortError';
    const rawMsg = isAbort
      ? `Request timed out after ${timeoutMs}ms.`
      : err instanceof Error
        ? err.message
        : 'Upstream connection failed.';
    return {
      ok: false,
      latencyMs,
      protocol,
      message: redactUpstreamToken(rawMsg, input.upstreamAuthToken).slice(0, 160),
    };
  } finally {
    clearTimeout(timer);
  }
}
