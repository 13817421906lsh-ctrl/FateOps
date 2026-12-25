import { NextResponse } from 'next/server';
import { getAgentTwin, toPublicTwinSummary } from '@/lib/agent-twins';
import { exportFatePackage, importFatePackage } from '@/lib/fate-package';
import type { FatePackageKind } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface PackageRequestBody {
  action?: 'export' | 'import';
  twinId?: string;
  packageKind?: FatePackageKind;
  passphrase?: string;
  includeUpstream?: boolean;
  pkg?: unknown;
  visibility?: 'private' | 'public';
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as PackageRequestBody;

    if (body.action === 'export') {
      const twinId = String(body.twinId ?? '').trim();
      if (!twinId) {
        return NextResponse.json({ error: 'twinId is required' }, { status: 400 });
      }
      const twin = getAgentTwin(twinId, { sanitizePublic: false });
      if (!twin) {
        return NextResponse.json({ error: `Twin not found: ${twinId}` }, { status: 404 });
      }
      const packageKind: FatePackageKind =
        body.packageKind === 'sealed_core' ? 'sealed_core' : 'public_card';
      const pkg = exportFatePackage(twin, {
        packageKind,
        passphrase: body.passphrase,
        includeUpstream: body.includeUpstream,
      });
      const suffix = packageKind === 'sealed_core' ? 'sealed' : 'card';
      return NextResponse.json({
        ok: true,
        filename: `${twin.id}.${suffix}.fatepkg.json`,
        pkg,
      });
    }

    if (body.action === 'import') {
      const created = await importFatePackage(body.pkg, {
        passphrase: body.passphrase,
        visibility: body.visibility,
      });
      return NextResponse.json(
        {
          ok: true,
          twin: toPublicTwinSummary(created),
        },
        { status: 201 }
      );
    }

    return NextResponse.json(
      { error: 'Invalid action (must be "export" or "import")' },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Package operation failed' },
      { status: 400 }
    );
  }
}
