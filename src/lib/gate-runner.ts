import { spawn } from 'node:child_process';
import type { GateResult } from './types';

const FORBIDDEN_EXECUTABLES = new Set([
  'rm',
  'rmdir',
  'del',
  'erase',
  'format',
  'shutdown',
  'reboot',
  'mkfs',
  'dd',
  'powershell',
  'pwsh',
  'cmd',
  'sh',
  'bash',
]);

const DEFAULT_TIMEOUT_MS = 60_000;
const MAX_SNIPPET_CHARS = 2_000;

export function tokenizeGateCommand(command: string): string[] {
  const trimmed = command.trim();
  if (!trimmed) {
    throw new Error('门禁命令不能为空。');
  }
  if (/[\r\n]/.test(trimmed)) {
    throw new Error(`门禁命令包含不允许的换行符：${trimmed}`);
  }

  const tokens: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;

  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    const next = trimmed[i + 1] ?? '';

    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }

    if (
      ch === ';' ||
      ch === '|' ||
      ch === '&' ||
      ch === '`' ||
      ch === '>' ||
      ch === '<' ||
      (ch === '$' && next === '(')
    ) {
      throw new Error(`门禁命令包含不允许的 Shell 连接符或重定向：${trimmed}`);
    }

    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
      continue;
    }
    current += ch;
  }

  if (quote) {
    throw new Error('门禁命令引号未闭合。');
  }
  if (current.length > 0) {
    tokens.push(current);
  }
  if (tokens.length === 0) {
    throw new Error('门禁命令解析为空。');
  }

  const bin = tokens[0].toLowerCase().replace(/\.(exe|cmd|bat)$/i, '');
  if (FORBIDDEN_EXECUTABLES.has(bin)) {
    throw new Error(`拒绝执行高风险命令：${tokens[0]}`);
  }
  if (bin === 'git' && tokens.some((t) => t.toLowerCase() === 'push' || t === '--force' || t === '-f')) {
    throw new Error('门禁命令禁止执行 git push 或强制写操作。');
  }

  return tokens;
}

export interface RunGateOptions {
  cwd?: string;
  timeoutMs?: number;
  maxOutputChars?: number;
}

export async function runMechanicalGate(
  command: string,
  options: RunGateOptions = {}
): Promise<GateResult> {
  const tokens = tokenizeGateCommand(command);
  const rawBin = tokens[0];
  const args = tokens.slice(1);
  const isWin = process.platform === 'win32';
  const executable =
    isWin && /^(npm|npx|pnpm|yarn)$/i.test(rawBin) ? `${rawBin}.cmd` : rawBin;
  const cwd = options.cwd ?? process.cwd();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxChars = options.maxOutputChars ?? MAX_SNIPPET_CHARS;

  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, {
      cwd,
      shell: false,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const chunks: Buffer[] = [];
    let settled = false;
    let timedOut = false;

    const timer = setTimeout(() => {
      if (settled) return;
      timedOut = true;
      try {
        child.kill('SIGTERM');
      } catch {
        // ignore
      }
    }, timeoutMs);
    timer.unref?.();

    child.stdout.on('data', (c: Buffer) => chunks.push(c));
    child.stderr.on('data', (c: Buffer) => chunks.push(c));

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new Error(`无法启动门禁命令 "${rawBin}"：${err.message}`));
    });

    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const rawOutput = Buffer.concat(chunks).toString('utf-8').trim();
      const snippetBody = timedOut
        ? `[TIMEOUT > ${timeoutMs}ms]\n${rawOutput}`.trim()
        : rawOutput;
      const outputSnippet =
        snippetBody.length > maxChars
          ? `${snippetBody.slice(0, maxChars)}\n...[truncated]`
          : snippetBody;
      const exitCode = timedOut ? 124 : (code ?? 1);
      resolve({
        command: command.trim(),
        exitCode,
        passed: !timedOut && exitCode === 0,
        outputSnippet,
        checkedAt: new Date().toISOString(),
      });
    });
  });
}
