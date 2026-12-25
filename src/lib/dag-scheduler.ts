import fs from 'node:fs';
import path from 'node:path';
import { getAgentTwin } from './agent-twins';
import {
  getSubtaskDir,
  readOrchestrationPlan,
  readSubtaskFeedback,
  readSubtaskTextFile,
  resolveTaskDir,
  saveOrchestrationPlan,
  withPlanLock,
  WORKSPACES_DIR,
  writeSubtaskTextFile,
} from './fs-store';
import { executeAgent } from './llm-client';
import { executeTwinViaCoreOrUpstream, type TwinExecutorFn } from './marketplace-router';
import { resolveProviderConfig } from './providers-store';
import { assembleSkillSystemPrompt } from './skill-roster';
import type {
  AgentInvocation,
  AgentProviderConfig,
  AgentRunResult,
  OrchestrationPlan,
  SubtaskNode,
} from './types';

export const MAX_DAG_SUBTASKS = 12;
export const DEFAULT_UPSTREAM_CHAR_BUDGET = 12_000;
export const MAX_SUMMARY_CHARS = 1_500;

/**
 * Static Kahn topological validation:
 * - 1..12 subtasks
 * - unique non-empty IDs
 * - every dependsOn references an existing subtask ID (no self-loop)
 * - acyclic graph
 */
export function validateDagPlan(plan: Pick<OrchestrationPlan, 'subtasks'>): string[] {
  const subtasks = Array.isArray(plan.subtasks) ? plan.subtasks : [];
  if (subtasks.length === 0) {
    throw new Error('DAG 计划至少需要包含 1 个子任务节点。');
  }
  if (subtasks.length > MAX_DAG_SUBTASKS) {
    throw new Error(`DAG 子任务数量不能超过 ${MAX_DAG_SUBTASKS} 个（当前：${subtasks.length}）。`);
  }

  const nodeMap = new Map<string, SubtaskNode>();
  for (const node of subtasks) {
    const id = (node.id ?? '').trim();
    if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
      throw new Error(`子任务 ID 非法：${node.id}`);
    }
    if (nodeMap.has(id)) {
      throw new Error(`存在重复的子任务 ID：${id}`);
    }
    nodeMap.set(id, node);
  }

  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();
  for (const node of subtasks) {
    inDegree.set(node.id, 0);
    adjacency.set(node.id, []);
  }

  for (const node of subtasks) {
    const deps = Array.isArray(node.dependsOn) ? node.dependsOn : [];
    const seenDeps = new Set<string>();
    for (const depId of deps) {
      if (depId === node.id) {
        throw new Error(`子任务 ${node.id} 不能依赖自身（存在环）。`);
      }
      if (!nodeMap.has(depId)) {
        throw new Error(`子任务 ${node.id} 引用了不存在的上游依赖：${depId}`);
      }
      if (seenDeps.has(depId)) continue;
      seenDeps.add(depId);
      adjacency.get(depId)!.push(node.id);
      inDegree.set(node.id, (inDegree.get(node.id) ?? 0) + 1);
    }
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }

  const sorted: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    sorted.push(current);
    for (const next of adjacency.get(current) ?? []) {
      const nextDeg = (inDegree.get(next) ?? 0) - 1;
      inDegree.set(next, nextDeg);
      if (nextDeg === 0) queue.push(next);
    }
  }

  if (sorted.length !== subtasks.length) {
    throw new Error('DAG 计划存在循环依赖（Kahn 拓扑排序未通过），请解除环路后重试。');
  }

  return sorted;
}

export function getReadySubtasks(plan: OrchestrationPlan): SubtaskNode[] {
  const statusById = new Map(plan.subtasks.map((s) => [s.id, s.status]));
  return plan.subtasks.filter((node) => {
    if (node.status === 'revise_requested') return true;
    if (node.status !== 'queued') return false;
    return node.dependsOn.every((depId) => statusById.get(depId) === 'done');
  });
}

