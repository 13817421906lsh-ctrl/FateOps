import fs from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { generatePlan } from '@/lib/coordinator-engine';
import { validateDagPlan } from '@/lib/dag-scheduler';
import {
  ensureTaskMeta,
  getTaskDir,
  readFinalOutput,
  readOrchestrationPlan,
  readSubtaskFeedback,
  readSubtaskTextFile,
  saveOrchestrationPlan,
  withPlanLock,
} from '@/lib/fs-store';
import type { OrchestrationPlan, SubtaskFeedback } from '@/lib/types';

export const dynamic = 'force-dynamic';

function buildPlanSnapshot(taskId: string, plan: OrchestrationPlan | null) {
  const outputs: Record<string, string> = {};
  const summaries: Record<string, string> = {};
  const handoffs: Record<string, string> = {};
  const feedbacks: Record<string, SubtaskFeedback[]> = {};

  if (plan) {
    for (const st of plan.subtasks) {
      const out = readSubtaskTextFile(taskId, st.id, 'output.md');
      if (out !== null) outputs[st.id] = out;
      const sum = readSubtaskTextFile(taskId, st.id, 'summary.md');
      if (sum !== null) summaries[st.id] = sum;
      const ho = readSubtaskTextFile(taskId, st.id, 'handoff.md');
      if (ho !== null) handoffs[st.id] = ho;
      feedbacks[st.id] = readSubtaskFeedback(taskId, st.id);
    }
  }

  return {
    plan,
    outputs,
    summaries,
    handoffs,
    feedbacks,
    finalOutput: readFinalOutput(taskId),
  };
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    ensureTaskMeta(id);
    const plan = readOrchestrationPlan(id);
    return NextResponse.json(buildPlanSnapshot(id, plan));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '读取 DAG 计划失败' },
      { status: 400 }
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    ensureTaskMeta(id);
    const taskDir = getTaskDir(id);
    const briefPath = path.join(taskDir, 'brief.md');
    const briefContent = fs.existsSync(briefPath) ? fs.readFileSync(briefPath, 'utf-8') : '';

    const body = (await req.json().catch(() => ({}))) as {
      plan?: OrchestrationPlan;
      maxConcurrency?: number;
    };

    if (body.plan) {
      const incoming: OrchestrationPlan = {
        ...body.plan,
        taskId: id,
        schemaVersion: body.plan.schemaVersion || '0.3',
        maxConcurrency: Math.max(1, Number(body.plan.maxConcurrency) || 3),
        generatedAt: body.plan.generatedAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      validateDagPlan(incoming);
      await withPlanLock(id, async () => {
        await saveOrchestrationPlan(id, incoming);
      });
      return NextResponse.json({
        ...buildPlanSnapshot(id, incoming),
        source: 'edited',
      });
    }

    const { plan, source } = await generatePlan(id, briefContent, {
      maxConcurrency: body.maxConcurrency,
    });
    return NextResponse.json({
      ...buildPlanSnapshot(id, plan),
      source,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '生成或保存 DAG 计划失败' },
      { status: 400 }
    );
  }
}
