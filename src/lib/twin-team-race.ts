import fs from 'node:fs';
import path from 'node:path';
import { getAgentTwin } from './agent-twins';
import { writeSlotDispatchFiles } from './bridge-engine';
import { tickOrchestration, validateDagPlan } from './dag-scheduler';
import {
  createTaskWorkspace,
  getTaskDir,
  readRoster,
  readTraitsDb,
  saveOrchestrationPlan,
  saveTaskMeta,
  syncTaskFromDisk,
} from './fs-store';
import { rollBlindBoxEmployee } from './gacha-engine';
import {
  AGE_STAGES,
  CAPABILITY_TIERS,
  getIndustryLabel,
  getProfessionLabel,
} from './i18n';
import { executeTwinViaCoreOrUpstream, type TwinExecutorFn } from './marketplace-router';
import { generateRubric } from './referee-engine';
import type { AgentSlot, AgentTwinProfile, Locale, OrchestrationPlan, SubtaskNode } from './types';

function hasFourSections(md: string): boolean {
  return (
    /##\s*1\./.test(md) &&
    /##\s*2\./.test(md) &&
    /##\s*3\./.test(md) &&
    /##\s*4\./.test(md)
  );
}

function wrapIntoFourSections(raw: string, twin: AgentTwinProfile): string {
  if (hasFourSections(raw)) return raw.trim();
  const body = raw.trim();
  return [
    `## 1. 核心结论`,
    `由「${twin.name}」基于 ${twin.capabilityLevel} 专业视角独立交付：\n\n${body.slice(0, 600)}`,
    ``,
    `## 2. 支撑论据`,
    body.length > 600 ? body.slice(600) : `依据专长领域（${twin.specialties.join('、') || twin.professionId}）完成论证。`,
    ``,
    `## 3. 最大风险`,
    `请结合业务实际边界复核上述假设条件与关键约束，避免遗漏二阶风险。`,
    ``,
    `## 4. 行动项`,
    `1. 核对核心假设与输入数据基线；2. 按优先级推进最小可行验证；3. 在 Lab Diff 中与同行方案交叉复核。`,
  ].join('\n');
}

export function buildTwinFourSectionDeliverable(
  twin: AgentTwinProfile,
  title: string,
  briefText: string,
  locale: Locale = 'zh'
): string {
  const industry = getIndustryLabel(twin.industryId, locale);
  const profession = getProfessionLabel(twin.industryId, twin.professionId, locale);
  const tier = CAPABILITY_TIERS[twin.capabilityLevel]?.[locale] ?? twin.capabilityLevel;
  const stage = twin.ageStage ? AGE_STAGES[twin.ageStage]?.label[locale] ?? twin.ageStage : '';
  const specs = twin.specialties.slice(0, 4).join(locale === 'zh' ? '、' : ', ') || profession;
  const briefExcerpt = briefText.trim().replace(/\s+/g, ' ').slice(0, 120);

  if (locale === 'en') {
    return [
      `## 1. 核心结论`,
      `**[${twin.name} · ${tier} · ${twin.currentMbti || 'Adaptive'}]** For "${title}", apply a **${profession}** lens (${stage || 'current stage'}) focused on **${specs}** to lock down verifiable constraints first before expanding scope.`,
      ``,
      `## 2. 支撑论据`,
      `- **Role Mandate (${industry})**: Framing the brief ("${briefExcerpt}...") through ${profession} trade-offs avoids generic advice.`,
      `- **Specialty Coverage**: ${specs} provide concrete, auditable checkpoints tied to downstream risk.`,
      `- **Persona Lens**: ${twin.currentMbti || 'Adaptive'} reasoning at ${twin.age ?? 'configured'} y/o prioritizes structural leverage and explicit acceptance criteria.`,
      ``,
      `## 3. 最大风险`,
      `1. **Scope & Assumption Drift**: Treating unverified inputs from the brief as fixed constants creates compounding rework.`,
      `2. **Blind-Spot Bias**: Relying solely on a single specialist perspective (${profession}) can under-weight cross-domain risks; compare against teammates in Lab Diff.`,
      ``,
      `## 4. 行动项`,
      `1. Confirm top 3 hard constraints and measurable Pass/Fail gates upfront.`,
      `2. Audit the critical path using the ${specs} checklist before committing resources.`,
      `3. Merge strongest sections from all twin slots inside FateOps Final Fusion.`,
    ].join('\n');
  }

  return [
    `## 1. 核心结论`,
    `**【${twin.name} · ${tier} · ${twin.currentMbti || '动态'}】** 针对「${title}」，建议先从 **${profession}**（${stage || '当前职业阶段'}）视角锁定不可妥协的硬约束与验收口径，优先围绕 **${specs}** 收口主路径。`,
    ``,
    `## 2. 支撑论据`,
    `- **行业与职级定位（${industry}）**：围绕任务简报（「${briefExcerpt}…」）拆解可量化的权衡边界，拒绝空泛建议。`,
    `- **专长方法论映射**：结合 ${specs} 建立可逐项核验的检查清单，便于在赛马 Diff 中横向对齐。`,
    `- **人设心智特征**：以 ${twin.currentMbti || '动态'} 认知风格配合 ${twin.age !== undefined ? `${twin.age}岁` : '当前'} 阶段判断力，先识别结构性陷阱再给出动作序列。`,
    ``,
    `## 3. 最大风险`,
    `1. **前提失真风险**：若未在开工前核实输入基线与边界条件，后续细化会放大返工成本。`,
    `2. **单一视角盲区**：${profession} 视角易低估跨学科联动风险，建议在 Lab 红绿分歧 Diff 中与同组其他专家交叉校核。`,
    ``,
    `## 4. 行动项`,
    `1. 第一步：冻结任务硬约束、责任边界与可验证的 Pass/Fail 门禁。`,
    `2. 第二步：对照 ${specs} 逐条排查关键路径并标注高优先级风险项。`,
    `3. 第三步：在 Lab「最终采纳」页签融合本组各专家最佳段落形成终稿。`,
  ].join('\n');
}