/**
 * Mark all downstream `done` (or `review`) nodes as `stale` via reverse adjacency traversal.
 * Does NOT auto-rerun them.
 */
export function markDownstreamStale(plan: OrchestrationPlan, sourceSubtaskId: string): string[] {
  const reverseAdj = new Map<string, string[]>();
  for (const node of plan.subtasks) {
    for (const depId of node.dependsOn) {
      if (!reverseAdj.has(depId)) reverseAdj.set(depId, []);
      reverseAdj.get(depId)!.push(node.id);
    }
  }

  const nodeById = new Map(plan.subtasks.map((n) => [n.id, n]));
  const visited = new Set<string>([sourceSubtaskId]);
  const queue: string[] = [...(reverseAdj.get(sourceSubtaskId) ?? [])];
  const marked: string[] = [];

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    if (visited.has(currentId)) continue;
    visited.add(currentId);

    const node = nodeById.get(currentId);
    if (node && (node.status === 'done' || node.status === 'review')) {
      node.status = 'stale';
      node.updatedAt = new Date().toISOString();
      marked.push(node.id);
    }

    for (const childId of reverseAdj.get(currentId) ?? []) {
      if (!visited.has(childId)) queue.push(childId);
    }
  }

  return marked;
}

export interface BuiltSubtaskPrompt {
  systemPrompt: string;
  userPrompt: string;
  usedSummaryFallback: boolean;
  injectedUpstreamIds: string[];
}

/**
 * Direct-upstream budgeted injection:
 * - Injects ONLY direct `dependsOn` upstream artifacts.
 * - If combined direct upstream `output.md` length <= 12,000 chars, inject full text wrapped in
 *   `<upstream_artifact id="..." title="...">`; otherwise fall back to upstream `summary.md`
 *   (<= 1,500 chars) with file path reference.
 */
