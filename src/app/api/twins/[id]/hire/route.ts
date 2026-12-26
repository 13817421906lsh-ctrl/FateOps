import { NextResponse } from 'next/server';
import { getAgentTwin } from '@/lib/agent-twins';
import { appendGatewayAuditEntry } from '@/lib/gateway-audit';
import { checkTwinLease } from '@/lib/hire-gateway';
import {
  executeTwinViaCoreOrUpstream,
  formatConversationPrompt,
} from '@/lib/marketplace-router';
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
      messages?: Array<{ role: string; content: string }>;
      locale?: Locale;
      clientScopeId?: string;
      leaseContext?: TwinHireLeaseContext;
    };
    const rawPrompt = String(body.prompt ?? '').trim();
    const history = Array.isArray(body.messages) ? body.messages : [];
    const prompt =
      history.length > 0 ? formatConversationPrompt(history, rawPrompt || undefined) : rawPrompt;
    if (!prompt) {
      return NextResponse.json({ error: 'prompt or messages is required' }, { status: 400 });
    }
    const locale: Locale = body.locale === 'en' ? 'en' : 'zh';
    const startedAt = Date.now();

    // Step 1: Pluggable Lease Gateway Check
    const lease = checkTwinLease(twin, body.leaseContext);
    if (!lease.allowed) {
      await appendGatewayAuditEntry({
        twinId: twin.id,
        channel: 'web_hire',
        adapterKind: 'lease_gateway',
        status: 403,
        durationMs: Date.now() - startedAt,
        leakBlocked: false,
        errorCode: 'lease_denied',
      }).catch(() => undefined);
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

      await appendGatewayAuditEntry({
        twinId: twin.id,
        channel: 'web_hire',
        adapterKind: outcome.adapterKind,
        status: 200,
        durationMs: outcome.durationMs ?? Date.now() - startedAt,
        promptTokensEst: Math.max(1, Math.ceil(prompt.length / 4)),
        completionTokensEst: Math.max(1, Math.ceil(outcome.content.length / 4)),
        leakBlocked: outcome.leakBlocked,
      }).catch(() => undefined);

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
      await appendGatewayAuditEntry({
        twinId: twin.id,
        channel: 'web_hire',
        adapterKind: twin.upstreamEndpointUrl
          ? `upstream_${twin.upstreamProtocol ?? 'openai_compatible'}`
          : twin.providerId || 'local_preview',
        status: 502,
        durationMs: Date.now() - startedAt,
        leakBlocked: false,
        errorCode: 'upstream_error',
      }).catch(() => undefined);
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
