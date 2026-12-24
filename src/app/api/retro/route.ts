import { NextResponse } from 'next/server';
import { runGardenerRetro } from '@/lib/gardener-retro';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const maxRulesParam = Number(searchParams.get('maxRules') ?? 5);
    const report = runGardenerRetro({
      maxRules: Number.isFinite(maxRulesParam) ? maxRulesParam : 5,
    });
    return NextResponse.json(report);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '执行园丁复盘失败' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { maxRules?: number };
    const report = runGardenerRetro({
      maxRules: typeof body.maxRules === 'number' ? body.maxRules : 5,
    });
    return NextResponse.json(report);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '执行园丁复盘失败' },
      { status: 500 }
    );
  }
}
