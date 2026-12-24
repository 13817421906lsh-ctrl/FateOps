import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import {
  cleanupSlotWorktree,
  createSlotWorktree,
  exportOrApplyWorktreePatch,
  getWorktreePatch,
} from '../src/lib/worktree-sandbox';

const TMP_REPO = path.join(os.tmpdir(), `fateops-worktree-test-${process.pid}`);

function gitSync(cwd: string, args: string[]): string {
  const res = spawnSync('git', ['-c', 'safe.directory=*', ...args], { cwd, encoding: 'utf-8', shell: false });
  if (res.status !== 0) {
    throw new Error(`git ${args.join(' ')} failed: ${res.stderr || res.stdout}`);
  }
  return (res.stdout ?? '').trim();
}

after(() => {
  if (fs.existsSync(TMP_REPO)) {
    fs.rmSync(TMP_REPO, { recursive: true, force: true });
  }
});

describe('worktree-sandbox', () => {
  it('creates isolated worktree, exports patch without dirtying main repo, and cleans up', async () => {
    fs.rmSync(TMP_REPO, { recursive: true, force: true });
    fs.mkdirSync(TMP_REPO, { recursive: true });

    gitSync(TMP_REPO, ['init']);
    gitSync(TMP_REPO, ['config', 'user.name', 'FateOps Test']);
    gitSync(TMP_REPO, ['config', 'user.email', 'test@fateops.local']);
    fs.writeFileSync(path.join(TMP_REPO, 'hello.txt'), 'line1\n', 'utf-8');
    gitSync(TMP_REPO, ['add', 'hello.txt']);
    gitSync(TMP_REPO, ['commit', '-m', 'init']);

    const info = await createSlotWorktree(TMP_REPO, 'task_wt_1', 'slot_1');
    assert.ok(fs.existsSync(info.worktreeDir));
    assert.ok(info.worktreeDir.includes('.worktrees'));

    // Modify file inside isolated worktree only
    fs.writeFileSync(path.join(info.worktreeDir, 'hello.txt'), 'line1\nline2_from_slot_1\n', 'utf-8');

    // Main repo must remain completely clean (ignore .worktrees via status check on hello.txt)
    const mainContent = fs.readFileSync(path.join(TMP_REPO, 'hello.txt'), 'utf-8');
    assert.equal(mainContent, 'line1\n');
    assert.equal(gitSync(TMP_REPO, ['diff']), '');

    const patchSummary = await getWorktreePatch(info.worktreeDir);
    assert.equal(patchSummary.hasChanges, true);
    assert.ok(patchSummary.statusShort.includes('hello.txt'));
    assert.ok(patchSummary.diff.includes('line2_from_slot_1'));

    const exportedPath = path.join(TMP_REPO, 'exported_slot_1.patch');
    const exp = await exportOrApplyWorktreePatch(
      TMP_REPO,
      info.worktreeDir,
      'export_patch',
      exportedPath
    );
    assert.equal(exp.hasChanges, true);
    assert.ok(exp.patchPath && fs.existsSync(exp.patchPath));
    assert.ok(fs.readFileSync(exportedPath, 'utf-8').includes('line2_from_slot_1'));

    const check = await exportOrApplyWorktreePatch(TMP_REPO, info.worktreeDir, 'apply_check');
    assert.equal(check.checkPassed, true);

    await cleanupSlotWorktree(TMP_REPO, info.worktreeDir);
    assert.equal(fs.existsSync(info.worktreeDir), false);
  });
});
