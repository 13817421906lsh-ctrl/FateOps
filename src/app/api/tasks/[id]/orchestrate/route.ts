import fs from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { synthesizeFinalOutput } from '@/lib/coordinator-engine';
import { tickOrchestration } from '@/lib/dag-scheduler';
import { ensureTaskMeta, getTaskDir, readOrchestrationPlan } from '@/lib/fs-store';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    ensureTaskMeta(id);
    const body = (await req.json().catch(() => ({}))) as {
      action?: 'tick' | 'synthesize';
    };

    const action = body.action ?? 'tick';

    if (action === 'tick') {
      const result = await tickOrchestration(id);
      return NextResponse.json({
        action: 'tick',
        ...result,
      });
    }

    if (action === 'synthesize') {
      const plan = readOrchestrationPlan(id);
      if (!plan) {
        return NextResponse.json({ error: '尚未生成 plan.json' }, { status: 400 });
      }
      const briefPath = path.join(getTaskDir(id), 'brief.md');
      const briefContent = fs.existsSync(briefPath) ? fs.readFileSync(briefPath, 'utf-8') : '';
      const result = await synthesizeFinalOutput(id, briefContent, plan);
      return NextResponse.json({
        action: 'synthesize',
        plan: readOrchestrationPlan(id),
        finalOutput: result.content,
        source: result.source,
      });
    }

    return NextResponse.json({ error: `不支持的编排动作：${String(action)}` }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'DAG 编排执行失败' },
      { status: 400 }
    );
  }
}
