import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { AgentInvocation, AgentRunResult, LocalCliAgentConfig } from '../types';

const DEFAULT_TIMEOUT_MS = 180_000;
const KILL_GRACE_MS = 2_000;

function isExistingFile(filePath: string): boolean {
  try {
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

/**
 * Resolve a CLI command to a concrete executable path.
 * On Windows, checks .exe / .cmd / .bat shims along PATH to avoid ENOENT.
 */
export function resolveCliExecutable(command: string): string | null {
  const trimmed = command.trim();
  if (!trimmed) return null;

  const isWin = process.platform === 'win32';
  const winExts = ['.exe', '.cmd', '.bat', '.com'];
  const hasDirSep = trimmed.includes('/') || trimmed.includes('\\');

  if (hasDirSep || path.isAbsolute(trimmed)) {
    if (isExistingFile(trimmed)) return trimmed;
    if (isWin && !path.extname(trimmed)) {
      for (const ext of winExts) {
        if (isExistingFile(`${trimmed}${ext}`)) return `${trimmed}${ext}`;
      }
    }
    return null;
  }

  const pathEnv = process.env.PATH || process.env.Path || '';
  const dirs = pathEnv.split(path.delimiter).filter(Boolean);
  const hasExt = Boolean(path.extname(trimmed));

  for (const dir of dirs) {
    if (isWin) {
      const candidates = hasExt ? [trimmed] : [...winExts.map((ext) => `${trimmed}${ext}`), trimmed];
      for (const candidate of candidates) {
        const full = path.join(dir, candidate);
        if (isExistingFile(full)) return full;
      }
    } else {
      const full = path.join(dir, trimmed);
      if (isExistingFile(full)) return full;
    }
  }

  return null;
}

function buildAllowlistedEnv(envAllowlist?: string[]): NodeJS.ProcessEnv {
  const env: Record<string, string> = {
    PYTHONIOENCODING: 'utf-8',
  };

  const baseKeys = ['PATH', 'Path', 'HOME', 'USERPROFILE'];
  for (const key of baseKeys) {
    const val = process.env[key];
    if (val !== undefined) {
      env[key] = val;
    }
  }

  if (Array.isArray(envAllowlist)) {
    for (const rawKey of envAllowlist) {
      const key = rawKey.trim();
      if (!key) continue;
      const val = process.env[key];
      if (val !== undefined) {
        env[key] = val;
      }
    }
  }

  return env as NodeJS.ProcessEnv;
}

function composePromptText(invocation: AgentInvocation): string {
  const sys = invocation.systemPrompt.trim();
  const usr = invocation.userPrompt.trim();
  if (sys && usr) {
    return `${sys}\n\n---\n\n${usr}`;
  }
  return sys || usr;
}

function buildSpawnSpec(
  resolvedExe: string,
  args: string[]
): { command: string; args: string[] } {
  const isWin = process.platform === 'win32';
  const ext = path.extname(resolvedExe).toLowerCase();
  if (isWin && (ext === '.cmd' || ext === '.bat')) {
    const comspec = process.env.ComSpec || 'cmd.exe';
    return {
      command: comspec,
      args: ['/d', '/c', resolvedExe, ...args],
    };
  }
  return { command: resolvedExe, args };
}

export async function runLocalCliAgent(
  config: LocalCliAgentConfig,
  invocation: AgentInvocation
): Promise<AgentRunResult> {
  const startedAt = Date.now();
  const timeoutMs = invocation.timeoutMs ?? config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const resolvedExe = resolveCliExecutable(config.command);
  if (!resolvedExe) {
    throw new Error(`找不到本地 CLI 可执行文件：${config.command}`);
  }

  const promptText = composePromptText(invocation);
  const inputMode = config.inputMode === 'file' ? 'file' : 'stdin';
  let tempPromptFile: string | null = null;

  try {
    let finalArgs = Array.isArray(config.args) ? [...config.args] : [];
    if (inputMode === 'file') {
      const token = crypto.randomBytes(6).toString('hex');
      tempPromptFile = path.join(os.tmpdir(), `fateops-prompt-${token}.txt`);
      await fsp.writeFile(tempPromptFile, promptText, 'utf-8');
      let replaced = false;
      finalArgs = finalArgs.map((arg) => {
        if (arg.includes('{{prompt_file}}')) {
          replaced = true;
          return arg.replaceAll('{{prompt_file}}', tempPromptFile as string);
        }
        return arg;
      });
      if (!replaced) {
        finalArgs.push(tempPromptFile);
      }
    }

    const spec = buildSpawnSpec(resolvedExe, finalArgs);
    const env = buildAllowlistedEnv(config.envAllowlist);

    return await new Promise<AgentRunResult>((resolve, reject) => {
      const child = spawn(spec.command, spec.args, {
        cwd: config.cwd?.trim() || process.cwd(),
        env,
        shell: false,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      const stdoutChunks: Buffer[] = [];
      const stderrChunks: Buffer[] = [];
      let timedOut = false;
      let settled = false;
      let killTimer: NodeJS.Timeout | null = null;

      const clearTimers = () => {
        clearTimeout(timeoutTimer);
        if (killTimer) {
          clearTimeout(killTimer);
          killTimer = null;
        }
      };

      const finishReject = (err: Error) => {
        if (settled) return;
        settled = true;
        clearTimers();
        reject(err);
      };

      const finishResolve = (res: AgentRunResult) => {
        if (settled) return;
        settled = true;
        clearTimers();
        resolve(res);
      };

      const timeoutTimer = setTimeout(() => {
        timedOut = true;
        try {
          child.kill('SIGTERM');
        } catch {
          // ignore if process already exited
        }
        killTimer = setTimeout(() => {
          try {
            child.kill('SIGKILL');
          } catch {
            // ignore
          }
        }, KILL_GRACE_MS);
        killTimer.unref?.();
      }, timeoutMs);
      timeoutTimer.unref?.();

      child.stdout.on('data', (chunk: Buffer) => stdoutChunks.push(chunk));
      child.stderr.on('data', (chunk: Buffer) => stderrChunks.push(chunk));

      child.on('error', (err) => {
        finishReject(new Error(`启动本地 CLI 失败 (${config.command})：${err.message}`));
      });

      child.on('close', (code, signal) => {
        const durationMs = Date.now() - startedAt;
        const stdout = Buffer.concat(stdoutChunks).toString('utf-8').trim();
        const stderr = Buffer.concat(stderrChunks).toString('utf-8').trim();
        const stderrSnippet = stderr ? stderr.slice(0, 400) : undefined;

        if (timedOut) {
          finishReject(
            new Error(
              `本地 CLI 执行超时（>${timeoutMs}ms，信号：${signal ?? 'SIGTERM'}）${stderrSnippet ? `：${stderrSnippet}` : ''}`
            )
          );
          return;
        }

        if (code !== 0) {
          finishReject(
            new Error(
              `本地 CLI 异常退出（code=${code ?? 'null'}）${stderrSnippet ? `：${stderrSnippet}` : ''}`
            )
          );
          return;
        }

        finishResolve({
          content: stdout,
          adapterKind: 'local_cli',
          durationMs,
          exitCode: code,
          stderrSnippet,
        });
      });

      if (inputMode === 'stdin') {
        child.stdin.on('error', () => {
          // ignore EPIPE if child closed stdin early
        });
        child.stdin.end(promptText, 'utf-8');
      } else {
        child.stdin.end();
      }
    });
  } finally {
    if (tempPromptFile) {
      await fsp.rm(tempPromptFile, { force: true }).catch(() => {});
    }
  }
}
