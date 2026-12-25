import { NextResponse } from 'next/server';
import { toPublicTwinSummary } from '@/lib/agent-twins';
import { runTwinArenaVerification } from '@/lib/twin-arena';
import type { Locale } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      caseId?: string;
      locale?: Locale;
    };
    const caseId = String(body.caseId ?? '').trim();
    if (!caseId) {
      return NextResponse.json({ error: 'caseId is required' }, { status: 400 });
    }
    const locale: Locale = body.locale === 'en' ? 'en' : 'zh';
    const result = await runTwinArenaVerification({
      twinId: id,
      caseId,
      locale,
    });
    return NextResponse.json({
      ok: true,
      verification: result.verification,
      deliverable: result.deliverable,
      rank: result.rank,
      twin: toPublicTwinSummary(result.twin),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Arena verification failed' },
      { status: 400 }
    );
  }
}