export async function launchMultiTwinTeamRace(
  input: {
    title: string;
    briefText: string;
    twinIds: string[];
    mode?: 'race' | 'orchestrate';
    autoExecute?: boolean;
    locale?: Locale;
  },
  options: {
    twinsRootDir?: string;
    executor?: TwinExecutorFn;
  } = {}
): Promise<{ taskId: string; mode: 'race' | 'orchestrate'; executedCount: number }> {
  const title = input.title.trim();
  const briefText = input.briefText.trim();
  if (!title || !briefText) {
    throw new Error('任务标题和任务正文不能为空 / Task title and brief are required.');
  }

  const uniqueIds = Array.from(
    new Set((input.twinIds ?? []).map((id) => String(id).trim()).filter(Boolean))
  );
  if (uniqueIds.length < 2 || uniqueIds.length > 4) {
    throw new Error('请选择 2 至 4 位数字分身组队赛马 / Select between 2 and 4 twins for a team race.');
  }

  const twins: AgentTwinProfile[] = uniqueIds.map((id) => {
    const found = getAgentTwin(id, {
      twinsRootDir: options.twinsRootDir,
      sanitizePublic: false,
    });
    if (!found) {
      throw new Error(`未找到分身 / Twin not found: ${id}`);
    }
    return found;
  });

  const locale: Locale = input.locale === 'en' ? 'en' : 'zh';
  const taskMode: 'race' | 'orchestrate' = input.mode === 'orchestrate' ? 'orchestrate' : 'race';
  const { rubric } = await generateRubric(title, briefText);
  const meta = createTaskWorkspace({
    title,
    briefText,
    mode: taskMode,
    slotCount: twins.length,
    rubric,
  });

  if (taskMode === 'orchestrate') {
    const now = new Date().toISOString();
    const stageTemplates = [
      {
        title: '约束拆解与事实基线',
        objective: (t: string, role: string) =>
          `以「${role}」视角梳理「${t}」的核心目标、硬约束边界与关键待核查假设。`,
      },
      {
        title: '核心方案与专业设计',
        objective: (t: string, role: string) =>
          `基于上游基线约束，以「${role}」视角输出「${t}」的核心执行方案、量化取舍与关键里程碑。`,
      },
      {
        title: '交叉风控与红线审查',
        objective: (t: string, role: string) =>
          `基于上游方案，以「${role}」视角审查「${t}」的潜在盲区、二阶风险与合规红线。`,
      },
      {
        title: '终局行动与验收清单',
        objective: (t: string, role: string) =>
          `整合上游结论，以「${role}」视角形成「${t}」可立即执行的验收清单与兜底预案。`,
      },
    ];

    const subtasks: SubtaskNode[] = twins.map((twin, idx) => {
      const tpl = stageTemplates[Math.min(idx, stageTemplates.length - 1)];
      const profession = getProfessionLabel(twin.industryId, twin.professionId, locale);
      return {
        id: `st_${idx + 1}`,
        title: `${tpl.title} · ${twin.name}`,
        objective: tpl.objective(title, `${twin.name} / ${profession}`),
        dependsOn: idx === 0 ? [] : [`st_${idx}`],
        rubric: [
          { id: 'R1', criterion: `基于「${profession}」视角完整覆盖本阶段目标并直接承接上游依赖`, weight: 'hard' },
          { id: 'R2', criterion: '给出可验证的具体结论、风险边界或可执行下一步', weight: 'hard' },
        ],
        suggestedMbti: twin.currentMbti || 'INTJ',
        twinId: twin.id,
        twinName: twin.name,
        status: 'queued',
        attempt: 1,
        revisionCount: 0,
        maxRevisions: 2,
        updatedAt: now,
      };
    });

    const plan: OrchestrationPlan = {
      taskId: meta.id,
      schemaVersion: '0.3',
      maxConcurrency: 3,
      generatedAt: now,
      updatedAt: now,
      coordinatorNotes: `由人才库 ${twins.length} 位数字分身直连编排的 Orca 串行流水线（每阶段经人工 Approve 后自动解锁下一位分身）。`,
      subtasks,
      finalOutputReady: false,
    };
    validateDagPlan(plan);
    await saveOrchestrationPlan(meta.id, plan);

    let executedCount = 0;
    if (input.autoExecute !== false) {
      const tickRes = await tickOrchestration(meta.id, {
        twinsRootDir: options.twinsRootDir,
        twinExecutor: options.executor,
      });
      executedCount = tickRes.completedIds.length;
    }

    return {
      taskId: meta.id,
      mode: 'orchestrate',
      executedCount,
    };
  }

  const traits = readTraitsDb();
  const usedMbtis = new Set<string>();
  const slots: AgentSlot[] = twins.map((twin, idx) => {
    const slotId = `slot_${idx + 1}`;
    const mbtiCandidate = twin.currentMbti?.toUpperCase();
    const lockedMbti =
      mbtiCandidate && traits.mbti[mbtiCandidate] && !usedMbtis.has(mbtiCandidate)
        ? mbtiCandidate
        : undefined;
    const base = rollBlindBoxEmployee(slotId, traits, usedMbtis, lockedMbti, true);
    usedMbtis.add(base.mbti);

    return {
      ...base,
      employeeId: twin.id,
      codename: twin.name,
      stars: twin.stats.starTier,
      rarity: twin.stats.isGoldEmployee ? 'SSR' : 'SR',
      isFromRoster: true,
      executionMode: 'bridge',
      twinId: twin.id,
      twinName: twin.name,
      status: 'pending',
    };
  });

  meta.slots = slots;
  meta.slotCount = slots.length;
  meta.status = 'recruited';
  saveTaskMeta(meta.id, meta);

  const taskDir = getTaskDir(meta.id);
  const roster = readRoster();
  const preDetail = syncTaskFromDisk(meta.id);

  // Write sanitized dispatch files (NEVER leaks protected systemInstructions or upstream creds)
  writeSlotDispatchFiles({
    taskDir,
    taskId: meta.id,
    meta,
    traits,
    rosterEmployees: roster.employees,
    briefContent: preDetail.briefContent,
    handoffs: [],
  });

  let executedCount = 0;
  if (input.autoExecute !== false) {
    fs.mkdirSync(path.join(taskDir, 'agents'), { recursive: true });

    const settled = await Promise.allSettled(
      slots.map(async (slot, idx) => {
        const twin = twins[idx];
        const hasLiveBinding = Boolean(
          options.executor ||
            twin.upstreamEndpointUrl ||
            (twin.providerId && twin.providerId !== 'bridge')
        );

        let content: string;
        if (hasLiveBinding) {
          const racePrompt = `${preDetail.briefContent}\n\n请严格使用以下 4 个二级标题输出：\n## 1. 核心结论\n## 2. 支撑论据\n## 3. 最大风险\n## 4. 行动项`;
          const outcome = await executeTwinViaCoreOrUpstream(twin, racePrompt, locale, {
            executor: options.executor,
          });
          content = wrapIntoFourSections(outcome.content, twin);
        } else {
          content = buildTwinFourSectionDeliverable(twin, title, briefText, locale);
        }

        const outPath = path.join(taskDir, slot.outputFile);
        fs.mkdirSync(path.dirname(outPath), { recursive: true });
        fs.writeFileSync(outPath, `${content}\n`, 'utf-8');
        return slot.slotId;
      })
    );

    const now = new Date().toISOString();
    for (let i = 0; i < slots.length; i++) {
      const res = settled[i];
      if (res.status === 'fulfilled') {
        slots[i].status = 'completed';
        slots[i].updatedAt = now;
        executedCount += 1;
      } else {
        slots[i].status = 'error';
        slots[i].errorMessage = res.reason instanceof Error ? res.reason.message : String(res.reason);
      }
    }
    meta.status = executedCount === slots.length ? 'completed' : 'dispatched';
    saveTaskMeta(meta.id, meta);
  }

  return {
    taskId: meta.id,
    mode: 'race',
    executedCount,
  };
}
