import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const cwd = process.cwd();
const outDir = path.join(cwd, '.test-dist');
const tscBin = path.join(cwd, 'node_modules', 'typescript', 'bin', 'tsc');

function cleanup() {
  if (fs.existsSync(outDir)) {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
}

cleanup();

let exitCode = 1;
try {
  const compile = spawnSync(process.execPath, [tscBin, '-p', 'tsconfig.test.json'], {
    cwd,
    stdio: 'inherit',
  });

  if (compile.status !== 0) {
    exitCode = compile.status ?? 1;
  } else {
    const testsDir = path.join(outDir, 'tests');
    const testFiles = fs.existsSync(testsDir)
      ? fs
          .readdirSync(testsDir)
          .filter((name) => name.endsWith('.test.js'))
          .sort()
          .map((name) => path.join(testsDir, name))
      : [];

    if (testFiles.length === 0) {
      console.error('[FateOps Test] No compiled *.test.js files found.');
      exitCode = 1;
    } else {
      const run = spawnSync(process.execPath, ['--test', ...testFiles], {
        cwd,
        stdio: 'inherit',
      });
      exitCode = run.status ?? 1;
    }
  }
} finally {
  cleanup();
}

process.exit(exitCode);
