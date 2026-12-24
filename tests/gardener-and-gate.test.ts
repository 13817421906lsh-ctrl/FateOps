import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { after, describe, it } from 'node:test';
import { runGardenerRetro } from '../src/lib/gardener-retro';
import { runMechanicalGate, tokenizeGateCommand } from '../src/lib/gate-runner';

const TMP_WORKSPACES = path.join(os.tmpdir(), `fateops-retro-test-${process.pid}`);

after(() => {
  fs.rmSync(TMP_WORKSPACES, { recursive: true, force: true });
});

describe('v0.4.5 Gardener Mode & Harness Gate', () => {
  it('verifies AGENTS.md exists and is strictly <= 30 lines', () => {
    const agentsPath = path.resolve(process.cwd(), 'AGENTS.md');
    assert.equal(fs.existsSync(agentsPath), true, 'AGENTS.md must exist at repo root');
    const content = fs.readFileSync(agentsPath, 'utf-8').trimEnd();
    const lineCount = content.split(/\r?\n/).length;
    assert.ok(lineCount > 0 && lineCount <= 30, `AGENTS.md has ${lineCount} lines (must be <= 30)`);
  });

  it('flags stray Microsoft/ and *.pro.json in scripts/gate-check.mjs hygiene helper and passes clean status', async () => {
    const scriptUrl = pathToFileURL(path.resolve(process.cwd(), 'scripts', 'gate-check.mjs')).href;
    const dynamicImport = new Function('u', 'return import(u)') as (u: string) => Promise<unknown>;
    const mod = (await dynamicImport(scriptUrl)) as {
      checkGitStatusHygiene: (out: string) => {
        ok: boolean;
        violations: Array<{ path: string; reason: string; fixCommand: string }>;
      };
    };

    const clean = mod.checkGitStatusHygiene(' M README.md\n?? AGENTS.md\n?? roster/bundles/.gitkeep\n');
    assert.equal(clean.ok, true);
    assert.equal(clean.violations.length, 0);

    const dirty = mod.checkGitStatusHygiene(
      '?? Microsoft/\n M config/traits_db.pro.json\n?? arena/results.local.json\n'
    );
    assert.equal(dirty.ok, false);
    assert.equal(dirty.violations.length, 3);
    assert.ok(dirty.violations.some((v) => v.path === 'Microsoft/' && v.fixCommand.includes('Remove-Item')));
    assert.ok(dirty.violations.some((v) => v.path === 'config/traits_db.pro.json'));
    assert.ok(dirty.violations.some((v) => v.path === 'arena/results.local.json'));
  });

  it('executes harmless pass/fail commands via gate-runner and rejects shell chaining', async () => {
    assert.throws(() => tokenizeGateCommand('npm test && rm -rf /'), /不允许/);

    const passRes = await runMechanicalGate('node -e "process.exit(0)"');
    assert.equal(passRes.passed, true);
    assert.equal(passRes.exitCode, 0);

    const failRes = await runMechanicalGate('node -e "console.error(\'gate_err_marker\'); process.exit(1)"');
    assert.equal(failRes.passed, false);
    assert.equal(failRes.exitCode, 1);
    assert.ok(failRes.outputSnippet.includes('gate_err_marker'));
  });

  it('aggregates recurring pitfalls and feedback deterministically via gardener-retro', () => {
    fs.rmSync(TMP_WORKSPACES, { recursive: true, force: true });
    const h1 = path.join(TMP_WORKSPACES, 'task_001', 'handoffs');
    const h2 = path.join(TMP_WORKSPACES, 'task_002', 'handoffs');
    const s1 = path.join(TMP_WORKSPACES, 'task_002', 'subtasks', 'sub_1');
    fs.mkdirSync(h1, { recursive: true });
    fs.mkdirSync(h2, { recursive: true });
    fs.mkdirSync(s1, { recursive: true });

    fs.writeFileSync(
      path.join(h1, 'fired_01.md'),
      '# Firing Handoff\n- Always run npm test before judging.\n## Preserved Claims\n- JWT tenant scoping verified.\n',
      'utf-8'
    );
    fs.writeFileSync(
      path.join(h2, 'fired_02.md'),
      '# Firing Handoff\n- Always run npm test before judging!\n- Do not expose raw API keys in logs.\n',
      'utf-8'
    );
    fs.writeFileSync(
      path.join(s1, 'feedback.json'),
      JSON.stringify([
        { id: 'fb1', comment: 'Always run npm test before judging.', createdAt: '2026-12-24T00:00:00Z' },
        { id: 'fb2', comment: 'Keep backward compatibility for legacy meta.json.', createdAt: '2026-12-24T00:01:00Z' },
      ]),
      'utf-8'
    );

    const report = runGardenerRetro({ workspacesDir: TMP_WORKSPACES, maxRules: 5 });
    assert.equal(report.scannedTasks, 2);
    assert.equal(report.scannedHandoffs, 2);
    assert.equal(report.scannedFeedbackFiles, 1);
    assert.ok(report.candidates.length >= 3 && report.candidates.length <= 5);
    assert.equal(report.candidates[0].frequency, 3);
    assert.ok(report.candidates[0].rule.toLowerCase().includes('always run npm test before judging'));
  });
});
