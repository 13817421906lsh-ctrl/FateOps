import { NextRequest, NextResponse } from 'next/server';
import { syncTaskFromDisk } from '@/lib/fs-store';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const detail = syncTaskFromDisk(id);
    return NextResponse.json(detail);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '读取任务失败';
    const status = msg.includes('不存在') ? 404 : msg.includes('非法') ? 400 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
