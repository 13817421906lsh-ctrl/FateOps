import { NextResponse } from 'next/server';
import { assembleBundlePrompt } from '@/lib/agent-bundle';
import { assembleTwinSystemPrompt, getAgentTwin } from '@/lib/agent-twins';
import {
  checkTwinLease,
  containsExtractionLeak,
  wrapWithAntiExtractionGuard,
} from '@/lib/hire-gateway';
import {
  AGE_STAGES,
  CAPABILITY_TIERS,
  getIndustryLabel,
  getProfessionLabel,
  getZodiacLabel,
} from '@/lib/i18n';
import { executeAgent } from '@/lib/llm-client';
import { readLocalProviders } from '@/lib/providers-store';
import type { AgentTwinProfile, Locale, TwinHireLeaseContext } from '@/lib/types';

export const runtime = 'nodejs';

function buildLocalPreviewDeliverable(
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

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const twin = getAgentTwin(id, { sanitizePublic: false });
    if (!twin) {
      return NextResponse.json({ error: `Twin not found: ${id}` }, { status: 404 });
    }

    const body = (await req.json()) as {
      prompt?: string;
      locale?: Locale;
      clientScopeId?: string;
      leaseContext?: TwinHireLeaseContext;
    };
    const prompt = String(body.prompt ?? '').trim();
    if (!prompt) {
      return NextResponse.json({ error: 'prompt is required' }, { status: 400 });
    }
    const locale: Locale = body.locale === 'en' ? 'en' : 'zh';

    // Step 1: Pluggable Lease Gateway Check
    const lease = checkTwinLease(twin, body.leaseContext);
    if (!lease.allowed) {
      return NextResponse.json(
        {
          error: lease.reason || 'Twin lease check failed.',
          lease,
        },
        { status: 403 }
      );
    }

    // Step 2: Assemble Protected Core + Optional Bundle + Anti-Extraction Guard
    let baseSystemPrompt = assembleTwinSystemPrompt(twin, locale);
    let bundleSummary: string | undefined;

    if (twin.bundleId) {
      try {
        const assembled = assembleBundlePrompt(twin.bundleId, body.clientScopeId);
        if (assembled.systemPrompt) {
          baseSystemPrompt = `${baseSystemPrompt}\n\n---\n\n${assembled.systemPrompt}`;
          bundleSummary = `${twin.bundleId} (${assembled.referenceFilesIncluded.length} refs)`;
        }
      } catch {
        // Optional bundle may not exist locally; degrade gracefully without failing hire
      }
    }

    const guardedSystemPrompt = wrapWithAntiExtractionGuard(baseSystemPrompt, locale);

    if (twin.providerId && twin.providerId !== 'bridge') {
      const providers = await readLocalProviders();
      const matched = providers.find((p) => p.id === twin.providerId && p.enabled);
      if (matched) {
        try {
          const res = await executeAgent(matched, {
            taskId: 'twin_hire',
            slotId: twin.id,
            systemPrompt: guardedSystemPrompt,
            userPrompt: prompt,
          });

          const leakCheck = containsExtractionLeak(res.content, twin.systemInstructions);
          const safeContent = leakCheck.leaked
            ? locale === 'en'
              ? '[Output Blocked by FateOps IP Guard] The response attempted to disclose protected core instructions. Please rephrase your request around a concrete domain task.'
              : '[已被 FateOps 知识产权护栏拦截] 输出内容包含受保护的核心指令片段，已自动阻断。请围绕具体业务任务重新提问。'
            : res.content;

          return NextResponse.json({
            ok: true,
            twinId: twin.id,
            adapterKind: res.adapterKind || matched.kind || 'openai_compat',
            lease,
            leakBlocked: leakCheck.leaked,
            content: safeContent,
            durationMs: res.durationMs,
          });
        } catch (execErr) {
          return NextResponse.json(
            {
              error: execErr instanceof Error ? execErr.message : 'Provider execution failed',
              adapterKind: matched.kind,
              lease,
            },
            { status: 502 }
          );
        }
      }
    }

    const content = buildLocalPreviewDeliverable(twin, prompt, locale, bundleSummary);
    return NextResponse.json({
      ok: true,
      twinId: twin.id,
      adapterKind: 'local_preview',
      lease,
      leakBlocked: false,
      content,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to execute twin hire' },
      { status: 400 }
    );
  }
}
