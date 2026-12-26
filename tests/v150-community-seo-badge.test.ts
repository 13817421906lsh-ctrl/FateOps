import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { listAgentTwins, toPublicTwinSummary } from '../src/lib/agent-twins';
import { escapeXml, renderTwinBadgeSvg } from '../src/lib/badge-svg';
import { loadCommunityTwins, validateCommunityTwinCard } from '../src/lib/community-twins';
import { DEMO_TWINS } from '../src/lib/demo-twins';
import { buildSitemapEntries } from '../src/lib/seo-sitemap';

describe('v2.0.0 community-twins, honest sample templates, SVG badges & SEO sitemap', () => {
  it('marks all 5 built-in sample archetypes as sample_template and strips protected core', () => {
    assert.equal(DEMO_TWINS.length, 5);
    for (const demo of DEMO_TWINS) {
      assert.equal(demo.twinOrigin, 'sample_template');
      const pub = toPublicTwinSummary(demo);
      assert.equal(pub.twinOrigin, 'sample_template');
      assert.equal('systemInstructions' in pub, false);
      assert.equal('upstreamAuthToken' in pub, false);
    }
  });

  it('loads valid community-twins public_card JSON as community_pr and enforces anti-spoofing', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fateops-comm-twins-'));
    try {
      const validCard = {
        formatVersion: 'fatepkg-1.1',
        packageKind: 'public_card',
        manifest: {
          formatVersion: 'fatepkg-manifest-1.0',
          twinId: 'comm_rust_perf_01',
          name: 'Rust Systems Perf Reviewer',
          tagline: 'Zero-copy async Tokio & memory layout reviewer',
          visibility: 'public',
          sourceKind: 'external_endpoint',
          industryId: 'ai_engineering',
          professionId: 'ai_systems_engineer',
          capabilityLevel: 'L4',
          specialties: ['Rust', 'Tokio', 'Lock-Free'],
          persona: {
            age: 36,
            ageStage: 'mid_career',
            currentMbti: 'INTJ',
            zodiac: 'virgo',
            bloodType: 'A',
          },
          exportedAt: '2026-12-25T00:00:00.000Z',
        },
        communityMeta: {
          authorHandle: '@rust-expert',
          integrationNotes: 'Lease via FateOps Gateway',
          license: 'CC-BY-4.0',
        },
      };

      fs.writeFileSync(
        path.join(tmpDir, 'comm_rust_perf_01.json'),
        JSON.stringify(validCard, null, 2),
        'utf-8'
      );
      fs.writeFileSync(
        path.join(tmpDir, '_template.public-card.json'),
        JSON.stringify(validCard, null, 2),
        'utf-8'
      );

      const loaded = loadCommunityTwins(tmpDir);
      assert.equal(loaded.length, 1);
      assert.equal(loaded[0].id, 'comm_rust_perf_01');
      assert.equal(loaded[0].twinOrigin, 'community_pr');
      assert.equal(loaded[0].isDemo, false);
      assert.equal(loaded[0].reviews.length, 0);
      assert.equal(loaded[0].communityMeta?.authorHandle, '@rust-expert');

      const all = listAgentTwins(
        { includePrivate: false },
        { twinsRootDir: path.join(tmpDir, 'empty-local'), communityTwinsDir: tmpDir }
      );
      assert.ok(all.some((t) => t.id === 'comm_rust_perf_01' && t.twinOrigin === 'community_pr'));
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('rejects community-twins PR cards containing protected fields, secrets, or unmasked birthdays', () => {
    const withInstructions = validateCommunityTwinCard({
      id: 'bad_twin_1',
      name: 'Leaky Twin',
      tagline: 'Should fail',
      industryId: 'ai_engineering',
      professionId: 'ai_systems_engineer',
      capabilityLevel: 'L4',
      systemInstructions: 'SECRET PROMPT',
    });
    assert.equal(withInstructions.valid, false);
    assert.ok(withInstructions.errors.some((e) => e.includes('systemInstructions')));

    const withUpstreamSecret = validateCommunityTwinCard({
      formatVersion: 'fatepkg-1.1',
      packageKind: 'public_card',
      manifest: {
        twinId: 'bad_twin_2',
        name: 'Upstream Leak',
        tagline: 'Has sk-live-secret1234567890 in tagline',
        industryId: 'ai_engineering',
        professionId: 'software_security',
        capabilityLevel: 'L3',
      },
      upstreamAuthToken: 'fo_lease_deadbeef12345678',
    });
    assert.equal(withUpstreamSecret.valid, false);
    assert.ok(withUpstreamSecret.errors.some((e) => e.includes('upstreamAuthToken')));
    assert.ok(withUpstreamSecret.errors.some((e) => e.includes('OpenAI-style API key')));

    const withSealedCore = validateCommunityTwinCard({
      formatVersion: 'fatepkg-1.1',
      packageKind: 'sealed_core',
      manifest: {
        twinId: 'bad_twin_3',
        name: 'Sealed Not Allowed',
        tagline: 'Sealed cores cannot be submitted to community-twins',
        industryId: 'ai_engineering',
        professionId: 'software_security',
        capabilityLevel: 'L4',
      },
      encryptedCore: { ciphertextBase64: 'abc' },
    });
    assert.equal(withSealedCore.valid, false);
    assert.ok(withSealedCore.errors.some((e) => e.includes('public_card')));
    assert.ok(withSealedCore.errors.some((e) => e.includes('encryptedCore')));
  });

  it('validates all committed non-template JSON files in repository community-twins/', () => {
    const repoCommDir = path.resolve(process.cwd(), 'community-twins');
    assert.equal(fs.existsSync(repoCommDir), true);
    const files = fs
      .readdirSync(repoCommDir, { withFileTypes: true })
      .filter((e) => e.isFile() && e.name.endsWith('.json') && !e.name.startsWith('_'));
    for (const file of files) {
      const raw = JSON.parse(
        fs.readFileSync(path.join(repoCommDir, file.name), 'utf-8').replace(/^\uFEFF/, '')
      ) as unknown;
      const res = validateCommunityTwinCard(raw, file.name);
      assert.equal(res.valid, true, `Invalid community twin ${file.name}: ${res.errors.join('; ')}`);
    }
  });

  it('renders valid SVG badges with strict XML/XSS escaping and no Arena scoring label', () => {
    assert.equal(
      escapeXml('<script>"onload=alert(\'x\')&'),
      '&lt;script&gt;&quot;onload=alert(&#39;x&#39;)&amp;'
    );

    const goldSvg = renderTwinBadgeSvg(toPublicTwinSummary(DEMO_TWINS[0]));
    assert.ok(goldSvg.startsWith('<svg '));
    assert.ok(goldSvg.includes('Gold ★'));
    assert.equal(goldSvg.includes('Arena'), false);

    const xssTwin = {
      ...toPublicTwinSummary(DEMO_TWINS[3]),
      name: '<script>alert("xss")</script>',
    };
    const safeSvg = renderTwinBadgeSvg(xssTwin);
    assert.equal(safeSvg.includes('<script>'), false);
    assert.ok(safeSvg.includes('&lt;script&gt;'));
    assert.ok(safeSvg.includes('Sample Template'));

    const notFoundSvg = renderTwinBadgeSvg(null, { twinId: '<img src=x>' });
    assert.equal(notFoundSvg.includes('<img'), false);
    assert.ok(notFoundSvg.includes('&lt;img'));
  });

  it('generates sitemap entries covering homepage and all 5 sample twins with zero /arena/ routes', () => {
    const base = 'https://fate-ops.vercel.app';
    const entries = buildSitemapEntries({ baseUrl: base });
    const urls = entries.map((e) => e.url);

    assert.ok(urls.includes(`${base}/`));
    assert.ok(urls.includes(`${base}/twins/sample_craft_product`));
    assert.ok(urls.includes(`${base}/twins/sample_first_principles_eng`));
    assert.ok(urls.includes(`${base}/twins/sample_inversion_sage`));
    assert.ok(urls.includes(`${base}/twins/sample_leverage_thinker`));
    assert.ok(urls.includes(`${base}/twins/sample_curious_physicist`));
    assert.equal(urls.some((u) => u.includes('/arena/')), false);
  });
});
