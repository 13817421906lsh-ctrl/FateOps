import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import {
  buildSubtaskPrompt,
  getReadySubtasks,
  markDownstreamStale,
  tickOrchestration,
  validateDagPlan,
} from '../src/lib/dag-scheduler';
import {
  readOrchestrationPlan,
  saveOrchestrationPlan,
  withPlanLock,
  writeSubtaskTextFile,
} from '../src/lib/fs-store';
import type { OrchestrationPlan, SubtaskNode } from '../src/lib/types';

const TMP_WORKSPACES = path.join(os.tmpdir(), `fateops-dag-test-${process.pid}`);

after(() => {
  if (fs.existsSync(TMP_WORKSPACES)) {
    fs.rmSync(TMP_WORKSPACES, { recursive: true, force: true });
  }
});

function makeNode(id: string, dependsOn: string[] = [], status: SubtaskNode['status'] = 'queued'): SubtaskNode {
  return {
    id,
    title: `Title ${id}`,
    objective: `Objective for ${id}`,
    dependsOn,
    rubric: [{ id: 'R1', criterion: 'Must be concrete', weight: 'hard' }],
    suggestedMbti: 'INTJ',
    status,
    attempt: 1,
    revisionCount: 0,
    maxRevisions: 2,
  };
}

function makePlan(taskId: string, subtasks: SubtaskNode[]): OrchestrationPlan {
  const now = new Date().toISOString();
  return {
    taskId,
    schemaVersion: '0.3',
    maxConcurrency: 3,
    generatedAt: now,
    updatedAt: now,
    subtasks,
  };
}

describe('dag-scheduler', () => {
  it('validates acyclic DAG and rejects cycles, missing deps, and >12 nodes via Kahn', () => {
    const valid = makePlan('task_dag_1', [
      makeNode('st_1'),
      makeNode('st_2', ['st_1']),
      makeNode('st_3', ['st_1']),
      makeNode('st_4', ['st_2', 'st_3']),
    ]);
    const order = validateDagPlan(valid);
    assert.equal(order[0], 'st_1');
    assert.equal(order[order.length - 1], 'st_4');

    const cyclic = makePlan('task_cyc', [
      makeNode('st_1', ['st_2']),
      makeNode('st_2', ['st_1']),
    ]);
    assert.throws(() => validateDagPlan(cyclic), /循环依赖|环/);

    const missingDep = makePlan('task_miss', [makeNode('st_1', ['st_999'])]);
    assert.throws(() => validateDagPlan(missingDep), /不存在的上游依赖/);

    const tooMany = makePlan(
      'task_many',
      Array.from({ length: 13 }, (_, i) => makeNode(`st_${i + 1}`))
    );
    assert.throws(() => validateDagPlan(tooMany), /不能超过 12/);
  });

  it('computes parallel topological readiness and runs ready nodes via tickOrchestration', async () => {
    const taskId = 'task_parallel';
    const plan = makePlan(taskId, [
      makeNode('st_1', [], 'done'),
      makeNode('st_2', ['st_1'], 'queued'),
      makeNode('st_3', ['st_1'], 'queued'),
      makeNode('st_4', ['st_2', 'st_3'], 'queued'),
    ]);

    const ready = getReadySubtasks(plan).map((n) => n.id);
    assert.deepEqual(ready, ['st_2', 'st_3']);

    await saveOrchestrationPlan(taskId, plan, TMP_WORKSPACES);
    const tick = await tickOrchestration(taskId, {
      workspacesRoot: TMP_WORKSPACES,
      executor: async (node) => ({
        content: `Output from ${node.id}`,
        adapterKind: 'local_cli',
        durationMs: 5,
      }),
    });

    assert.deepEqual(tick.launchedIds, ['st_2', 'st_3']);
    assert.deepEqual(tick.completedIds, ['st_2', 'st_3']);
    assert.equal(tick.plan.subtasks.find((s) => s.id === 'st_2')?.status, 'review');
    assert.equal(tick.plan.subtasks.find((s) => s.id === 'st_4')?.status, 'queued');
  });

  it('injects full direct upstream when <=12k chars and falls back to summary.md when >12k chars', async () => {
    const taskId = 'task_budget';
    const plan = makePlan(taskId, [
      makeNode('st_a', [], 'done'),
      makeNode('st_sibling', [], 'done'),
      makeNode('st_b', ['st_a'], 'queued'),
    ]);

    await writeSubtaskTextFile(taskId, 'st_a', 'output.md', 'SHORT_UPSTREAM_A', TMP_WORKSPACES);
    await writeSubtaskTextFile(taskId, 'st_sibling', 'output.md', 'UNRELATED_SIBLING', TMP_WORKSPACES);

    const smallPrompt = buildSubtaskPrompt(taskId, plan, plan.subtasks[2], {
      workspacesRoot: TMP_WORKSPACES,
    });
    assert.equal(smallPrompt.usedSummaryFallback, false);
    assert.ok(smallPrompt.userPrompt.includes('<upstream_artifact id="st_a"'));
    assert.ok(smallPrompt.userPrompt.includes('SHORT_UPSTREAM_A'));
    assert.ok(!smallPrompt.userPrompt.includes('UNRELATED_SIBLING'));

    // Exceed 12,000-char budget -> must fall back to summary.md
    await writeSubtaskTextFile(taskId, 'st_a', 'output.md', 'X'.repeat(13_500), TMP_WORKSPACES);
    await writeSubtaskTextFile(taskId, 'st_a', 'summary.md', 'CONCISE_SUMMARY_A', TMP_WORKSPACES);

    const largePrompt = buildSubtaskPrompt(taskId, plan, plan.subtasks[2], {
      workspacesRoot: TMP_WORKSPACES,
    });
    assert.equal(largePrompt.usedSummaryFallback, true);
    assert.ok(largePrompt.userPrompt.includes('mode="summary"'));
    assert.ok(largePrompt.userPrompt.includes('CONCISE_SUMMARY_A'));
    assert.ok(!largePrompt.userPrompt.includes('X'.repeat(2_000)));
  });

  it('cascades stale status to downstream done nodes without auto-rerunning', () => {
    const plan = makePlan('task_stale', [
      makeNode('st_1', [], 'done'),
      makeNode('st_2', ['st_1'], 'done'),
      makeNode('st_3', ['st_2'], 'done'),
      makeNode('st_other', [], 'done'),
    ]);

    const marked = markDownstreamStale(plan, 'st_1');
    assert.deepEqual(marked, ['st_2', 'st_3']);
    assert.equal(plan.subtasks.find((s) => s.id === 'st_2')?.status, 'stale');
    assert.equal(plan.subtasks.find((s) => s.id === 'st_3')?.status, 'stale');
    assert.equal(plan.subtasks.find((s) => s.id === 'st_other')?.status, 'done');
  });

  it('serializes concurrent plan.json mutations safely via withPlanLock', async () => {
    const taskId = 'task_lock';
    const plan = makePlan(taskId, [makeNode('st_1')]);
    await saveOrchestrationPlan(taskId, plan, TMP_WORKSPACES);

    await Promise.all(
      Array.from({ length: 8 }, () =>
        withPlanLock(taskId, async () => {
          const current = readOrchestrationPlan(taskId, TMP_WORKSPACES)!;
          await new Promise((r) => setTimeout(r, 5));
          current.subtasks[0].revisionCount += 1;
          await saveOrchestrationPlan(taskId, current, TMP_WORKSPACES);
        })
      )
    );

    const finalPlan = readOrchestrationPlan(taskId, TMP_WORKSPACES)!;
    assert.equal(finalPlan.subtasks[0].revisionCount, 8);
  });
});
