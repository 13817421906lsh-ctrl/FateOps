import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { AgentBundleManifest, AgentBundleSummary } from './types';
import { DATA_ROOT } from './data-root';

export const BUNDLES_DIR = path.join(DATA_ROOT, 'roster', 'bundles');

const SAFE_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/;
const DEFAULT_MAX_MEMORY_CHARS = 12_000;
const DEFAULT_MAX_REF_CHARS = 6_000;

export function assertSafeBundleIdentifier(raw: string, label: string): string {
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed.includes('..') ||
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('\0') ||
    path.isAbsolute(trimmed) ||
    !SAFE_ID_RE.test(trimmed)
  ) {
    throw new Error(`非法的 ${label}：${raw}`);
  }
  return trimmed;
}

function assertContainedPath(baseDir: string, candidatePath: string, label: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedCandidate = path.resolve(candidatePath);
  const rel = path.relative(resolvedBase, resolvedCandidate);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`检测到越界路径访问（${label}）：${candidatePath}`);
  }
  return resolvedCandidate;
}

function collectFilesSorted(rootDir: string, currentDir = rootDir, acc: string[] = []): string[] {
  if (!fs.existsSync(currentDir)) return acc;
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const full = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      collectFilesSorted(rootDir, full, acc);
    } else if (entry.isFile()) {
      acc.push(path.relative(rootDir, full).replace(/\\/g, '/'));
    }
  }
  return acc;
}

export function computeBlueprintChecksum(blueprintDir: string): string {
  const resolved = path.resolve(blueprintDir);
  const files = collectFilesSorted(resolved);
  const hash = crypto.createHash('sha256');
  for (const relPath of files) {
    hash.update(relPath, 'utf-8');
    hash.update('\0');
    hash.update(fs.readFileSync(path.join(resolved, relPath)));
    hash.update('\0');
  }
  return hash.digest('hex');
}

function normalizeManifest(raw: unknown): AgentBundleManifest {
  if (!raw || typeof raw !== 'object') {
    throw new Error('bundle.json 必须是 JSON 对象。');
  }
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? assertSafeBundleIdentifier(obj.id, 'bundleId') : '';
  const version = typeof obj.version === 'string' ? obj.version.trim() : '';
  const authorAlias = typeof obj.authorAlias === 'string' ? obj.authorAlias.trim() : '';
  const license = typeof obj.license === 'string' ? obj.license.trim() : '';
  const entrypointSkill = typeof obj.entrypointSkill === 'string' ? obj.entrypointSkill.trim() : '';
  const checksumSha256 = typeof obj.checksumSha256 === 'string' ? obj.checksumSha256.trim().toLowerCase() : '';
  const cognitiveTags = Array.isArray(obj.cognitiveTags)
    ? obj.cognitiveTags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).map((t) => t.trim())
    : [];

  if (!id) throw new Error('bundle.json 缺少有效的 id。');
  if (!version) throw new Error('bundle.json 缺少 version。');
  if (!authorAlias) throw new Error('bundle.json 缺少 authorAlias。');
  if (!license) throw new Error('bundle.json 缺少 license。');
  if (!entrypointSkill) throw new Error('bundle.json 缺少 entrypointSkill。');

  const safeEntrypoint = entrypointSkill.replace(/\\/g, '/');
  if (safeEntrypoint.includes('..') || path.isAbsolute(safeEntrypoint)) {
    throw new Error(`非法的 entrypointSkill 路径：${entrypointSkill}`);
  }

  return {
    schemaVersion: '1.0',
    id,
    version,
    authorAlias,
    license,
    cognitiveTags,
    entrypointSkill: safeEntrypoint,
    checksumSha256,
    displayName: typeof obj.displayName === 'string' ? obj.displayName.trim() : undefined,
    description: typeof obj.description === 'string' ? obj.description.trim() : undefined,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt.trim() : undefined,
  };
}

