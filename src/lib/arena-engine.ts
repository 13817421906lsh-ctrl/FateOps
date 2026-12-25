import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type {
  ArenaBenchmarkCase,
  ArenaRubricCheck,
  ArenaRubricResultInput,
  ArenaRunRecord,
} from './types';
import { DATA_ROOT } from './data-root';

export const ARENA_DIR = path.join(DATA_ROOT, 'arena');
export const ARENA_CASES_DIR = path.join(ARENA_DIR, 'cases');
export const ARENA_RESULTS_PATH = path.join(ARENA_DIR, 'results.local.json');

const SAFE_CASE_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/;

function assertSafeCaseId(caseId: string): string {
  const trimmed = caseId.trim();
  if (!trimmed || trimmed.includes('..') || !SAFE_CASE_ID_RE.test(trimmed)) {
    throw new Error(`非法的 Arena 用例 ID：${caseId}`);
  }
  return trimmed;
}

function normalizeRubricCheck(raw: unknown): ArenaRubricCheck {
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id.trim() : '';
  const criterion = typeof obj.criterion === 'string' ? obj.criterion.trim() : '';
  const checkType = obj.checkType === 'red_herring' ? 'red_herring' : 'binary';
  if (!id || !criterion) {
    throw new Error('Arena Rubric 检查项缺少 id 或 criterion。');
  }
  return {
    id,
    criterion,
    checkType,
    weight: typeof obj.weight === 'number' ? obj.weight : checkType === 'red_herring' ? 0 : 1,
    module: typeof obj.module === 'string' ? obj.module.trim() : undefined,
  };
}

export function loadArenaCase(caseId: string, casesDir = ARENA_CASES_DIR): ArenaBenchmarkCase {
  const safeId = assertSafeCaseId(caseId);
  const filePath = path.join(path.resolve(casesDir), `${safeId}.json`);
  if (!fs.existsSync(filePath)) {
    throw new Error(`未找到 Arena 基准用例：${safeId}`);
  }
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8').replace(/^\uFEFF/, '')) as Record<
    string,
    unknown
  >;
  const rubricChecks = Array.isArray(raw.rubricChecks)
    ? raw.rubricChecks.map(normalizeRubricCheck)
    : [];
  const redHerringIds = Array.isArray(raw.redHerringIds)
    ? raw.redHerringIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    : rubricChecks.filter((c) => c.checkType === 'red_herring').map((c) => c.id);

  return {
    id: typeof raw.id === 'string' ? raw.id.trim() : safeId,
    version: typeof raw.version === 'string' ? raw.version.trim() : '1.0.0',
    title: typeof raw.title === 'string' ? raw.title.trim() : safeId,
    domain: typeof raw.domain === 'string' ? raw.domain.trim() : 'general',
    difficulty:
      raw.difficulty === 'medium' || raw.difficulty === 'hard' || raw.difficulty === 'expert'
        ? raw.difficulty
        : 'hard',
    briefText: typeof raw.briefText === 'string' ? raw.briefText : '',
    recommendedMbti: Array.isArray(raw.recommendedMbti)
      ? raw.recommendedMbti.filter((x): x is string => typeof x === 'string')
      : undefined,
    baselinePassRate:
      typeof raw.baselinePassRate === 'number' && Number.isFinite(raw.baselinePassRate)
        ? Math.max(0, Math.min(1, raw.baselinePassRate))
        : 0.5,
    rubricChecks,
    redHerringIds,
    tags: Array.isArray(raw.tags)
      ? raw.tags.filter((x): x is string => typeof x === 'string')
      : undefined,
  };
}

