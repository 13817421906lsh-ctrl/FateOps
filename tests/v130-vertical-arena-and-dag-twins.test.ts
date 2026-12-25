import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { upsertAgentTwin } from '../src/lib/agent-twins';
import { listArenaCases } from '../src/lib/arena-engine';
import { tickOrchestration } from '../src/lib/dag-scheduler';
import {
  createTaskWorkspace,
  readOrchestrationPlan,
  readSubtaskTextFile,
  saveOrchestrationPlan,
  WORKSPACES_DIR,
} from '../src/lib/fs-store';
import type { TwinExecutorFn } from '../src/lib/marketplace-router';
import { runTwinArenaVerification } from '../src/lib/twin-arena';
import { launchMultiTwinTeamRace } from '../src/lib/twin-team-race';
import type { OrchestrationPlan } from '../src/lib/types';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

describe('v1.3.0 vertical Arena suite & twin-bound Orca DAG', () => {
  it('ships all 5 vertical industry Arena benchmark cases with binary checks and red herrings', () => {
    const cases = listArenaCases();
    const ids = cases.map((c) => c.id);
    for (const expected of [
      'cloud_ai_sec_01',
      'mep_tender_boq_01',
      'legal_saas_msa_01',
      'global_gtm_plg_01',
      'hardtech_equity_dd_01',
    ]) {
      assert.ok(ids.includes(expected), `Missing Arena case: ${expected}`);
    }
    for (const c of cases) {
      assert.ok(c.rubricChecks.some((r) => r.checkType === 'binary'), `${c.id} missing binary check`);
      assert.ok(c.redHerringIds.length >= 1, `${c.id} missing red herring`);
    }
  });

  it('records twinId in Arena leaderboard for legal, GTM, and equity benchmarks', async () => {
    const tmp = makeTempDir('fateops-v130-arena-');
    const twinsRoot = path.join(tmp, 'twins');
    const resultsPath = path.join(tmp, 'results.local.json');
    try {
      const legalTwin = await upsertAgentTwin(
        {
          id: 'twin_legal_v130',
          name: 'Counsel V130',
          tagline: 'Cross-border SaaS legal counsel',
          visibility: 'public',
          industryId: 'legal_finance',
          professionId: 'contract_counsel',
          capabilityLevel: 'L5',
          specialties: ['SaaS MSA', 'DPA', '法务'],
          systemInstructions: 'Review indemnity, renewal, and DPA clauses.',
          currentMbti: 'INTJ',
          age: 40,
        },
        { twinsRootDir: twinsRoot }
      );

      const res = await runTwinArenaVerification(
        { twinId: legalTwin.id, caseId: 'legal_saas_msa_01', locale: 'en' },
        { twinsRootDir: twinsRoot, resultsPath, forceDeterministicJudge: true }
      );

      assert.equal(res.verification.caseId, 'legal_saas_msa_01');
      assert.equal(res.verification.passRate, 1);
      assert.equal(res.verification.falsePositiveCount, 0);

      const rawBoard = JSON.parse(fs.readFileSync(resultsPath, 'utf-8')) as Array<{ twinId?: string }>;
      assert.equal(rawBoard[0].twinId, 'twin_legal_v130');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('routes Orca DAG node execution through bound twin without leaking protected core in plan.json', async () => {
    const tmp = makeTempDir('fateops-v130-dag-');
    const twinsRoot = path.join(tmp, 'twins');
    const workspacesRoot = path.join(tmp, 'workspaces');
    const taskId = 'task_v130_dag';
    try {
      await upsertAgentTwin(
        {
          id: 'twin_dag_sec',
          name: 'DAG Security Twin',
          tagline: 'Trust-boundary auditor',
          visibility: 'public',
          sourceKind: 'external_endpoint',
          industryId: 'software_security',
          professionId: 'cloud_ai_sec',
          capabilityLevel: 'L4',
          systemInstructions: 'DAG_SECRET_CORE_ALPHA_3311',
          upstreamEndpointUrl: 'http://localhost:19333/v1',
          upstreamProtocol: 'openai_compatible',
          upstreamAuthToken: 'sk-dag-secret-token-7788',
          currentMbti: 'INTJ',
        },
        { twinsRootDir: twinsRoot }
      );

      const taskDir = path.join(workspacesRoot, taskId);
      fs.mkdirSync(taskDir, { recursive: true });
      fs.writeFileSync(path.join(taskDir, 'brief.md'), '# Task Brief: DAG Twin Test\n\nAudit architecture.', 'utf-8');

      const plan: OrchestrationPlan = {
        taskId,
        schemaVersion: '0.3',
        maxConcurrency: 2,
        generatedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        subtasks: [
          {
            id: 'st_1',
            title: 'Threat Boundary Review',
            objective: 'Audit IAM and container boundaries.',
            dependsOn: [],
            rubric: [{ id: 'R1', criterion: 'Identify boundary risks', weight: 'hard' }],
            suggestedMbti: 'INTJ',
            twinId: 'twin_dag_sec',
            twinName: 'DAG Security Twin',
            status: 'queued',
            attempt: 1,
            revisionCount: 0,
            maxRevisions: 2,
          },
        ],
        finalOutputReady: false,
      };
      await saveOrchestrationPlan(taskId, plan, workspacesRoot);

      const mockTwinExecutor: TwinExecutorFn = async () => ({
        content: 'Twin executed threat review cleanly.',
        adapterKind: 'openai_compatible',
        durationMs: 15,
      });

      const tickRes = await tickOrchestration(taskId, {
        workspacesRoot,
        twinsRootDir: twinsRoot,
        twinExecutor: mockTwinExecutor,
      });

      assert.deepEqual(tickRes.completedIds, ['st_1']);
      assert.equal(tickRes.plan.subtasks[0].status, 'review');
      const output = readSubtaskTextFile(taskId, 'st_1', 'output.md', workspacesRoot);
      assert.ok(output?.includes('Twin executed threat review cleanly.'));

      const rawPlan = fs.readFileSync(path.join(taskDir, 'plan.json'), 'utf-8');
      assert.equal(rawPlan.includes('DAG_SECRET_CORE_ALPHA_3311'), false);
      assert.equal(rawPlan.includes('localhost:19333'), false);
      assert.equal(rawPlan.includes('sk-dag-secret-token-7788'), false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('launches multi-twin Orca DAG pipeline from Talent Hub and completes root stage st_1 into review', async () => {
    const tmp = makeTempDir('fateops-v130-pipeline-');
    const twinsRoot = path.join(tmp, 'twins');
    let createdTaskId: string | null = null;
    try {
      await upsertAgentTwin(
        {
          id: 'twin_pipe_1',
          name: 'Pipe GTM Twin',
          tagline: 'Global GTM strategist',
          visibility: 'public',
          industryId: 'growth_marketing',
          professionId: 'global_gtm',
          capabilityLevel: 'L3',
          specialties: ['PLG', 'GTM'],
          systemInstructions: 'PIPE_CORE_ONE',
          currentMbti: 'ENTP',
        },
        { twinsRootDir: twinsRoot }
      );
      await upsertAgentTwin(
        {
          id: 'twin_pipe_2',
          name: 'Pipe Equity Twin',
          tagline: 'Hardtech equity analyst',
          visibility: 'public',
          industryId: 'research_strategy',
          professionId: 'equity_analyst',
          capabilityLevel: 'L4',
          specialties: ['Semiconductor', 'DD'],
          systemInstructions: 'PIPE_CORE_TWO',
          currentMbti: 'INTP',
        },
        { twinsRootDir: twinsRoot }
      );

      const res = await launchMultiTwinTeamRace(
        {
          title: 'Global Launch & Unit Economics Audit',
          briefText: 'Stage 1 GTM plan followed by Stage 2 financial due diligence.',
          twinIds: ['twin_pipe_1', 'twin_pipe_2'],
          mode: 'orchestrate',
          autoExecute: true,
          locale: 'zh',
        },
        { twinsRootDir: twinsRoot }
      );

      createdTaskId = res.taskId;
      assert.equal(res.mode, 'orchestrate');
      assert.equal(res.executedCount, 1);

      const plan = readOrchestrationPlan(res.taskId);
      assert.ok(plan);
      assert.equal(plan.subtasks.length, 2);
      assert.equal(plan.subtasks[0].twinId, 'twin_pipe_1');
      assert.equal(plan.subtasks[0].status, 'review');
      assert.equal(plan.subtasks[1].twinId, 'twin_pipe_2');
      assert.deepEqual(plan.subtasks[1].dependsOn, ['st_1']);
      assert.equal(plan.subtasks[1].status, 'queued');
    } finally {
      if (createdTaskId) {
        const dir = path.join(WORKSPACES_DIR, createdTaskId);
        if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
      }
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
