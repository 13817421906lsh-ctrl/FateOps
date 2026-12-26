import { NextResponse } from 'next/server';
import { runRoundtableRound, type RoundtableRoundRequest } from '@/lib/roundtable';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as RoundtableRoundRequest;
    const result = await runRoundtableRound(body);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '圆桌碰撞执行失败' },
      { status: 400 }
    );
  }
}