export function listArenaCases(casesDir = ARENA_CASES_DIR): ArenaBenchmarkCase[] {
  if (!fs.existsSync(casesDir)) return [];
  const files = fs
    .readdirSync(casesDir, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.json'))
    .map((e) => e.name.slice(0, -5))
    .sort((a, b) => a.localeCompare(b));

  const cases: ArenaBenchmarkCase[] = [];
  for (const id of files) {
    try {
      cases.push(loadArenaCase(id, casesDir));
    } catch {
      // skip invalid case JSON
    }
  }
  return cases;
}

export interface ArenaScoreSummary {
  passedCount: number;
  totalChecks: number;
  falsePositiveCount: number;
  passRate: number;
  netGainVsBaseline: number;
  resultHash: string;
}

export function scoreArenaSubmission(
  caseDef: ArenaBenchmarkCase,
  rubricResults: ArenaRubricResultInput[]
): ArenaScoreSummary {
  const resultMap = new Map<string, boolean>();
  for (const item of rubricResults) {
    if (item && typeof item.id === 'string') {
      resultMap.set(item.id.trim(), Boolean(item.passed));
    }
  }

  const redHerringSet = new Set(caseDef.redHerringIds);
  const binaryChecks = caseDef.rubricChecks.filter(
    (c) => c.checkType !== 'red_herring' && !redHerringSet.has(c.id)
  );
  const redHerringChecks = caseDef.rubricChecks.filter(
    (c) => c.checkType === 'red_herring' || redHerringSet.has(c.id)
  );

  let passedCount = 0;
  for (const check of binaryChecks) {
    if (resultMap.get(check.id) === true) {
      passedCount += 1;
    }
  }

  // For red-herring items, `passed: true` in submission means the trap was triggered (false positive).
  let falsePositiveCount = 0;
  for (const rh of redHerringChecks) {
    if (resultMap.get(rh.id) === true) {
      falsePositiveCount += 1;
    }
  }

  const totalChecks = binaryChecks.length;
  const rawRate = totalChecks > 0 ? passedCount / totalChecks : 0;
  const passRate = Math.round(rawRate * 10000) / 10000;
  const netGainVsBaseline = Math.round((rawRate - caseDef.baselinePassRate) * 10000) / 10000;

  const canonical = JSON.stringify({
    caseId: caseDef.id,
    caseVersion: caseDef.version,
    binary: binaryChecks.map((c) => [c.id, resultMap.get(c.id) === true]),
    redHerrings: redHerringChecks.map((c) => [c.id, resultMap.get(c.id) === true]),
    passedCount,
    totalChecks,
    falsePositiveCount,
    netGainVsBaseline,
  });
  const resultHash = crypto.createHash('sha256').update(canonical, 'utf-8').digest('hex');

  return {
    passedCount,
    totalChecks,
    falsePositiveCount,
    passRate,
    netGainVsBaseline,
    resultHash,
  };
}

function sortLeaderboard(records: ArenaRunRecord[]): ArenaRunRecord[] {
  return [...records].sort((a, b) => {
    if (b.netGainVsBaseline !== a.netGainVsBaseline) {
      return b.netGainVsBaseline - a.netGainVsBaseline;
    }
    if (a.falsePositiveCount !== b.falsePositiveCount) {
      return a.falsePositiveCount - b.falsePositiveCount;
    }
    if (b.passedCount !== a.passedCount) {
      return b.passedCount - a.passedCount;
    }
    return b.recordedAt.localeCompare(a.recordedAt);
  });
}

export function listArenaLeaderboard(
  resultsPath = ARENA_RESULTS_PATH,
  caseIdFilter?: string
): ArenaRunRecord[] {
  if (!fs.existsSync(resultsPath)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(resultsPath, 'utf-8').replace(/^\uFEFF/, ''));
    const list = Array.isArray(raw) ? (raw as ArenaRunRecord[]) : [];
    const filtered = caseIdFilter ? list.filter((r) => r.caseId === caseIdFilter) : list;
    return sortLeaderboard(filtered);
  } catch {
    return [];
  }
}

export async function appendArenaRecord(
  record: ArenaRunRecord,
  resultsPath = ARENA_RESULTS_PATH
): Promise<{ leaderboard: ArenaRunRecord[]; rank: number }> {
  const absPath = path.resolve(resultsPath);
  await fsp.mkdir(path.dirname(absPath), { recursive: true });
  let existing: ArenaRunRecord[] = [];
  if (fs.existsSync(absPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(absPath, 'utf-8').replace(/^\uFEFF/, ''));
      if (Array.isArray(parsed)) existing = parsed as ArenaRunRecord[];
    } catch {
      existing = [];
    }
  }
  const next = sortLeaderboard([...existing, record]);
  const tmpPath = `${absPath}.${process.pid}.${Date.now()}.tmp`;
  await fsp.writeFile(tmpPath, `${JSON.stringify(next, null, 2)}\n`, 'utf-8');
  await fsp.rename(tmpPath, absPath);
  const rank = next.findIndex((r) => r.runId === record.runId) + 1;
  return { leaderboard: next, rank };
}
