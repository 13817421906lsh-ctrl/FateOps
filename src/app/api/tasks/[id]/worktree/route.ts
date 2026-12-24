import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { ensureTaskMeta, getTaskDir, ROOT_DIR } from '@/lib/fs-store';
import {
  cleanupSlotWorktree,
  createSlotWorktree,
  exportOrApplyWorktreePatch,
  getWorktreePatch,
} from '@/lib/worktree-sandbox';

export const dynamic = 'force-dynamic';

function resolveWorktreeDir(taskId: string, slotId?: string, explicitDir?: string): string {
  if (explicitDir && explicitDir.trim()) {
    return path.resolve(explicitDir.trim());
  }
  const safeSlot = (slotId ?? '').trim();
  if (!safeSlot) {
    throw new Error('缺少参数 slotId 或 worktreeDir');
  }
  return path.join(ROOT_DIR, '.worktrees', taskId, safeSlot);
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    ensureTaskMeta(id);
    const slotId = req.nextUrl.searchParams.get('slotId') ?? undefined;
    const worktreeDir = resolveWorktreeDir(
      id,
      slotId,
      req.nextUrl.searchParams.get('worktreeDir') ?? undefined
    );
    const summary = await getWorktreePatch(worktreeDir);
    return NextResponse.json(summary);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '读取 Worktree 补丁失败' },
      { status: 400 }
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    ensureTaskMeta(id);
    const body = (await req.json().catch(() => ({}))) as {
      action?: 'create' | 'inspect' | 'export_patch' | 'apply_check' | 'cleanup';
      slotId?: string;
      worktreeDir?: string;
      repoRoot?: string;
    };

    const action = body.action;
    const repoRoot = body.repoRoot?.trim() ? path.resolve(body.repoRoot.trim()) : ROOT_DIR;

    if (action === 'create') {
      if (!body.slotId?.trim()) {
        return NextResponse.json({ error: '缺少参数 slotId' }, { status: 400 });
      }
      const info = await createSlotWorktree(repoRoot, id, body.slotId.trim());
      return NextResponse.json({ action, worktree: info });
    }

    const worktreeDir = resolveWorktreeDir(id, body.slotId, body.worktreeDir);

    if (action === 'inspect') {
      const summary = await getWorktreePatch(worktreeDir);
      return NextResponse.json({ action, ...summary });
    }

    if (action === 'export_patch') {
      const patchName = `${(body.slotId ?? path.basename(worktreeDir)).replace(/[^a-zA-Z0-9._-]/g, '_')}.patch`;
      const outPath = path.join(getTaskDir(id), 'patches', patchName);
      const result = await exportOrApplyWorktreePatch(repoRoot, worktreeDir, 'export_patch', outPath);
      return NextResponse.json({ action, ...result });
    }

    if (action === 'apply_check') {
      const result = await exportOrApplyWorktreePatch(repoRoot, worktreeDir, 'apply_check');
      return NextResponse.json({ action, ...result });
    }

    if (action === 'cleanup') {
      await cleanupSlotWorktree(repoRoot, worktreeDir);
      return NextResponse.json({ action, cleaned: true, worktreeDir });
    }

    return NextResponse.json({ error: `不支持的 worktree action：${String(action)}` }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Worktree 操作失败' },
      { status: 400 }
    );
  }
}
