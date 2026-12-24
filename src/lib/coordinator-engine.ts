import fs from 'node:fs';
import path from 'node:path';
import {
  readSubtaskTextFile,
  saveOrchestrationPlan,
  withPlanLock,
  WORKSPACES_DIR,
  writeFinalOutput,
} from './fs-store';
import { MAX_SUMMARY_CHARS, validateDagPlan } from './dag-scheduler';
import { chatCompletion, extractJson, isByokConfigured } from './llm-client';
import type { OrchestrationPlan, RubricItem, SubtaskNode } from './types';

const COORDINATOR_PROMPT_PATH = path.join(process.cwd(), 'prompts', 'coordinator_prompt.md');

export function loadCoordinatorPhasePrompt(phase: 'Phase 1' | 'Phase 2' | 'Phase 3'): string {
  const raw = fs.readFileSync(COORDINATOR_PROMPT_PATH, 'utf-8');
  const escaped = phase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`##\\s*${escaped}[\\s\\S]*?\`\`\`text\\s*([\\s\\S]*?)\`\`\``, 'i');
  const match = raw.match(regex);
  if (!match) {
    throw new Error(`无法在 prompts/coordinator_prompt.md 中找到 ${phase} 模板。`);
  }
  return match[1].trim();
}

function buildLocalFallbackPlan(taskId: string, briefContent: string): OrchestrationPlan {
  const now = new Date().toISOString();
  const titleMatch = briefContent.match(/^#\s*(?:Task Brief:\s*)?(.+)$/m);
  const title = titleMatch ? titleMatch[1].trim() : taskId;

  const subtasks: SubtaskNode[] = [
    {
      id: 'st_1',
      title: '约束拆解与事实基线',
      objective: `梳理「${title}」的核心目标、硬性边界条件、关键未知假设与风险红线。`,
      dependsOn: [],
      suggestedMbti: 'ISTJ',
      rubric: [
        { id: 'R1', criterion: '明确列出至少 3 条硬性约束与边界条件', weight: 'hard' },
        { id: 'R2', criterion: '区分已验证事实与待验证假设', weight: 'hard' },
      ],
      status: 'queued',
      attempt: 1,
      revisionCount: 0,
      maxRevisions: 2,
      updatedAt: now,
    },
    {
      id: 'st_2',
      title: '核心方案与架构设计',
      objective: `基于约束基线，为「${title}」设计可落地的核心方案、关键路径与取舍理由。`,
      dependsOn: ['st_1'],
      suggestedMbti: 'INTJ',
      rubric: [
        { id: 'R1', criterion: '直接回应上游约束清单，无自相矛盾', weight: 'hard' },
        { id: 'R2', criterion: '给出明确的实施步骤与权衡依据', weight: 'hard' },
      ],
      status: 'queued',
      attempt: 1,
      revisionCount: 0,
      maxRevisions: 2,
      updatedAt: now,
    },
    {
      id: 'st_3',
      title: '压力测试与落地验收清单',
      objective: `针对「${title}」的核心方案进行反面风险审查，补齐最小可行第一步与验收门。`,
      dependsOn: ['st_2'],
      suggestedMbti: 'ENTP',
      rubric: [
        { id: 'R1', criterion: '识别至少 2 个高优先级失效模式并给出对策', weight: 'hard' },
        { id: 'R2', criterion: '给出可立即执行的验证步骤', weight: 'hard' },
      ],
      status: 'queued',
      attempt: 1,
      revisionCount: 0,
      maxRevisions: 2,
      updatedAt: now,
    },
  ];

  return {
    taskId,
    schemaVersion: '0.3',
    maxConcurrency: 3,
    generatedAt: now,
    updatedAt: now,
    coordinatorNotes: '本地离线兜底生成的三段式 DAG 计划（可按需编辑节点与依赖）。',
    subtasks,
    finalOutputReady: false,
  };
}

function normalizeRubric(raw: unknown): RubricItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
    .map((r, idx) => ({
      id: typeof r.id === 'string' && r.id.trim() ? r.id.trim() : `R${idx + 1}`,
      criterion: typeof r.criterion === 'string' ? r.criterion.trim() : '',
      weight: r.weight === 'soft' ? ('soft' as const) : ('hard' as const),
    }))
    .filter((r) => r.criterion.length > 0);
}