export function buildSubtaskPrompt(
  taskId: string,
  plan: OrchestrationPlan,
  subtask: SubtaskNode,
  options?: {
    briefContent?: string;
    workspacesRoot?: string;
    maxUpstreamChars?: number;
  }
): BuiltSubtaskPrompt {
  const workspacesRoot = options?.workspacesRoot ?? WORKSPACES_DIR;
  const budget = options?.maxUpstreamChars ?? DEFAULT_UPSTREAM_CHAR_BUDGET;
  const nodeById = new Map(plan.subtasks.map((n) => [n.id, n]));

  const directDeps = subtask.dependsOn
    .map((depId) => nodeById.get(depId))
    .filter((n): n is SubtaskNode => Boolean(n));

  const rawOutputs = directDeps.map((dep) => {
    const outputText = readSubtaskTextFile(taskId, dep.id, 'output.md', workspacesRoot) ?? '';
    const summaryText = readSubtaskTextFile(taskId, dep.id, 'summary.md', workspacesRoot) ?? '';
    const outputRelPath = `workspaces/${taskId}/subtasks/${dep.id}/output.md`;
    return { dep, outputText, summaryText, outputRelPath };
  });

  const combinedOutputChars = rawOutputs.reduce((sum, item) => sum + item.outputText.length, 0);
  const useSummaryFallback = combinedOutputChars > budget;

  const upstreamBlocks = rawOutputs.map(({ dep, outputText, summaryText, outputRelPath }) => {
    if (!useSummaryFallback) {
      return `<upstream_artifact id="${dep.id}" title="${dep.title}">\n${outputText.trim()}\n</upstream_artifact>`;
    }
    const fallbackBody = (summaryText.trim() || outputText.trim()).slice(0, MAX_SUMMARY_CHARS);
    return `<upstream_artifact id="${dep.id}" title="${dep.title}" mode="summary" source="${outputRelPath}">\n${fallbackBody}\n</upstream_artifact>`;
  });

  let systemPrompt = [
    `你是 FateOps Orca DAG 子任务执行专家（建议认知风格：${subtask.suggestedMbti ?? 'INTJ'}）。`,
    `你的职责是高质量完成当前子任务，严格满足验收清单（Rubric），并仅基于直接上游产物与任务说明作答。`,
  ].join('\n');

  if (subtask.skillId) {
    try {
      systemPrompt = assembleSkillSystemPrompt(subtask.skillId);
    } catch {
      // keep default system prompt if skill is unavailable
    }
  }

  const rubricLines =
    subtask.rubric.length > 0
      ? subtask.rubric.map((r) => `- [${r.id}] (${r.weight}) ${r.criterion}`).join('\n')
      : '- [R1] (hard) 完整回答子任务目标并给出可执行交付物';

  const sections: string[] = [];
  if (options?.briefContent?.trim()) {
    sections.push(`## 总任务背景\n${options.briefContent.trim()}`);
  }
  sections.push(
    `## 当前子任务：${subtask.id} · ${subtask.title}\n${subtask.objective.trim()}\n\n### 子任务验收清单\n${rubricLines}`
  );

  if (upstreamBlocks.length > 0) {
    sections.push(`## 直接上游交付物\n${upstreamBlocks.join('\n\n')}`);
  }

  const handoffText = readSubtaskTextFile(taskId, subtask.id, 'handoff.md', workspacesRoot);
  if (handoffText?.trim()) {
    sections.push(`## 前任离职交接单（避坑与保留链路）\n${handoffText.trim()}`);
  }

  if (subtask.status === 'revise_requested') {
    const priorDraft = readSubtaskTextFile(taskId, subtask.id, 'output.md', workspacesRoot);
    const unresolvedFeedback = readSubtaskFeedback(taskId, subtask.id, workspacesRoot).filter(
      (f) => !f.resolved
    );
    if (priorDraft?.trim()) {
      sections.push(`## 上一版草稿\n${priorDraft.trim()}`);
    }
    if (unresolvedFeedback.length > 0) {
      sections.push(
        `## 人类修订反馈（请逐条修正）\n${unresolvedFeedback.map((f) => `- ${f.comment}`).join('\n')}`
      );
    }
  }

  return {
    systemPrompt,
    userPrompt: sections.join('\n\n---\n\n'),
    usedSummaryFallback: useSummaryFallback,
    injectedUpstreamIds: directDeps.map((d) => d.id),
  };
}

export type SubtaskExecutorFn = (
  node: SubtaskNode,
  invocation: AgentInvocation
) => Promise<AgentRunResult>;

export interface TickOrchestrationResult {
  plan: OrchestrationPlan;
  launchedIds: string[];
  completedIds: string[];
  failedIds: string[];
}

