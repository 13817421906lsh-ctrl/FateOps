import { NextResponse } from 'next/server';
import { getAgentTwin, toPublicTwinSummary } from '@/lib/agent-twins';
import { renderTwinBadgeSvg } from '@/lib/badge-svg';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  _req: Request,
  context: { params: Promise<{ twinId: string }> }
) {
  const { twinId } = await context.params;
  let summary = null;
  try {
    const twin = getAgentTwin(twinId, { sanitizePublic: true });
    if (twin && twin.visibility === 'public') {
      summary = toPublicTwinSummary(twin);
    }
  } catch {
    summary = null;
  }

  const svg = renderTwinBadgeSvg(summary, { twinId });
  return new NextResponse(svg, {
    status: summary ? 200 : 404,
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': summary
        ? 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600'
        : 'public, max-age=60',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
