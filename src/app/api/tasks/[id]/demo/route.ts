import { NextRequest, NextResponse } from 'next/server';
import { DEMO_TASK_ID, loadDemoReplay, resetDemoWorkspace } from '@/lib/demo-replay';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (id !== DEMO_TASK_ID) {
      return NextResponse.json(
        { error: `演练回放与重置仅支持 ${DEMO_TASK_ID}` },
        { status: 400 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as { action?: 'load' | 'reset' };
    const action = body.action === 'reset' ? 'reset' : 'load';
    const task = action === 'reset' ? resetDemoWorkspace(id) : loadDemoReplay(id);

    return NextResponse.json({
      action,
      task,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '操作演练回放失败' },
      { status: 500 }
    );
  }
}
