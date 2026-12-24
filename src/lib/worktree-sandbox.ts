import { spawn } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { WorktreeSandboxInfo } from './types';

function sanitizeSegment(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9._-]/g, '_');
  if (!cleaned) {
    throw new Error(`非法标识符：${raw}`);
  }
  return cleaned;
}

function normalizeSafeDir(targetPath: string): string {
  return path.resolve(targetPath).replace(/\\/g, '/');
}

function runGit(
  cwd: string,
  args: string[],
  safeDirs: string[] = [cwd],
  timeoutMs = 30_000
): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const safeArgs: string[] = [];
    const seen = new Set<string>();
    for (const dir of safeDirs) {
      if (!dir) continue;
      const normalized = normalizeSafeDir(dir);
      if (seen.has(normalized)) continue;
      seen.add(normalized);
      safeArgs.push('-c', `safe.directory=${normalized}`);
    }

    const child = spawn('git', [...safeArgs, ...args], {
      cwd,
      shell: false,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        child.kill('SIGTERM');
      } catch {
        // ignore
      }
      reject(new Error(`git ${args.join(' ')} 执行超时（>${timeoutMs}ms）`));
    }, timeoutMs);
    timer.unref?.();

    child.stdout.on('data', (c: Buffer) => stdoutChunks.push(c));
    child.stderr.on('data', (c: Buffer) => stderrChunks.push(c));

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new Error(`无法启动 git：${err.message}`));
    });

    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        code: code ?? 1,
        stdout: Buffer.concat(stdoutChunks).toString('utf-8'),
        stderr: Buffer.concat(stderrChunks).toString('utf-8'),
      });
    });
  });
}

async function runGitOrThrow(cwd: string, args: string[], safeDirs: string[] = [cwd]): Promise<string> {
  const res = await runGit(cwd, args, safeDirs);
  if (res.code !== 0) {
    throw new Error(
      `git ${args.join(' ')} 失败（code=${res.code}）：${(res.stderr || res.stdout).trim()}`
    );
  }
  return res.stdout;
}

export async function createSlotWorktree(
  repoRoot: string,
  taskId: string,
  slotOrSubtaskId: string
): Promise<WorktreeSandboxInfo> {
  const safeTask = sanitizeSegment(taskId);
  const safeSlot = sanitizeSegment(slotOrSubtaskId);
  const absRoot = path.resolve(repoRoot);
  const worktreeDir = path.join(absRoot, '.worktrees', safeTask, safeSlot);

  await fsp.mkdir(path.dirname(worktreeDir), { recursive: true });

  if (fs.existsSync(worktreeDir)) {
    await cleanupSlotWorktree(absRoot, worktreeDir);
  }

  await runGitOrThrow(absRoot, ['worktree', 'add', '--detach', worktreeDir, 'HEAD'], [absRoot, worktreeDir]);
  const headCommit = (await runGitOrThrow(worktreeDir, ['rev-parse', '--short', 'HEAD'], [absRoot, worktreeDir])).trim();

  return {
    taskId: safeTask,
    slotId: safeSlot,
    worktreeDir,
    branchOrCommit: headCommit || 'HEAD',
    createdAt: new Date().toISOString(),
  };
}

export interface WorktreePatchSummary {
  worktreeDir: string;
  statusShort: string;
  diff: string;
  hasChanges: boolean;
}

export async function getWorktreePatch(worktreeDir: string): Promise<WorktreePatchSummary> {
  const absDir = path.resolve(worktreeDir);
  if (!fs.existsSync(absDir)) {
    throw new Error(`Worktree 目录不存在：${absDir}`);
  }

  const safeDirs = [absDir];
  const statusShort = (await runGitOrThrow(absDir, ['status', '--short'], safeDirs)).trim();
  const trackedDiff = await runGitOrThrow(absDir, ['diff', 'HEAD'], safeDirs);

  // Also capture untracked files so callers can inspect brand-new files created in the sandbox
  const untrackedRaw = await runGitOrThrow(absDir, ['ls-files', '--others', '--exclude-standard'], safeDirs);
  const untrackedFiles = untrackedRaw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  let combinedDiff = trackedDiff;
  for (const relFile of untrackedFiles) {
    const res = await runGit(absDir, ['diff', '--no-index', '--', '/dev/null', relFile], safeDirs);
    // git diff --no-index exits with 1 when differences exist
    if (res.stdout.trim()) {
      combinedDiff += (combinedDiff && !combinedDiff.endsWith('\n') ? '\n' : '') + res.stdout;
    }
  }

  return {
    worktreeDir: absDir,
    statusShort,
    diff: combinedDiff,
    hasChanges: statusShort.length > 0 || combinedDiff.trim().length > 0,
  };
}

export async function exportOrApplyWorktreePatch(
  repoRoot: string,
  worktreeDir: string,
  mode: 'export_patch' | 'apply_check',
  outputPatchPath?: string
): Promise<{
  mode: 'export_patch' | 'apply_check';
  patchPath?: string;
  checkPassed?: boolean;
  message: string;
  hasChanges: boolean;
}> {
  const absRoot = path.resolve(repoRoot);
  const summary = await getWorktreePatch(worktreeDir);

  if (!summary.hasChanges) {
    return {
      mode,
      checkPassed: mode === 'apply_check' ? true : undefined,
      hasChanges: false,
      message: 'Worktree 中暂无代码改动。',
    };
  }

  if (mode === 'export_patch') {
    const targetPath =
      outputPatchPath ??
      path.join(path.dirname(path.resolve(worktreeDir)), `${path.basename(worktreeDir)}.patch`);
    await fsp.mkdir(path.dirname(targetPath), { recursive: true });
    await fsp.writeFile(targetPath, summary.diff, 'utf-8');
    return {
      mode,
      patchPath: targetPath,
      hasChanges: true,
      message: `已导出补丁文件：${targetPath}`,
    };
  }

  // apply_check: write patch to a temporary file inside worktree parent and run `git apply --check`
  const tempPatch = path.join(path.dirname(path.resolve(worktreeDir)), `.check_${Date.now()}.patch`);
  await fsp.writeFile(tempPatch, summary.diff, 'utf-8');
  try {
    const check = await runGit(absRoot, ['apply', '--check', tempPatch], [absRoot]);
    if (check.code === 0) {
      return {
        mode,
        checkPassed: true,
        hasChanges: true,
        message: 'git apply --check 校验通过，可安全应用到主工作区。',
      };
    }
    return {
      mode,
      checkPassed: false,
      hasChanges: true,
      message: `git apply --check 未通过：${(check.stderr || check.stdout).trim()}`,
    };
  } finally {
    await fsp.rm(tempPatch, { force: true }).catch(() => {});
  }
}

export async function cleanupSlotWorktree(repoRoot: string, worktreeDir: string): Promise<void> {
  const absRoot = path.resolve(repoRoot);
  const absDir = path.resolve(worktreeDir);
  const safeDirs = [absRoot, absDir];

  const res = await runGit(absRoot, ['worktree', 'remove', '--force', absDir], safeDirs);
  if (res.code !== 0 && fs.existsSync(absDir)) {
    await fsp.rm(absDir, { recursive: true, force: true });
  }
  await runGit(absRoot, ['worktree', 'prune'], [absRoot]).catch(() => {});
}
