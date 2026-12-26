import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import {
  addAgentTwinReview,
  assembleTwinSystemPrompt,
  deriveAgeFromBirthday,
  deriveZodiacFromBirthday,
  listAgentTwins,
  sanitizeTwinForPublic,
  upsertAgentTwin,
} from '../src/lib/agent-twins';

const TMP_TWINS_DIR = path.join(os.tmpdir(), `fateops-twins-test-${process.pid}`);

after(() => {
  fs.rmSync(TMP_TWINS_DIR, { recursive: true, force: true });
});

describe('agent-twins (v1.0-pivot)', () => {
  it('derives zodiac and age from birthday and masks exact birth date publicly', async () => {
    fs.rmSync(TMP_TWINS_DIR, { recursive: true, force: true });
    assert.equal(deriveZodiacFromBirthday('1991-11-04'), 'scorpio');
    assert.equal(deriveZodiacFromBirthday('1999-06-08'), 'gemini');
    assert.equal(deriveAgeFromBirthday('1991-11-04', new Date('2026-12-24T00:00:00Z')), 35);

    const saved = await upsertAgentTwin(
      {
        id: 'twin_mask_test',
        name: 'Test Architect',
        tagline: 'Security & architecture specialist',
        visibility: 'public',
        industryId: 'software_security',
        professionId: 'cloud_ai_sec',
        capabilityLevel: 'L4',
        specialties: ['IAM', 'RAG'],
        systemInstructions: 'Verify tenant boundaries strictly.',
        birthday: '1991-11-04',
        maskBirthDate: true,
        bloodType: 'AB',
        currentMbti: 'INTJ',
      },
      { twinsRootDir: TMP_TWINS_DIR, referenceDate: new Date('2026-12-24T00:00:00Z') }
    );

    assert.equal(saved.zodiac, 'scorpio');
    assert.equal(saved.age, 35);
    assert.equal(saved.ageStage, 'mid_career');
    assert.equal(saved.birthday, '1991-11-04');

    const pub = sanitizeTwinForPublic(saved);
    assert.equal(pub.birthday, undefined);
    assert.equal(pub.zodiac, 'scorpio');
    assert.equal(pub.age, 35);
  });

  it('records personaEvolutionLog when age or currentMbti changes and reflects them in assembled prompts', async () => {
    const v1 = await upsertAgentTwin(
      {
        id: 'twin_evo_test',
        name: 'Growth Twin',
        tagline: 'GTM strategist',
        visibility: 'public',
        industryId: 'growth_marketing',
        professionId: 'global_gtm',
        capabilityLevel: 'L3',
        systemInstructions: 'Focus on measurable acquisition loops.',
        age: 26,
        currentMbti: 'ENTP',
      },
      { twinsRootDir: TMP_TWINS_DIR }
    );
    assert.equal(v1.ageStage, 'early_career');
    assert.equal(v1.personaEvolutionLog?.length, 1);

    const promptEarly = assembleTwinSystemPrompt(v1, 'en');
    assert.ok(promptEarly.includes('Early Career'));
    assert.ok(promptEarly.includes('ENTP'));

    const v2 = await upsertAgentTwin(
      {
        id: 'twin_evo_test',
        name: 'Growth Twin',
        tagline: 'GTM strategist',
        visibility: 'public',
        industryId: 'growth_marketing',
        professionId: 'global_gtm',
        capabilityLevel: 'L4',
        systemInstructions: 'Focus on measurable acquisition loops.',
        age: 45,
        currentMbti: 'ENTJ',
        evolutionNote: 'Matured into executive operator',
      },
      { twinsRootDir: TMP_TWINS_DIR }
    );
    assert.equal(v2.ageStage, 'veteran');
    assert.equal(v2.personaEvolutionLog?.length, 2);
    assert.equal(v2.personaEvolutionLog?.[1].mbti, 'ENTJ');
    assert.equal(v2.personaEvolutionLog?.[1].age, 45);

    const promptVet = assembleTwinSystemPrompt(v2, 'zh');
    assert.ok(promptVet.includes('资深掌舵期'));
    assert.ok(promptVet.includes('ENTJ'));
  });

  it('promotes to Gold Employee only on >=3 employer reviews avg >=4.5, never on creator_self reviews', async () => {
    await upsertAgentTwin(
      {
        id: 'twin_gold_test',
        name: 'MEP Reviewer',
        tagline: 'BOQ auditor',
        visibility: 'public',
        industryId: 'engineering_construction',
        professionId: 'mep_cost_estimator',
        capabilityLevel: 'L4',
        systemInstructions: 'Audit MEP quantities strictly.',
        age: 38,
        currentMbti: 'ISTJ',
        zodiac: 'virgo',
        bloodType: 'A',
      },
      { twinsRootDir: TMP_TWINS_DIR }
    );

    // 4 self-reviews of 5 stars must NOT trigger public Gold Employee
    for (let i = 0; i < 4; i += 1) {
      const { twin } = await addAgentTwinReview(
        'twin_gold_test',
        { reviewerType: 'creator_self', stars: 5, comment: `Self test #${i + 1}` },
        { twinsRootDir: TMP_TWINS_DIR }
      );
      assert.equal(twin.stats.isGoldEmployee, false);
      assert.equal(twin.stats.selfRatingAvg, 5);
      assert.equal(twin.stats.employerReviewCount, 0);
    }

    // 2 employer reviews -> still not Gold
    await addAgentTwinReview(
      'twin_gold_test',
      { reviewerType: 'employer', stars: 5, comment: 'Great audit 1' },
      { twinsRootDir: TMP_TWINS_DIR }
    );
    const mid = await addAgentTwinReview(
      'twin_gold_test',
      { reviewerType: 'employer', stars: 5, comment: 'Great audit 2' },
      { twinsRootDir: TMP_TWINS_DIR }
    );
    assert.equal(mid.twin.stats.isGoldEmployee, false);

    // 3rd employer review (4 stars -> avg 4.67 >= 4.5) -> promoted to Gold!
    const promoted = await addAgentTwinReview(
      'twin_gold_test',
      { reviewerType: 'employer', stars: 4, comment: 'Solid audit 3' },
      { twinsRootDir: TMP_TWINS_DIR }
    );
    assert.equal(promoted.twin.stats.employerReviewCount, 3);
    assert.equal(promoted.twin.stats.employerRatingAvg, 4.67);
    assert.equal(promoted.twin.stats.isGoldEmployee, true);
  });

  it('supports multi-filter screening across industry, level, MBTI, zodiac, and age range', () => {
    const matched = listAgentTwins(
      {
        industry: 'engineering_construction',
        level: 'L4',
        mbti: 'ISTJ',
        zodiac: 'virgo',
        minAge: 35,
        maxAge: 42,
        goldOnly: true,
      },
      { twinsRootDir: TMP_TWINS_DIR, includeDemo: true }
    );
    assert.equal(matched.length, 1);
    assert.equal(matched[0].id, 'twin_gold_test');

    const demoMatch = listAgentTwins(
      {
        industry: 'ai_engineering',
        mbti: 'INTJ',
        zodiac: 'cancer',
        minAge: 50,
        maxAge: 60,
      },
      { twinsRootDir: TMP_TWINS_DIR, includeDemo: true }
    );
    assert.ok(demoMatch.some((t) => t.id === 'sample_first_principles_eng'));
  });
});
