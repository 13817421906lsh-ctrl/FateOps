import { NextResponse } from 'next/server';
import { getAgentTwin } from '@/lib/agent-twins';
import { probeExternalUpstream } from '@/lib/marketplace-router';
import type { TwinUpstreamProtocol } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface ProbeBody {
  twinId?: string;
  upstreamEndpointUrl?: string;
  upstreamProtocol?: TwinUpstreamProtocol;
  upstreamModel?: string;
  upstreamAuthHeaderName?: string;
  upstreamAuthToken?: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as ProbeBody;
    const existingTwin = body.twinId
      ? getAgentTwin(body.twinId, { sanitizePublic: false })
      : null;

    const upstreamEndpointUrl =
      body.upstreamEndpointUrl?.trim() || existingTwin?.upstreamEndpointUrl?.trim() || '';
    if (!upstreamEndpointUrl) {
      return NextResponse.json(
        { error: 'Missing upstreamEndpointUrl' },
        { status: 400 }
      );
    }

    const upstreamProtocol: TwinUpstreamProtocol =
      body.upstreamProtocol === 'webhook'
        ? 'webhook'
        : body.upstreamProtocol === 'openai_compatible'
          ? 'openai_compatible'
          : existingTwin?.upstreamProtocol ?? 'openai_compatible';

    const upstreamModel =
      body.upstreamModel?.trim() || existingTwin?.upstreamModel?.trim() || undefined;
    const upstreamAuthHeaderName =
      body.upstreamAuthHeaderName?.trim() ||
      existingTwin?.upstreamAuthHeaderName?.trim() ||
      'Authorization';
    const upstreamAuthToken =
      body.upstreamAuthToken?.trim() || existingTwin?.upstreamAuthToken?.trim() || undefined;

    const result = await probeExternalUpstream({
      upstreamEndpointUrl,
      upstreamProtocol,
      upstreamModel,
      upstreamAuthHeaderName,
      upstreamAuthToken,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        latencyMs: 0,
        protocol: 'openai_compatible',
        message: err instanceof Error ? err.message : 'Upstream probe failed.',
      },
      { status: 500 }
    );
  }
}
