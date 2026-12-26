import { NextResponse } from 'next/server';
import {
  exportManifestPreview,
  getAgentTwin,
  listAgentTwins,
  toPublicTwinSummary,
  upsertAgentTwin,
  verifyCoreIntegrity,
  type UpsertTwinInput,
} from '@/lib/agent-twins';
import type { AgentTwinFilter, TwinBloodType, TwinCapabilityLevel } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const view = searchParams.get('view');
    const requestedId = searchParams.get('id');

    // Creator-only editing view: returns full AgentTwinProfile (including protected core)
    if (view === 'creator' && requestedId) {
      const twin = getAgentTwin(requestedId, { sanitizePublic: false });
      if (!twin) {
        return NextResponse.json({ error: `未找到分身：${requestedId}` }, { status: 404 });
      }
      return NextResponse.json({
        twin,
        coreIntegrity: verifyCoreIntegrity(twin),
        manifestPreview: exportManifestPreview(twin),
      });
    }

    const minAgeRaw = searchParams.get('minAge');
    const maxAgeRaw = searchParams.get('maxAge');
    const filter: AgentTwinFilter = {
      industry: searchParams.get('industry') || undefined,
      profession: searchParams.get('profession') || undefined,
      level: (searchParams.get('level') as TwinCapabilityLevel) || undefined,
      mbti: searchParams.get('mbti') || undefined,
      zodiac: searchParams.get('zodiac') || undefined,
      bloodType: (searchParams.get('bloodType') as TwinBloodType) || undefined,
      minAge: minAgeRaw ? Number(minAgeRaw) : undefined,
      maxAge: maxAgeRaw ? Number(maxAgeRaw) : undefined,
      goldOnly: searchParams.get('goldOnly') === 'true' || searchParams.get('goldOnly') === '1',
      arenaVerifiedOnly:
        searchParams.get('arenaVerifiedOnly') === 'true' ||
        searchParams.get('arenaVerifiedOnly') === '1',
      q: searchParams.get('q') || undefined,
      includePrivate: searchParams.get('includePrivate') !== 'false',
    };

    // Employer-facing default: strictly sanitized PublicAgentTwinSummary[]
    const twins = listAgentTwins(filter, { sanitizePublic: true }).map(toPublicTwinSummary);
    return NextResponse.json({ twins });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '读取 Agent 分身库失败' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as UpsertTwinInput;
    const saved = await upsertAgentTwin(body);
    return NextResponse.json(
      {
        ok: true,
        twin: toPublicTwinSummary(saved),
        manifestPreview: exportManifestPreview(saved),
      },
      { status: body.id ? 200 : 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '保存 Agent 分身失败' },
      { status: 400 }
    );
  }
}
