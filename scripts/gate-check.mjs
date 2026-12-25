import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const FORBIDDEN_RULES = [
  {
    label: 'Stray PowerShell Microsoft/ directory',
    match: (p) => /^Microsoft(\/|$)/i.test(p),
    fix: () => 'Remove-Item -Recurse -Force Microsoft',
  },
  {
    label: 'Temporary .worktrees/ directory',
    match: (p) => /^\.worktrees(\/|$)/i.test(p),
    fix: () => 'Remove-Item -Recurse -Force .worktrees',
  },
  {
    label: 'Local secret .env file',
    match: (p) => /^\.env(\..+)?$/i.test(p) && p.toLowerCase() !== '.env.example',
    fix: (p) => `git reset HEAD -- "${p}"`,
  },
  {
    label: 'Private Pro dataset (*.pro.json)',
    match: (p) => /\.pro\.json$/i.test(p),
    fix: (p) => `git reset HEAD -- "${p}"`,
  },
  {
    label: 'Local private config/results (*.local.json)',
    match: (p) => /\.local\.json$/i.test(p),
    fix: (p) => `git reset HEAD -- "${p}"`,
  },
  {
    label: 'Internal handoff note (HANDOFF_*.md)',
    match: (p) => /(^|\/)HANDOFF_[^/]+\.md$/i.test(p),
    fix: (p) => `git reset HEAD -- "${p}"`,
  },
  {
    label: 'Private roster file (roster/private_*)',
    match: (p) => /^roster\/private_/i.test(p),
    fix: (p) => `git reset HEAD -- "${p}"`,
  },
  {
    label: 'Local third-party skill directory (roster/skills/*/)',
    match: (p) => /^roster\/skills\/.+/.test(p) && p !== 'roster/skills/.gitkeep',
    fix: (p) => `git reset HEAD -- "${p}"`,
  },
  {
    label: 'Local private agent bundle (roster/bundles/*/)',
    match: (p) => /^roster\/bundles\/.+/.test(p) && p !== 'roster/bundles/.gitkeep',
    fix: (p) => `git reset HEAD -- "${p}"`,
  },
  {
    label: 'Local twin lease API keys (roster/twins/.leases.local.json)',
    match: (p) => /^roster\/twins\/\.leases\.local\.json$/i.test(p),
    fix: (p) => `git reset HEAD -- "${p}"`,
  },
  {
    label: 'Local gateway audit log (roster/twins/.gateway-audit.local.json)',
    match: (p) => /^roster\/twins\/\.gateway-audit\.local\.json$/i.test(p),
    fix: (p) => `git reset HEAD -- "${p}"`,
  },
  {
    label: 'Local private agent twin (roster/twins/*/)',
    match: (p) => /^roster\/twins\/.+/.test(p) && p !== 'roster/twins/.gitkeep',
    fix: (p) => `git reset HEAD -- "${p}"`,
  },
];

export function checkGitStatusHygiene(statusOutput) {
  const violations = [];
  const lines = String(statusOutput ?? '')
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);

  for (const line of lines) {
    // porcelain format: XY <path> (or XY <old> -> <new>)
    let rawPath = line.length >= 4 ? line.slice(3).trim() : line.trim();
    if (rawPath.includes(' -> ')) {
      rawPath = rawPath.split(' -> ').pop().trim();
    }
    rawPath = rawPath.replace(/^"+|"+$/g, '').replace(/\\/g, '/');

    for (const rule of FORBIDDEN_RULES) {
      if (rule.match(rawPath)) {
        violations.push({
          path: rawPath,
          reason: rule.label,
          fixCommand: rule.fix(rawPath),
        });
        break;
      }
    }
  }

  return {
    ok: violations.length === 0,
    violations,
  };
}

function runNodeScript(scriptRelPath, args, cwd) {
  const scriptPath = path.resolve(cwd, scriptRelPath);
  const res = spawnSync(process.execPath, [scriptPath, ...args], {
    cwd,
    stdio: 'inherit',
    shell: false,
  });
  if (res.error) {
    console.error(`[FateOps Gate] Failed to launch ${scriptRelPath}:`, res.error.message);
    return 1;
  }
  return res.status ?? 1;
}

function main() {
  const cwd = process.cwd();
  const safeDir = path.resolve(cwd).replace(/\\/g, '/');
  const includeBuild = process.argv.includes('--build');

  console.log('[FateOps Gate] 1/3 Checking git status hygiene...');
  const gitRes = spawnSync('git', ['-c', `safe.directory=${safeDir}`, 'status', '--short'], {
    cwd,
    encoding: 'utf-8',
    shell: false,
  });
  if (gitRes.status !== 0) {
    console.error('[FateOps Gate] git status failed:', (gitRes.stderr || gitRes.stdout).trim());
    process.exit(gitRes.status ?? 1);
  }

  const hygiene = checkGitStatusHygiene(gitRes.stdout);
  if (!hygiene.ok) {
    console.error('[FateOps Gate] Hygiene check FAILED. Forbidden or stray paths detected:');
    for (const v of hygiene.violations) {
      console.error(`  - ${v.path} (${v.reason})`);
      console.error(`    Fix: ${v.fixCommand}`);
    }
    process.exit(1);
  }
  console.log('[FateOps Gate] Hygiene check PASSED.');

  console.log('[FateOps Gate] 2/3 Running npm test (scripts/run-tests.mjs)...');
  const testCode = runNodeScript('scripts/run-tests.mjs', [], cwd);
  if (testCode !== 0) process.exit(testCode);

  console.log('[FateOps Gate] 3/3 Running tsc --noEmit...');
  const tscCode = runNodeScript('node_modules/typescript/bin/tsc', ['--noEmit'], cwd);
  if (tscCode !== 0) process.exit(tscCode);

  if (includeBuild) {
    console.log('[FateOps Gate] Extra: Running npm run build (scripts/next-runner.mjs)...');
    const buildCode = runNodeScript('scripts/next-runner.mjs', ['build'], cwd);
    if (buildCode !== 0) process.exit(buildCode);
  }

  console.log('[FateOps Gate] ALL CHECKS PASSED.');
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isDirectRun) {
  main();
}
