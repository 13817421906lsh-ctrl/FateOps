import { NextResponse } from 'next/server';
import { getAgentTwin } from '@/lib/agent-twins';
import {
  clearGatewayAuditEntries,
  listGatewayAuditEntries,
  summarizeGatewayAudit,
} from '@/lib/gateway-audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const twin = getAgentTwin(id, { sanitizePublic: true });
    if (!twin) {
      return NextResponse.json({ error: `Twin not found: ${id}` }, { status: 404 });
    }
    const { searchParams } = new URL(request.url);
    const limitParam = searchParams.get('limit');
    const limit = limitParam ? Number(limitParam) : 30;
    const entries = listGatewayAuditEntries({ twinId: twin.id, limit });
    const summary = summarizeGatewayAudit(twin.id);
    return NextResponse.json({ entries, summary });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to read gateway audit log' },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const twin = getAgentTwin(id, { sanitizePublic: true });
    if (!twin) {
      return NextResponse.json({ error: `Twin not found: ${id}` }, { status: 404 });
    }
    const removed = await clearGatewayAuditEntries(twin.id);
    return NextResponse.json({ ok: true, removed });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to clear gateway audit log' },
      { status: 400 }
    );
  }
}
