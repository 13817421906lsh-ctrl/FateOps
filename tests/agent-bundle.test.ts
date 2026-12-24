import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import {
  assembleBundlePrompt,
  computeBlueprintChecksum,
  listBundles,
  purgeClientMemory,
  validateBundleManifest,
} from '../src/lib/agent-bundle';

const TMP_ROOT = path.join(os.tmpdir(), `fateops-bundle-test-${process.pid}`);

after(() => {
  fs.rmSync(TMP_ROOT, { recursive: true, force: true });
});

function createSampleBundle(root: string, id: string) {
  const bundleDir = path.join(root, id);
  const blueprintDir = path.join(bundleDir, 'blueprint');
  const refsDir = path.join(blueprintDir, 'references');
  const clientADir = path.join(bundleDir, 'workspaces', 'client_alpha');
  const clientBDir = path.join(bundleDir, 'workspaces', 'client_beta');

  fs.mkdirSync(refsDir, { recursive: true });
  fs.mkdirSync(clientADir, { recursive: true });
  fs.mkdirSync(clientBDir, { recursive: true });

  fs.writeFileSync(
    path.join(blueprintDir, 'SKILL.md'),
    '# Expert Auditor Blueprint\nRead-only instructions.\n',
    'utf-8'
  );
  fs.writeFileSync(path.join(refsDir, 'checklist.md'), '- Check IAM least privilege\n', 'utf-8');
  fs.writeFileSync(path.join(clientADir, 'company_memory.md'), 'Alpha secret context\n', 'utf-8');
  fs.writeFileSync(path.join(clientBDir, 'company_memory.md'), 'Beta private context\n', 'utf-8');

  const checksumSha256 = computeBlueprintChecksum(blueprintDir);
  fs.writeFileSync(
    path.join(bundleDir, 'bundle.json'),
    JSON.stringify(
      {
        schemaVersion: '1.0',
        id,
        version: '1.0.0',
        authorAlias: 'expert_01',
        license: 'MIT',
        cognitiveTags: ['INTJ', 'audit'],
        entrypointSkill: 'SKILL.md',
        checksumSha256,
      },
      null,
      2
    ),
    'utf-8'
  );

  return { bundleDir, blueprintDir, checksumSha256 };
}

describe('agent-bundle (v0.4.0)', () => {
  it('validates manifest, computes deterministic SHA-256 fingerprint, and isolates client memories', async () => {
    fs.rmSync(TMP_ROOT, { recursive: true, force: true });
    fs.mkdirSync(TMP_ROOT, { recursive: true });

    const { bundleDir, blueprintDir, checksumSha256 } = createSampleBundle(
      TMP_ROOT,
      'sec_auditor'
    );

    const validated = validateBundleManifest(bundleDir);
    assert.equal(validated.valid, true);
    assert.equal(validated.checksumValid, true);
    assert.equal(validated.computedChecksumSha256, checksumSha256);
    assert.equal(validated.referenceCount, 1);
    assert.deepEqual(validated.clientScopes, ['client_alpha', 'client_beta']);

    const list = listBundles(TMP_ROOT);
    assert.equal(list.length, 1);
    assert.equal(list[0].manifest.id, 'sec_auditor');

    // Client A prompt includes Alpha memory ONLY, never Beta memory
    const assembledA = assembleBundlePrompt('sec_auditor', 'client_alpha', {
      bundlesRootDir: TMP_ROOT,
    });
    assert.equal(assembledA.hasCompanyMemory, true);
    assert.ok(assembledA.systemPrompt.includes('Expert Auditor Blueprint'));
    assert.ok(assembledA.systemPrompt.includes('Alpha secret context'));
    assert.ok(!assembledA.systemPrompt.includes('Beta private context'));

    // Path traversal rejection on clientScopeId
    assert.throws(
      () => assembleBundlePrompt('sec_auditor', '../client_beta', { bundlesRootDir: TMP_ROOT }),
      /非法/
    );
    assert.throws(
      () =>
        assembleBundlePrompt('sec_auditor', 'client_alpha/../../blueprint', {
          bundlesRootDir: TMP_ROOT,
        }),
      /非法/
    );

    // Offboarding amnesia: purge client_alpha leaves blueprint/ and client_beta untouched
    const purgeRes = await purgeClientMemory('sec_auditor', 'client_alpha', TMP_ROOT);
    assert.equal(purgeRes.purged, true);
    assert.equal(fs.existsSync(path.join(bundleDir, 'workspaces', 'client_alpha')), false);
    assert.equal(fs.existsSync(path.join(bundleDir, 'workspaces', 'client_beta')), true);
    assert.equal(fs.existsSync(path.join(blueprintDir, 'SKILL.md')), true);
    assert.equal(computeBlueprintChecksum(blueprintDir), checksumSha256);
  });

  it('detects blueprint tampering via checksum mismatch', () => {
    const tamperRoot = path.join(TMP_ROOT, 'tamper');
    fs.mkdirSync(tamperRoot, { recursive: true });
    const { bundleDir, blueprintDir } = createSampleBundle(tamperRoot, 'tampered_bundle');
    fs.writeFileSync(
      path.join(blueprintDir, 'SKILL.md'),
      '# Modified silently\n',
      'utf-8'
    );

    const validated = validateBundleManifest(bundleDir);
    assert.equal(validated.checksumValid, false);
    assert.equal(validated.valid, false);
    assert.throws(
      () => assembleBundlePrompt('tampered_bundle', undefined, { bundlesRootDir: tamperRoot }),
      /checksumSha256/
    );
  });
});