export function validateBundleManifest(bundleDir: string): AgentBundleSummary {
  const absBundleDir = path.resolve(bundleDir);
  const manifestPath = path.join(absBundleDir, 'bundle.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`未找到 bundle.json：${manifestPath}`);
  }

  const rawText = fs.readFileSync(manifestPath, 'utf-8').replace(/^\uFEFF/, '');
  const manifest = normalizeManifest(JSON.parse(rawText));

  const blueprintDir = assertContainedPath(absBundleDir, path.join(absBundleDir, 'blueprint'), 'blueprint');
  if (!fs.existsSync(blueprintDir) || !fs.statSync(blueprintDir).isDirectory()) {
    throw new Error(`缺少 blueprint/ 目录：${blueprintDir}`);
  }

  const skillPath = assertContainedPath(
    blueprintDir,
    path.join(blueprintDir, manifest.entrypointSkill),
    'entrypointSkill'
  );
  if (!fs.existsSync(skillPath) || !fs.statSync(skillPath).isFile()) {
    throw new Error(`blueprint 入口文件不存在：${skillPath}`);
  }

  const computedChecksumSha256 = computeBlueprintChecksum(blueprintDir);
  const checksumValid =
    !manifest.checksumSha256 || manifest.checksumSha256 === computedChecksumSha256;

  const refsDir = path.join(blueprintDir, 'references');
  const referenceCount = fs.existsSync(refsDir) ? collectFilesSorted(refsDir).length : 0;

  const workspacesDir = path.join(absBundleDir, 'workspaces');
  const clientScopes: string[] = [];
  if (fs.existsSync(workspacesDir) && fs.statSync(workspacesDir).isDirectory()) {
    for (const entry of fs.readdirSync(workspacesDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      if (!SAFE_ID_RE.test(entry.name)) continue;
      if (fs.existsSync(path.join(workspacesDir, entry.name, 'company_memory.md'))) {
        clientScopes.push(entry.name);
      }
    }
    clientScopes.sort((a, b) => a.localeCompare(b));
  }

  return {
    manifest,
    bundleDir: absBundleDir,
    computedChecksumSha256,
    checksumValid,
    clientScopes,
    referenceCount,
    valid: checksumValid,
    error: checksumValid
      ? undefined
      : `checksumSha256 不匹配：manifest=${manifest.checksumSha256}，computed=${computedChecksumSha256}`,
  };
}

export function listBundles(bundlesRootDir = BUNDLES_DIR): AgentBundleSummary[] {
  if (!fs.existsSync(bundlesRootDir)) return [];
  const entries = fs.readdirSync(bundlesRootDir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  const results: AgentBundleSummary[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (entry.name.startsWith('.')) continue;
    const dir = path.join(bundlesRootDir, entry.name);
    if (!fs.existsSync(path.join(dir, 'bundle.json'))) continue;
    try {
      results.push(validateBundleManifest(dir));
    } catch (err) {
      results.push({
        manifest: {
          schemaVersion: '1.0',
          id: entry.name,
          version: '0.0.0',
          authorAlias: 'unknown',
          license: 'unknown',
          cognitiveTags: [],
          entrypointSkill: 'SKILL.md',
          checksumSha256: '',
        },
        bundleDir: path.resolve(dir),
        computedChecksumSha256: '',
        checksumValid: false,
        clientScopes: [],
        referenceCount: 0,
        valid: false,
        error: err instanceof Error ? err.message : '无效的 Bundle',
      });
    }
  }
  return results;
}

export interface AssembleBundleOptions {
  bundlesRootDir?: string;
  maxMemoryChars?: number;
  maxRefChars?: number;
  includeReferences?: boolean;
}

export interface AssembledBundlePrompt {
  bundleId: string;
  clientScopeId: string | null;
  checksumSha256: string;
  systemPrompt: string;
  hasCompanyMemory: boolean;
  referenceFilesIncluded: string[];
}

export function assembleBundlePrompt(
  bundleId: string,
  clientScopeId?: string,
  options: AssembleBundleOptions = {}
): AssembledBundlePrompt {
  const safeBundleId = assertSafeBundleIdentifier(bundleId, 'bundleId');
  const rootDir = path.resolve(options.bundlesRootDir ?? BUNDLES_DIR);
  const bundleDir = assertContainedPath(rootDir, path.join(rootDir, safeBundleId), 'bundleDir');

  const summary = validateBundleManifest(bundleDir);
  if (!summary.checksumValid) {
    throw new Error(summary.error ?? 'Bundle 校验失败。');
  }

  const blueprintDir = path.join(bundleDir, 'blueprint');
  const skillPath = assertContainedPath(
    blueprintDir,
    path.join(blueprintDir, summary.manifest.entrypointSkill),
    'entrypointSkill'
  );
  const skillContent = fs.readFileSync(skillPath, 'utf-8').replace(/^\uFEFF/, '');

  const parts: string[] = [
    `<agent_blueprint id="${safeBundleId}" version="${summary.manifest.version}" sha256="${summary.computedChecksumSha256}">`,
    skillContent.trim(),
    '</agent_blueprint>',
  ];

  const referenceFilesIncluded: string[] = [];
  if (options.includeReferences !== false) {
    const refsDir = path.join(blueprintDir, 'references');
    if (fs.existsSync(refsDir) && fs.statSync(refsDir).isDirectory()) {
      const refBudget = options.maxRefChars ?? DEFAULT_MAX_REF_CHARS;
      let used = 0;
      for (const rel of collectFilesSorted(refsDir)) {
        if (used >= refBudget) break;
        const absRef = assertContainedPath(refsDir, path.join(refsDir, rel), 'reference');
        const raw = fs.readFileSync(absRef, 'utf-8').replace(/^\uFEFF/, '');
        const remaining = refBudget - used;
        const snippet = raw.length > remaining ? `${raw.slice(0, remaining)}\n...[truncated]` : raw;
        used += snippet.length;
        referenceFilesIncluded.push(rel);
        parts.push(`<blueprint_reference file="${rel}">\n${snippet.trim()}\n</blueprint_reference>`);
      }
    }
  }

  let safeScope: string | null = null;
  let hasCompanyMemory = false;
  if (clientScopeId !== undefined && clientScopeId.trim() !== '') {
    safeScope = assertSafeBundleIdentifier(clientScopeId, 'clientScopeId');
    const workspacesDir = path.join(bundleDir, 'workspaces');
    const scopeDir = assertContainedPath(
      workspacesDir,
      path.join(workspacesDir, safeScope),
      'clientScopeDir'
    );
    const memoryPath = assertContainedPath(
      scopeDir,
      path.join(scopeDir, 'company_memory.md'),
      'company_memory.md'
    );
    if (fs.existsSync(memoryPath) && fs.statSync(memoryPath).isFile()) {
      const rawMem = fs.readFileSync(memoryPath, 'utf-8').replace(/^\uFEFF/, '');
      const memBudget = options.maxMemoryChars ?? DEFAULT_MAX_MEMORY_CHARS;
      const clipped = rawMem.length > memBudget ? `${rawMem.slice(0, memBudget)}\n...[truncated]` : rawMem;
      hasCompanyMemory = true;
      parts.push(`<company_memory scope="${safeScope}">\n${clipped.trim()}\n</company_memory>`);
    }
  }

  return {
    bundleId: safeBundleId,
    clientScopeId: safeScope,
    checksumSha256: summary.computedChecksumSha256,
    systemPrompt: parts.join('\n\n'),
    hasCompanyMemory,
    referenceFilesIncluded,
  };
}

export async function purgeClientMemory(
  bundleId: string,
  clientScopeId: string,
  bundlesRootDir = BUNDLES_DIR
): Promise<{ bundleId: string; clientScopeId: string; purged: boolean }> {
  const safeBundleId = assertSafeBundleIdentifier(bundleId, 'bundleId');
  const safeScope = assertSafeBundleIdentifier(clientScopeId, 'clientScopeId');
  const rootDir = path.resolve(bundlesRootDir);
  const bundleDir = assertContainedPath(rootDir, path.join(rootDir, safeBundleId), 'bundleDir');
  const workspacesDir = assertContainedPath(bundleDir, path.join(bundleDir, 'workspaces'), 'workspacesDir');
  const scopeDir = assertContainedPath(workspacesDir, path.join(workspacesDir, safeScope), 'clientScopeDir');

  if (!fs.existsSync(scopeDir)) {
    return { bundleId: safeBundleId, clientScopeId: safeScope, purged: false };
  }

  // Never allow touching blueprint/ even if misconfigured
  const blueprintDir = path.resolve(bundleDir, 'blueprint');
  if (scopeDir === blueprintDir || scopeDir.startsWith(blueprintDir + path.sep)) {
    throw new Error('拒绝删除受保护的 blueprint/ 目录。');
  }

  await fsp.rm(scopeDir, { recursive: true, force: true });
  return { bundleId: safeBundleId, clientScopeId: safeScope, purged: true };
}

export async function importBundleFromDirectory(
  sourceDir: string,
  bundlesRootDir = BUNDLES_DIR
): Promise<AgentBundleSummary> {
  const absSource = path.resolve(sourceDir);
  const validated = validateBundleManifest(absSource);
  if (!validated.checksumValid) {
    throw new Error(validated.error ?? '源 Bundle 校验和验证失败。');
  }

  const rootDir = path.resolve(bundlesRootDir);
  const targetDir = assertContainedPath(
    rootDir,
    path.join(rootDir, validated.manifest.id),
    'targetBundleDir'
  );
  await fsp.mkdir(rootDir, { recursive: true });
  await fsp.rm(targetDir, { recursive: true, force: true });
  await fsp.mkdir(targetDir, { recursive: true });

  await fsp.cp(path.join(absSource, 'bundle.json'), path.join(targetDir, 'bundle.json'));
  await fsp.cp(path.join(absSource, 'blueprint'), path.join(targetDir, 'blueprint'), {
    recursive: true,
  });
  await fsp.mkdir(path.join(targetDir, 'workspaces'), { recursive: true });

  return validateBundleManifest(targetDir);
}
