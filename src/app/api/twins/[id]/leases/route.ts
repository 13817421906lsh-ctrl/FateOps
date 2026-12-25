import { NextResponse } from 'next/server';
import { getAgentTwin } from '@/lib/agent-twins';
import {
  issueTwinLeaseKey,
  listTwinLeaseKeys,
  revokeTwinLeaseKey,
} from '@/lib/lease-keys';
import type { TwinLeaseMode } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const twin = getAgentTwin(id, { sanitizePublic: true });
    if (!twin) {
      return NextResponse.json({ error: `Twin not found: ${id}` }, { status: 404 });
    }
    const leases = listTwinLeaseKeys(twin.id);
    return NextResponse.json({ leases });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to list lease keys' },
      { status: 400 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const twin = getAgentTwin(id, { sanitizePublic: true });
    if (!twin) {
      return NextResponse.json({ error: `Twin not found: ${id}` }, { status: 404 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      label?: string;
      mode?: TwinLeaseMode;
      maxCalls?: number;
      expiresAt?: string;
    };

    const { lease, plainKey } = await issueTwinLeaseKey({
      twinId: twin.id,
      label: body.label,
      mode: body.mode,
      maxCalls: body.maxCalls,
      expiresAt: body.expiresAt,
    });

    return NextResponse.json({ ok: true, lease, plainKey }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to issue lease key' },
      { status: 400 }
    );
  }
}

export async function DELETE(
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
    let leaseId = searchParams.get('leaseId')?.trim() || '';
    if (!leaseId) {
      const body = (await request.json().catch(() => ({}))) as { leaseId?: string };
      leaseId = String(body.leaseId ?? '').trim();
    }
    if (!leaseId) {
      return NextResponse.json({ error: 'leaseId is required' }, { status: 400 });
    }

    const lease = await revokeTwinLeaseKey(twin.id, leaseId);
    return NextResponse.json({ ok: true, lease });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to revoke lease key' },
      { status: 400 }
    );
  }
}
