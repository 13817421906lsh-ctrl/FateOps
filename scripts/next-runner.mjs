import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const command = args[0] || 'dev';
const cwd = process.cwd();
const env = { ...process.env };

const wasmDir = path.join(cwd, 'node_modules', '@next', 'swc-wasm-nodejs');
const wasmEntry = path.join(wasmDir, 'wasm.js');

if (!env.NEXT_TEST_WASM_DIR && fs.existsSync(wasmEntry) && process.platform === 'win32') {
  // Probe native SWC in an isolated child process so a failed DLL init cannot poison this process's exit code
  const probe = spawnSync(
    process.execPath,
    ['-e', "require('@next/swc-win32-x64-msvc')"],
    { cwd, stdio: 'ignore', timeout: 5000 }
  );

  if (probe.status !== 0) {
    env.NEXT_TEST_WASM_DIR = wasmDir;
    console.log('[FateOps] Using @next/swc-wasm-nodejs fallback on win32.');
  }
}

const nextBin = path.join(cwd, 'node_modules', 'next', 'dist', 'bin', 'next');
const child = spawn(process.execPath, [nextBin, command, ...args.slice(1)], {
  stdio: 'inherit',
  env,
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    if (!child.killed) {
      child.kill(signal);
    }
  });
}

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
