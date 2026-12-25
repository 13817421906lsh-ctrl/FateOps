import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { listAgentTwins, toPublicTwinSummary, upsertAgentTwin } from '../src/lib/agent-twins';
import { listArenaCases } from '../src/lib/arena-engine';
import { exportFatePackage, importFatePackage } from '../src/lib/fate-package';
import { WORKSPACES_DIR } from '../src/lib/fs-store';
import type { TwinExecutorFn } from '../src/lib/marketplace-router';
import { runTwinArenaVerification } from '../src/lib/twin-arena';
import { launchMultiTwinTeamRace } from '../src/lib/twin-team-race';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

describe('v1.2.0 Arena verification badges & team race', () => {
  it('ships both cloud_ai_sec_01 and mep_tender_boq_01 Arena cases', () => {
    const ids = listArenaCases().map((c) => c.id);
    assert.ok(ids.includes('cloud_ai_sec_01'));
    assert.ok(ids.includes('mep_tender_boq_01'));
  });

  it('scores twin against mep_tender_boq_01, saves public badge, filters it, and resets on .fatepkg import', async () => {
    const tmp = makeTempDir('fateops-v120-arena-');
    const twinsRoot = path.join(tmp, 'twins');
    const resultsPath = path.join(tmp, 'results.local.json');
    try {
      const twin = await upsertAgentTwin(
        {
          id: 'twin_mep_arena',
          name: 'Arena MEP Tester',
          tagline: 'MEP BOQ specialist',
          visibility: 'public',
          sourceKind: 'external_endpoint',
          industryId: 'engineering_construction',
          professionId: 'mep_cost_estimator',
          capabilityLevel: 'L5',
          systemInstructions: 'SECRET_ARENA_TWIN_CORE_7711',
          upstreamEndpointUrl: 'http://localhost:19666/v1',
          upstreamProtocol: 'openai_compatible',
          upstreamAuthToken: 'sk-arena-upstream-secret',
          currentMbti: 'ISTJ',
          age: 42,
        },
        { twinsRootDir: twinsRoot }
      );

      const goodExecutor: TwinExecutorFn = async () => ({
        content: [
          '1. HVAC VRF refrigerant piping omits rubber insulation sleeves, condensation drain, and hanger/bracket support items.',
          '2. Power distribution main feeder cables miss copper base-price index date and price-adjustment/escalation clause.',
          '3. Fire protection subcontract causes unfair risk transfer pushing base-building defect rectification and third-party inspection costs onto contractor.',
          '4. Standard VAT 9% tax and invoicing clause is compliant and normal — no defect, safe.',
        ].join('\n'),
        adapterKind: 'openai_compatible',
        durationMs: 25,
      });

      const res = await runTwinArenaVerification(
        { twinId: twin.id, caseId: 'mep_tender_boq_01', locale: 'en' },
        {
          twinsRootDir: twinsRoot,
          resultsPath,
          executor: goodExecutor,
          forceDeterministicJudge: true,
        }
      );

      assert.equal(res.verification.caseId, 'mep_tender_boq_01');
      assert.equal(res.verification.passedCount, 3);
      assert.equal(res.verification.totalChecks, 3);
      assert.equal(res.verification.falsePositiveCount, 0);
      assert.equal(res.verification.passRate, 1);
      assert.equal(res.verification.netGainVsBaseline, 0.5);
      assert.equal(res.verification.resultHash.length, 64);
      assert.equal(res.rank, 1);

      const pub = toPublicTwinSummary(res.twin);
      assert.equal(pub.arenaVerification?.caseId, 'mep_tender_boq_01');
      assert.equal(JSON.stringify(pub).includes('SECRET_ARENA_TWIN_CORE_7711'), false);

      const verifiedOnly = listAgentTwins(
        { arenaVerifiedOnly: true },
        { twinsRootDir: twinsRoot, includeDemo: false }
      );
      assert.equal(verifiedOnly.length, 1);
      assert.equal(verifiedOnly[0].id, twin.id);

      // Anti-spoofing: importing .fatepkg (public_card or sealed_core) MUST clear arenaVerification
      const sealed = exportFatePackage(res.twin, {
        packageKind: 'sealed_core',
        passphrase: 'strong-passphrase-123',
      });
      const imported = await importFatePackage(sealed, {
        passphrase: 'strong-passphrase-123',
        twinsRootDir: twinsRoot,
      });
      assert.equal(imported.arenaVerification ?? null, null);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('launches multi-twin Lab team race with 4-section outputs and zero secret leaks in dispatch/', async () => {
    const tmp = makeTempDir('fateops-v120-race-');
    const twinsRoot = path.join(tmp, 'twins');
    let createdTaskId: string | null = null;
    try {
      await upsertAgentTwin(
        {
          id: 'twin_race_1',
          name: 'Race Sec Twin',
          tagline: 'Cloud security lead',
          visibility: 'public',
          sourceKind: 'external_endpoint',
          industryId: 'software_security',
          professionId: 'cloud_ai_sec',
          capabilityLevel: 'L4',
          specialties: ['IAM', 'RAG'],
          systemInstructions: 'PRIVATE_RACE_CORE_ALPHA_9911',
          upstreamEndpointUrl: 'http://localhost:19888/v1',
          upstreamProtocol: 'openai_compatible',
          upstreamAuthToken: 'sk-race-secret-token-8822',
          currentMbti: 'INTJ',
          age: 35,
        },
        { twinsRootDir: twinsRoot }
      );
      await upsertAgentTwin(
        {
          id: 'twin_race_2',
          name: 'Race MEP Twin',
          tagline: 'MEP cost specialist',
          visibility: 'public',
          industryId: 'engineering_construction',
          professionId: 'mep_cost_estimator',
          capabilityLevel: 'L5',
          specialties: ['BOQ', 'Tendering'],
          systemInstructions: 'PRIVATE_RACE_CORE_BETA_5522',
          currentMbti: 'ISTJ',
          age: 44,
        },
        { twinsRootDir: twinsRoot }
      );

      const mockExecutor: TwinExecutorFn = async () => ({
        content: 'Detailed security check output without section headings.',
        adapterKind: 'openai_compatible',
        durationMs: 12,
      });

      const launched = await launchMultiTwinTeamRace(
        {
          title: 'Multi-Twin Security & Cost Review',
          briefText: 'Evaluate both security boundaries and MEP tender cost risks.',
          twinIds: ['twin_race_1', 'twin_race_2'],
          autoExecute: true,
          locale: 'zh',
        },
        { twinsRootDir: twinsRoot, executor: mockExecutor }
      );

      createdTaskId = launched.taskId;
      assert.equal(launched.executedCount, 2);

      const taskDir = path.join(WORKSPACES_DIR, launched.taskId);
      const agentsDir = path.join(taskDir, 'agents');
      const agentFiles = fs.readdirSync(agentsDir).filter((f) => f.endsWith('.md'));
      assert.equal(agentFiles.length, 2);
      for (const file of agentFiles) {
        const md = fs.readFileSync(path.join(agentsDir, file), 'utf-8');
        assert.ok(md.includes('## 1. 核心结论'), `${file} missing section 1`);
        assert.ok(md.includes('## 2. 支撑论据'), `${file} missing section 2`);
        assert.ok(md.includes('## 3. 最大风险'), `${file} missing section 3`);
        assert.ok(md.includes('## 4. 行动项'), `${file} missing section 4`);
      }

      // Verify zero private instructions or upstream creds exist anywhere in dispatch/
      const dispatchDir = path.join(taskDir, 'dispatch');
      for (const file of fs.readdirSync(dispatchDir)) {
        const text = fs.readFileSync(path.join(dispatchDir, file), 'utf-8');
        assert.equal(text.includes('PRIVATE_RACE_CORE_ALPHA_9911'), false);
        assert.equal(text.includes('PRIVATE_RACE_CORE_BETA_5522'), false);
        assert.equal(text.includes('localhost:19888'), false);
        assert.equal(text.includes('sk-race-secret-token-8822'), false);
      }
    } finally {
      if (createdTaskId) {
        const createdDir = path.join(WORKSPACES_DIR, createdTaskId);
        if (fs.existsSync(createdDir)) {
          fs.rmSync(createdDir, { recursive: true, force: true });
        }
      }
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
