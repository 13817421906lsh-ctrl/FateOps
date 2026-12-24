import { NextResponse } from 'next/server';
import {
  assembleBundlePrompt,
  importBundleFromDirectory,
  listBundles,
  purgeClientMemory,
  validateBundleManifest,
} from '@/lib/agent-bundle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const bundles = listBundles();
    return NextResponse.json({ bundles });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '读取 Bundles 失败' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = typeof body.action === 'string' ? body.action.trim() : 'validate';

    if (action === 'purge_memory') {
      const bundleId = typeof body.bundleId === 'string' ? body.bundleId : '';
      const clientScopeId = typeof body.clientScopeId === 'string' ? body.clientScopeId : '';
      const result = await purgeClientMemory(bundleId, clientScopeId);
      return NextResponse.json({ ok: true, ...result, bundles: listBundles() });
    }

    if (action === 'assemble') {
      const bundleId = typeof body.bundleId === 'string' ? body.bundleId : '';
      const clientScopeId =
        typeof body.clientScopeId === 'string' ? body.clientScopeId : undefined;
      const assembled = assembleBundlePrompt(bundleId, clientScopeId);
      return NextResponse.json({ ok: true, assembled });
    }

    if (action === 'import') {
      const sourceDir = typeof body.sourceDir === 'string' ? body.sourceDir : '';
      if (!sourceDir.trim()) {
        return NextResponse.json({ error: '缺少 sourceDir 参数' }, { status: 400 });
      }
      const bundle = await importBundleFromDirectory(sourceDir);
      return NextResponse.json({ ok: true, bundle, bundles: listBundles() }, { status: 201 });
    }

    const sourceDir = typeof body.sourceDir === 'string' ? body.sourceDir : '';
    if (!sourceDir.trim()) {
      return NextResponse.json({ error: '缺少 sourceDir 参数' }, { status: 400 });
    }
    const bundle = validateBundleManifest(sourceDir);
    return NextResponse.json({ ok: true, bundle });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Bundle 操作失败' },
      { status: 400 }
    );
  }
}
