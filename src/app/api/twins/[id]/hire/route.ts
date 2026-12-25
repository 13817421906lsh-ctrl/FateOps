import { NextResponse } from 'next/server';
import { getAgentTwin } from '@/lib/agent-twins';
import { checkTwinLease } from '@/lib/hire-gateway';
import { executeTwinViaCoreOrUpstream } from '@/lib/marketplace-router';
import type { Locale, TwinHireLeaseContext } from '@/lib/types';

export const runtime = 'nodejs';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const twin = getAgentTwin(id, { sanitizePublic: false });
    if (!twin) {
      return NextResponse.json({ error: `Twin not found: ${id}` }, { status: 404 });
    }

    const body = (await req.json()) as {
      prompt?: string;
      locale?: Locale;
      clientScopeId?: string;
      leaseContext?: TwinHireLeaseContext;
    };
    const prompt = String(body.prompt ?? '').trim();
    if (!prompt) {
      return NextResponse.json({ error: 'prompt is required' }, { status: 400 });
    }
    const locale: Locale = body.locale === 'en' ? 'en' : 'zh';

    // Step 1: Pluggable Lease Gateway Check
    const lease = checkTwinLease(twin, body.leaseContext);
    if (!lease.allowed) {
      return NextResponse.json(
        {
          error: lease.reason || 'Twin lease check failed.',
          lease,
        },
        { status: 403 }
      );
    }

    // Step 2: Execute via Protected Core, External Upstream, or Local Preview with IP Guard
    try {
      const outcome = await executeTwinViaCoreOrUpstream(twin, prompt, locale, {
        clientScopeId: body.clientScopeId,
      });

      return NextResponse.json({
        ok: true,
        twinId: twin.id,
        adapterKind: outcome.adapterKind,
        lease,
        leakBlocked: outcome.leakBlocked,
        content: outcome.content,
        durationMs: outcome.durationMs,
      });
    } catch (execErr) {
      return NextResponse.json(
        {
          error: execErr instanceof Error ? execErr.message : 'Upstream execution failed',
          lease,
        },
        { status: 502 }
      );
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to execute twin hire' },
      { status: 400 }
    );
  }
}
