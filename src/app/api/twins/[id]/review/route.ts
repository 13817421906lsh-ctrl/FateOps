import { NextResponse } from 'next/server';
import { addAgentTwinReview, toPublicTwinSummary } from '@/lib/agent-twins';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      reviewerType?: 'creator_self' | 'employer';
      stars?: number;
      dimensions?: string[];
      comment?: string;
      taskSummary?: string;
    };

    const reviewerType = body.reviewerType === 'creator_self' ? 'creator_self' : 'employer';
    const stars = Number(body.stars ?? 5);
    if (!Number.isFinite(stars) || stars < 1 || stars > 5) {
      return NextResponse.json({ error: '星级必须在 1 到 5 之间' }, { status: 400 });
    }

    const { twin, review } = await addAgentTwinReview(id, {
      reviewerType,
      stars: Math.round(stars) as 1 | 2 | 3 | 4 | 5,
      dimensions: Array.isArray(body.dimensions) ? body.dimensions : [],
      comment: typeof body.comment === 'string' ? body.comment : '',
      taskSummary: typeof body.taskSummary === 'string' ? body.taskSummary : undefined,
    });

    return NextResponse.json(
      { ok: true, review, twin: toPublicTwinSummary(twin) },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '提交评价失败' },
      { status: 400 }
    );
  }
}