export async function tickOrchestration(
  taskId: string,
  options?: {
    workspacesRoot?: string;
    onlySubtaskId?: string;
    executor?: SubtaskExecutorFn;
    twinsRootDir?: string;
    twinExecutor?: TwinExecutorFn;
  }
): Promise<TickOrchestrationResult> {
  const workspacesRoot = options?.workspacesRoot ?? WORKSPACES_DIR;
  const taskDir = resolveTaskDir(taskId, workspacesRoot);
  const briefPath = path.join(taskDir, 'brief.md');
  const briefContent = fs.existsSync(briefPath) ? fs.readFileSync(briefPath, 'utf-8') : '';

  const toRun: Array<{ node: SubtaskNode; prompt: BuiltSubtaskPrompt }> = [];

  await withPlanLock(taskId, async () => {
    const plan = readOrchestrationPlan(taskId, workspacesRoot);
    if (!plan) {
      throw new Error(`未找到任务 ${taskId} 的 plan.json`);
    }
    validateDagPlan(plan);

    const workingCount = plan.subtasks.filter((s) => s.status === 'working').length;
    const maxConcurrency = Math.max(1, plan.maxConcurrency || 3);
    const capacity = Math.max(0, maxConcurrency - workingCount);

    let ready = getReadySubtasks(plan);
    if (options?.onlySubtaskId) {
      ready = ready.filter((n) => n.id === options.onlySubtaskId);
    }
    const picked = ready.slice(0, capacity);

    for (const node of picked) {
      const prompt = buildSubtaskPrompt(taskId, plan, node, {
        briefContent,
        workspacesRoot,
      });
      node.status = 'working';
      node.lastError = undefined;
      node.updatedAt = new Date().toISOString();
      toRun.push({ node: { ...node }, prompt });
    }

    if (picked.length > 0) {
      await saveOrchestrationPlan(taskId, plan, workspacesRoot);
    }
  });

  if (toRun.length === 0) {
    const latest = readOrchestrationPlan(taskId, workspacesRoot);
    if (!latest) throw new Error(`未找到任务 ${taskId} 的 plan.json`);
    return { plan: latest, launchedIds: [], completedIds: [], failedIds: [] };
  }

  const runOne = async (item: { node: SubtaskNode; prompt: BuiltSubtaskPrompt }) => {
    const invocation: AgentInvocation = {
      taskId,
      slotId: item.node.id,
      systemPrompt: item.prompt.systemPrompt,
      userPrompt: item.prompt.userPrompt,
    };

    if (options?.executor) {
      return options.executor(item.node, invocation);
    }

    if (item.node.twinId) {
      const twin = getAgentTwin(item.node.twinId, {
        twinsRootDir: options?.twinsRootDir,
        sanitizePublic: false,
      });
      if (!twin) {
        throw new Error(`未找到节点绑定的数字分身：${item.node.twinId}`);
      }
      const outcome = await executeTwinViaCoreOrUpstream(twin, item.prompt.userPrompt, 'zh', {
        executor: options?.twinExecutor,
      });
      return {
        content: outcome.content,
        adapterKind: outcome.adapterKind,
        durationMs: outcome.durationMs ?? 0,
      };
    }

    const resolved = resolveProviderConfig(item.node.providerId, false);
    if (!resolved) {
      throw new Error('尚未配置可用执行器（API / Local CLI / Webhook），请先在 BYOM 抽屉配置。');
    }
    const execConfig: AgentProviderConfig = resolved.config;
    return executeAgent(execConfig, invocation);
  };

  const settled = await Promise.allSettled(
    toRun.map(async (item) => {
      const result = await runOne(item);
      await writeSubtaskTextFile(taskId, item.node.id, 'output.md', `${result.content}\n`, workspacesRoot);
      return { id: item.node.id, result };
    })
  );

  const completedIds: string[] = [];
  const failedIds: string[] = [];

  const finalPlan = await withPlanLock(taskId, async () => {
    const plan = readOrchestrationPlan(taskId, workspacesRoot);
    if (!plan) throw new Error(`未找到任务 ${taskId} 的 plan.json`);

    for (let i = 0; i < toRun.length; i++) {
      const targetId = toRun[i].node.id;
      const node = plan.subtasks.find((s) => s.id === targetId);
      if (!node) continue;

      const outcome = settled[i];
      if (outcome.status === 'fulfilled') {
        node.status = 'review';
        node.lastError = undefined;
        node.updatedAt = new Date().toISOString();
        completedIds.push(targetId);
      } else {
        node.status = 'failed';
        node.lastError =
          outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason);
        node.updatedAt = new Date().toISOString();
        failedIds.push(targetId);
      }
    }

    await saveOrchestrationPlan(taskId, plan, workspacesRoot);
    return plan;
  });

  // Ensure subtask directories exist for readability
  for (const id of completedIds) {
    fs.mkdirSync(getSubtaskDir(taskId, id, workspacesRoot), { recursive: true });
  }

  return {
    plan: finalPlan,
    launchedIds: toRun.map((t) => t.node.id),
    completedIds,
    failedIds,
  };
}