export async function generatePlan(
  taskId: string,
  briefContent: string,
  options?: { workspacesRoot?: string; maxConcurrency?: number }
): Promise<{ plan: OrchestrationPlan; source: 'byok' | 'local' }> {
  const workspacesRoot = options?.workspacesRoot ?? WORKSPACES_DIR;
  let plan: OrchestrationPlan | null = null;
  let source: 'byok' | 'local' = 'local';

  if (isByokConfigured()) {
    try {
      const systemPrompt = loadCoordinatorPhasePrompt('Phase 1');
      const result = await chatCompletion({
        systemPrompt,
        userPrompt: briefContent,
        modelTier: 'referee',
        temperature: 0.2,
        jsonMode: true,
        maxTokens: 2000,
      });
      const parsed = extractJson<{
        coordinatorNotes?: string;
        subtasks?: Array<{
          id?: string;
          title?: string;
          objective?: string;
          dependsOn?: string[];
          suggestedMbti?: string;
          rubric?: unknown;
        }>;
      }>(result.content);

      if (Array.isArray(parsed.subtasks) && parsed.subtasks.length > 0) {
        const now = new Date().toISOString();
        const candidate: OrchestrationPlan = {
          taskId,
          schemaVersion: '0.3',
          maxConcurrency: options?.maxConcurrency ?? 3,
          generatedAt: now,
          updatedAt: now,
          coordinatorNotes: parsed.coordinatorNotes?.trim(),
          subtasks: parsed.subtasks.map((st, idx) => ({
            id: (st.id ?? `st_${idx + 1}`).trim(),
            title: (st.title ?? `子任务 ${idx + 1}`).trim(),
            objective: (st.objective ?? '').trim() || `完成 ${st.title ?? `子任务 ${idx + 1}`}`,
            dependsOn: Array.isArray(st.dependsOn)
              ? st.dependsOn.filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
              : [],
            suggestedMbti: st.suggestedMbti?.trim() || 'INTJ',
            rubric: normalizeRubric(st.rubric),
            status: 'queued',
            attempt: 1,
            revisionCount: 0,
            maxRevisions: 2,
            updatedAt: now,
          })),
          finalOutputReady: false,
        };
        validateDagPlan(candidate);
        plan = candidate;
        source = 'byok';
      }
    } catch {
      // fall back cleanly to local plan
    }
  }

  if (!plan) {
    plan = buildLocalFallbackPlan(taskId, briefContent);
    if (options?.maxConcurrency) {
      plan.maxConcurrency = options.maxConcurrency;
    }
    validateDagPlan(plan);
  }

  await withPlanLock(taskId, async () => {
    await saveOrchestrationPlan(taskId, plan!, workspacesRoot);
  });

  return { plan, source };
}

export async function summarizeSubtask(
  subtask: SubtaskNode,
  outputContent: string
): Promise<string> {
  const trimmed = outputContent.trim();
  if (!trimmed) {
    return `子任务 ${subtask.id}（${subtask.title}）已验收通过。`;
  }

  if (isByokConfigured()) {
    try {
      const systemPrompt = loadCoordinatorPhasePrompt('Phase 2');
      const res = await chatCompletion({
        systemPrompt,
        userPrompt: `## 子任务：${subtask.id} · ${subtask.title}\n${subtask.objective}\n\n## 子任务产出\n${trimmed}`,
        modelTier: 'default',
        temperature: 0.15,
        maxTokens: 900,
      });
      if (res.content.trim()) {
        return res.content.trim().slice(0, MAX_SUMMARY_CHARS);
      }
    } catch {
      // fall back to local summary
    }
  }

  if (trimmed.length <= MAX_SUMMARY_CHARS) {
    return trimmed;
  }
  return `${trimmed.slice(0, MAX_SUMMARY_CHARS - 24).trimEnd()}\n\n…（摘要已按 1500 字上限截断）`;
}

export async function synthesizeFinalOutput(
  taskId: string,
  briefContent: string,
  plan: OrchestrationPlan,
  options?: { workspacesRoot?: string }
): Promise<{ content: string; source: 'byok' | 'local' }> {
  const workspacesRoot = options?.workspacesRoot ?? WORKSPACES_DIR;
  const blocks = plan.subtasks.map((st) => {
    const body =
      readSubtaskTextFile(taskId, st.id, 'output.md', workspacesRoot)?.trim() ||
      readSubtaskTextFile(taskId, st.id, 'summary.md', workspacesRoot)?.trim() ||
      '（尚未产出内容）';
    return `## ${st.id} · ${st.title}\n${body}`;
  });

  let finalText = '';
  let source: 'byok' | 'local' = 'local';

  if (isByokConfigured()) {
    try {
      const systemPrompt = loadCoordinatorPhasePrompt('Phase 3');
      const res = await chatCompletion({
        systemPrompt,
        userPrompt: `## 原始任务\n${briefContent.trim()}\n\n## 各子任务最终交付\n${blocks.join('\n\n---\n\n')}`,
        modelTier: 'strong',
        temperature: 0.25,
        maxTokens: 3200,
      });
      if (res.content.trim()) {
        finalText = res.content.trim();
        source = 'byok';
      }
    } catch {
      // fall back to local synthesis
    }
  }

  if (!finalText) {
    finalText = [
      `# Final Synthesized Output (${taskId})`,
      '',
      `> 生成方式：本地结构化融合（${plan.subtasks.length} 个子任务节点）`,
      '',
      ...blocks,
    ].join('\n');
  }

  await writeFinalOutput(taskId, `${finalText}\n`, workspacesRoot);
  await withPlanLock(taskId, async () => {
    plan.finalOutputReady = true;
    await saveOrchestrationPlan(taskId, plan, workspacesRoot);
  });

  return { content: finalText, source };
}
