import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  assembleAgentSystemPrompt,
  computeEffectiveTemperature,
  matchSynergy,
  rerollSlotMetaphysics,
  rollBlindBoxEmployee,
} from '../src/lib/gacha-engine';
import type { TraitsDB } from '../src/lib/types';

const traits: TraitsDB = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'config', 'traits_db.json'), 'utf-8')
);

describe('gacha-engine (V0.2 Community Lite)', () => {
  it('ships a strictly valid Community Lite traits_db.json with zero dangling references', () => {
    assert.equal(traits.edition, 'community-lite');
    assert.equal(Object.keys(traits.mbti).length, 6);
    assert.equal(Object.keys(traits.astrology.signs).length, 4);
    assert.equal(Object.keys(traits.bazi.stems).length, 4);
    assert.equal(Object.keys(traits.bazi.branches).length, 4);
    assert.equal(Object.keys(traits.bazi.tenGods).length, 4);
    assert.equal(Object.keys(traits.bazi.strength).length, 2);
    assert.equal(Object.keys(traits.bloodType).length, 4);
    assert.equal(traits.conflictRules.length, 2);
    assert.equal(traits.synergies.length, 2);
    assert.equal(traits.taskPresets.length, 2);

    for (const syn of traits.synergies) {
      for (const m of syn.matchCondition.mbti) {
        assert.ok(traits.mbti[m], `dangling synergy MBTI: ${m}`);
      }
      for (const g of syn.matchCondition.baziTenGods) {
        assert.ok(traits.bazi.tenGods[g], `dangling synergy tenGod: ${g}`);
      }
      for (const z of syn.matchCondition.zodiac) {
        assert.ok(traits.astrology.signs[z], `dangling synergy zodiac: ${z}`);
      }
    }

    for (const preset of traits.taskPresets) {
      for (const m of preset.recommendedMbti) {
        assert.ok(traits.mbti[m], `dangling preset MBTI: ${m}`);
      }
    }
  });

  it('rolls a complete V0.2 employee respecting excludeMbtis and lockedMbti', () => {
    const exclude = new Set(['INTJ', 'ENTJ', 'ENTP']);
    const rolled = rollBlindBoxEmployee('slot_1', traits, exclude);

    assert.equal(rolled.slotId, 'slot_1');
    assert.ok(!exclude.has(rolled.mbti), `expected MBTI not in exclude set, got ${rolled.mbti}`);
    assert.ok(traits.mbti[rolled.mbti]);

    for (const planet of ['sun', 'moon', 'rising', 'mercury', 'mars'] as const) {
      assert.ok(traits.astrology.signs[rolled.astrology[planet]], `missing planet ${planet}`);
    }

    assert.ok(traits.bazi.stems[rolled.bazi.stem]);
    assert.ok(traits.bazi.branches[rolled.bazi.branch]);
    assert.ok(traits.bazi.tenGods[rolled.bazi.tenGod]);
    assert.ok(traits.bazi.strength[rolled.bazi.strength]);
    assert.ok(traits.bloodType[rolled.bloodType]);
    assert.ok(['R', 'SR', 'SSR'].includes(rolled.rarity));
    assert.ok(rolled.effectiveTemperature >= 0.1 && rolled.effectiveTemperature <= 1.0);
    assert.equal(rolled.dispatchFile, `dispatch/slot_1_${rolled.mbti}_prompt.md`);
    assert.equal(rolled.outputFile, `agents/slot_1_${rolled.mbti}.md`);

    const locked = rollBlindBoxEmployee('slot_2', traits, new Set(['ISFJ']), 'ISFJ', true);
    assert.equal(locked.mbti, 'ISFJ');
    assert.equal(locked.astrology.moon, locked.astrology.sun);
    assert.equal(locked.astrology.rising, locked.astrology.sun);
    assert.equal(locked.astrology.mercury, locked.astrology.sun);
    assert.equal(locked.astrology.mars, locked.astrology.sun);
  });

  it('clamps effective temperature strictly within [0.1, 1.0]', () => {
    const lowTemp = computeEffectiveTemperature(
      'ISTJ',
      { sun: 'virgo', moon: 'scorpio', rising: 'virgo', mercury: 'virgo', mars: 'scorpio' },
      { stem: 'ren_water', branch: 'zi', tenGod: 'qi_sha', strength: 'strong' },
      'A',
      traits
    );
    assert.ok(lowTemp >= 0.1 && lowTemp <= 1.0, `lowTemp out of range: ${lowTemp}`);

    const highTemp = computeEffectiveTemperature(
      'ENTP',
      { sun: 'aquarius', moon: 'gemini', rising: 'aquarius', mercury: 'aquarius', mars: 'gemini' },
      { stem: 'bing_fire', branch: 'yin', tenGod: 'zheng_guan', strength: 'strong' },
      'O',
      traits
    );
    assert.ok(highTemp >= 0.1 && highTemp <= 1.0, `highTemp out of range: ${highTemp}`);

    for (let i = 0; i < 50; i++) {
      const slot = rollBlindBoxEmployee(`slot_${i}`, traits, new Set());
      assert.ok(
        slot.effectiveTemperature >= 0.1 && slot.effectiveTemperature <= 1.0,
        `temperature ${slot.effectiveTemperature} out of [0.1, 1.0]`
      );
    }
  });

  it('evaluates matchSynergy on Community Lite synergies and SSR > SR > R priority', () => {
    // syn_01 SSR: ISTJ/INTJ + qi_sha/zheng_guan + virgo/scorpio
    const syn01 = matchSynergy(
      'INTJ',
      { sun: 'scorpio', moon: 'virgo', rising: 'virgo', mercury: 'scorpio', mars: 'aquarius' },
      { stem: 'geng_metal', branch: 'xu', tenGod: 'qi_sha', strength: 'strong' },
      traits
    );
    assert.equal(syn01.rarity, 'SSR');
    assert.equal(syn01.synergy?.id, 'syn_01');

    // syn_02 SSR: ENTP + shang_guan + aquarius/gemini
    const syn02 = matchSynergy(
      'ENTP',
      { sun: 'gemini', moon: 'aquarius', rising: 'gemini', mercury: 'aquarius', mars: 'gemini' },
      { stem: 'bing_fire', branch: 'yin', tenGod: 'shang_guan', strength: 'strong' },
      traits
    );
    assert.equal(syn02.rarity, 'SSR');
    assert.equal(syn02.synergy?.id, 'syn_02');

    // Fallback R: no matching synergy
    const rMatch = matchSynergy(
      'ISFJ',
      { sun: 'virgo', moon: 'virgo', rising: 'aquarius', mercury: 'virgo', mars: 'gemini' },
      { stem: 'jia_wood', branch: 'chen', tenGod: 'shi_shen', strength: 'weak' },
      traits
    );
    assert.equal(rMatch.rarity, 'R');
    assert.equal(rMatch.synergy, null);

    // Synthetic SR vs SSR priority check (without loading traits_db.pro.json)
    const syntheticDb: TraitsDB = {
      ...traits,
      synergies: [
        {
          id: 'syn_sr_test',
          title: 'Test SR',
          rarity: 'SR',
          matchCondition: { mbti: ['ISTJ'], baziTenGods: ['zheng_guan'], zodiac: ['virgo'] },
          bonusPrompt: 'SR bonus',
        },
        ...traits.synergies,
      ],
    };
    const priorityMatch = matchSynergy(
      'ISTJ',
      { sun: 'virgo', moon: 'virgo', rising: 'virgo', mercury: 'virgo', mars: 'scorpio' },
      { stem: 'geng_metal', branch: 'xu', tenGod: 'zheng_guan', strength: 'strong' },
      syntheticDb
    );
    assert.equal(priorityMatch.rarity, 'SSR');
    assert.equal(priorityMatch.synergy?.id, 'syn_01');
  });

  it('rerollSlotMetaphysics preserves slotId, MBTI, and file paths', () => {
    const base = rollBlindBoxEmployee('slot_3', traits, new Set(), 'ENTP');
    const rerolled = rerollSlotMetaphysics(base, traits);

    assert.equal(rerolled.slotId, 'slot_3');
    assert.equal(rerolled.mbti, 'ENTP');
    assert.equal(rerolled.dispatchFile, base.dispatchFile);
    assert.equal(rerolled.outputFile, base.outputFile);
    assert.notEqual(rerolled.employeeId, base.employeeId);
    assert.ok(traits.astrology.signs[rerolled.astrology.sun]);
    assert.ok(traits.bazi.stems[rerolled.bazi.stem]);
    assert.ok(traits.bloodType[rerolled.bloodType]);
  });

  it('compiles agent system prompts with zero leftover {{...}} placeholders', () => {
    // Bare slot (no synergy, no memories, no handoffs)
    const bareSlot = rollBlindBoxEmployee('slot_1', traits, new Set(), 'ISFJ');
    bareSlot.synergy = null;
    bareSlot.rarity = 'R';
    const barePrompt = assembleAgentSystemPrompt(bareSlot, traits, [], []);
    assert.equal(/\{\{[^}]+\}\}/.test(barePrompt), false, 'leftover placeholder in barePrompt');
    assert.ok(barePrompt.includes('西洋占星五行星命盘'));
    assert.ok(barePrompt.includes('传统八字四维命局'));
    assert.ok(barePrompt.includes('防人格分裂冲突仲裁铁律'));

    // Full slot (SSR syn_01 + memories + handoffs)
    const fullSlot = rollBlindBoxEmployee('slot_2', traits, new Set(), 'INTJ');
    const ssr = matchSynergy(
      'INTJ',
      { sun: 'scorpio', moon: 'virgo', rising: 'virgo', mercury: 'scorpio', mars: 'aquarius' },
      { stem: 'geng_metal', branch: 'xu', tenGod: 'qi_sha', strength: 'strong' },
      traits
    );
    fullSlot.rarity = ssr.rarity;
    fullSlot.synergy = ssr.synergy;

    const fullPrompt = assembleAgentSystemPrompt(
      fullSlot,
      traits,
      [{ taskTitle: '过往硬仗', lesson: '先校验硬约束再推演策略。', earnedAt: '2026-12-23T00:00:00Z' }],
      [{ filename: 'fired_01_ENTP.md', content: '1. 前任方向越界。\n2. 违反 0 元预算。\n3. 务必遵守预算上限。' }]
    );

    assert.equal(/\{\{[^}]+\}\}/.test(fullPrompt), false, 'leftover placeholder in fullPrompt');
    assert.ok(fullPrompt.includes('隐藏羁绊解锁'));
    assert.ok(fullPrompt.includes('铁血手术刀 · 零容忍审计'));
    assert.ok(fullPrompt.includes('先校验硬约束再推演策略。'));
    assert.ok(fullPrompt.includes('fired_01_ENTP.md'));
  });
});
