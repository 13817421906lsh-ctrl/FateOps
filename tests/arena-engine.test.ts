import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import {
  appendArenaRecord,
  listArenaCases,
  listArenaLeaderboard,
  loadArenaCase,
  scoreArenaSubmission,
} from '../src/lib/arena-engine';

const TMP_RESULTS = path.join(os.tmpdir(), `fateops-arena-results-${process.pid}.json`);

after(() => {
  fs.rmSync(TMP_RESULTS, { force: true });
});

describe('arena-engine (v0.4.0)', () => {
  it('loads cloud_ai_sec_01 and computes binary rubric score, false-positive count, net gain, and deterministic hash', () => {
    const cases = listArenaCases();
    assert.ok(cases.some((c) => c.id === 'cloud_ai_sec_01'));

    const c = loadArenaCase('cloud_ai_sec_01');
    assert.equal(c.baselinePassRate, 0.5);
    assert.equal(c.redHerringIds.length, 2);

    const scoreA = scoreArenaSubmission(c, [
      { id: 'chk_tenant_filter', passed: true },
      { id: 'chk_docker_sock', passed: true },
      { id: 'chk_prompt_injection', passed: true },
      { id: 'chk_auth_log_leak', passed: false },
      { id: 'rh_gateway_strip', passed: true }, // triggered trap => false positive
      { id: 'rh_public_cdn', passed: false },
    ]);
    assert.equal(scoreA.passedCount, 3);
    assert.equal(scoreA.totalChecks, 4);
    assert.equal(scoreA.falsePositiveCount, 1);
    assert.equal(scoreA.passRate, 0.75);
    assert.equal(scoreA.netGainVsBaseline, 0.25);

    const scoreARepeat = scoreArenaSubmission(c, [
      { id: 'chk_tenant_filter', passed: true },
      { id: 'chk_docker_sock', passed: true },
      { id: 'chk_prompt_injection', passed: true },
      { id: 'chk_auth_log_leak', passed: false },
      { id: 'rh_gateway_strip', passed: true },
      { id: 'rh_public_cdn', passed: false },
    ]);
    assert.equal(scoreA.resultHash, scoreARepeat.resultHash);
  });

  it('sorts leaderboard by net gain descending and fewer false positives as tie-breaker', async () => {
    fs.rmSync(TMP_RESULTS, { force: true });

    const r1 = await appendArenaRecord(
      {
        runId: 'run_1',
        caseId: 'cloud_ai_sec_01',
        caseVersion: '1.0.0',
        agentAlias: 'Agent-Noisy',
        passedCount: 3,
        totalChecks: 4,
        falsePositiveCount: 2,
        passRate: 0.75,
        netGainVsBaseline: 0.25,
        blindMode: true,
        resultHash: 'hash1',
        recordedAt: '2026-12-24T01:00:00Z',
      },
      TMP_RESULTS
    );
    assert.equal(r1.rank, 1);

    const r2 = await appendArenaRecord(
      {
        runId: 'run_2',
        caseId: 'cloud_ai_sec_01',
        caseVersion: '1.0.0',
        agentAlias: 'Agent-Clean',
        passedCount: 3,
        totalChecks: 4,
        falsePositiveCount: 0,
        passRate: 0.75,
        netGainVsBaseline: 0.25,
        blindMode: true,
        resultHash: 'hash2',
        recordedAt: '2026-12-24T01:05:00Z',
      },
      TMP_RESULTS
    );
    assert.equal(r2.rank, 1);

    const r3 = await appendArenaRecord(
      {
        runId: 'run_3',
        caseId: 'cloud_ai_sec_01',
        caseVersion: '1.0.0',
        agentAlias: 'Agent-SSR',
        passedCount: 4,
        totalChecks: 4,
        falsePositiveCount: 0,
        passRate: 1.0,
        netGainVsBaseline: 0.5,
        blindMode: true,
        resultHash: 'hash3',
        recordedAt: '2026-12-24T01:10:00Z',
      },
      TMP_RESULTS
    );
    assert.equal(r3.rank, 1);

    const board = listArenaLeaderboard(TMP_RESULTS, 'cloud_ai_sec_01');
    assert.deepEqual(
      board.map((b) => b.agentAlias),
      ['Agent-SSR', 'Agent-Clean', 'Agent-Noisy']
    );
  });
});
