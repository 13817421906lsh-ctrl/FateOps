import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  buildLocalFallbackMemory,
  loadRefereePhasePrompt,
  sanitizeMemoryText,
} from '../src/lib/referee-engine';
import type { RosterEmployee, TraitsDB } from '../src/lib/types';

const traits: TraitsDB = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'config', 'traits_db.json'), 'utf-8')
);

describe('Phase 3B memory sanitization gate', () => {
  it('masks emails, phone numbers, URLs, currency amounts, company names, and project codenames', () => {
    const raw =
      '在星云科技有限公司（项目代号：Project-Alpha）报价 ¥1,200,000 或 50万元，联系 zhangsan@example.com / 13812345678，详见 https://internal.example.com/doc。';
    const sanitized = sanitizeMemoryText(raw);

    assert.equal(sanitized.includes('星云科技有限公司'), false);
    assert.equal(sanitized.includes('Project-Alpha'), false);
    assert.equal(sanitized.includes('1,200,000'), false);
    assert.equal(sanitized.includes('50万元'), false);
    assert.equal(sanitized.includes('zhangsan@example.com'), false);
    assert.equal(sanitized.includes('13812345678'), false);
    assert.equal(sanitized.includes('https://internal.example.com/doc'), false);

    assert.ok(sanitized.includes('[某公司]'));
    assert.ok(sanitized.includes('[某项目]'));
    assert.ok(sanitized.includes('[已脱敏金额]'));
    assert.ok(sanitized.includes('[已脱敏邮箱]'));
    assert.ok(sanitized.includes('[已脱敏电话]'));
    assert.ok(sanitized.includes('[已脱敏链接]'));
  });

  it('sanitizes standoutInsight and markdown conclusion inside buildLocalFallbackMemory()', () => {
    const fromInsight = buildLocalFallbackMemory(
      '',
      '为北辰集团有限公司核查报价 $80000 风险，并抄送 boss@corp.cn'
    );
    assert.equal(fromInsight.includes('北辰集团有限公司'), false);
    assert.equal(fromInsight.includes('$80000'), false);
    assert.equal(fromInsight.includes('boss@corp.cn'), false);

    const fromOutput = buildLocalFallbackMemory(
      '## 1. 核心结论\n优先校验 200万元 违约上限及手机 13900001111。\n## 2. 支撑论据\n无'
    );
    assert.equal(fromOutput.includes('200万元'), false);
    assert.equal(fromOutput.includes('13900001111'), false);
    assert.ok(fromOutput.includes('[已脱敏金额]'));
  });

  it('includes mandatory sanitization gate rules inside prompts/referee_prompt.md Phase 3B', () => {
    const phase3B = loadRefereePhasePrompt('Phase 3B');
    assert.ok(phase3B.includes('强制脱敏闸门'));
    assert.ok(phase3B.includes('公司名'));
    assert.ok(phase3B.includes('项目代号'));
    assert.ok(phase3B.includes('金额'));
  });
});

describe('community-roster Employee Card v0.1 example', () => {
  it('conforms to Employee Card v0.1 schema and V0.2 traits_db.json with de-identified memories', () => {
    const cardPath = path.join(
      process.cwd(),
      'community-roster',
      'example_contract_auditor.json'
    );
    const card = JSON.parse(fs.readFileSync(cardPath, 'utf-8')) as RosterEmployee;

    assert.equal(card.cardVersion, '0.1');
    assert.equal(card.stars, 2);
    assert.equal(card.verifiedArena, null);
    assert.ok(traits.mbti[card.mbti]);

    for (const planet of ['sun', 'moon', 'rising', 'mercury', 'mars'] as const) {
      assert.ok(traits.astrology.signs[card.astrology[planet]]);
    }
    assert.ok(traits.bazi.stems[card.bazi.stem]);
    assert.ok(traits.bazi.branches[card.bazi.branch]);
    assert.ok(traits.bazi.tenGods[card.bazi.tenGod]);
    assert.ok(traits.bazi.strength[card.bazi.strength]);
    assert.ok(traits.bloodType[card.bloodType]);
    assert.ok(card.memories.length >= 1);

    for (const mem of card.memories) {
      assert.equal(sanitizeMemoryText(mem.lesson), mem.lesson);
      assert.equal(mem.lesson.includes('[已脱敏'), false);
      assert.equal(mem.lesson.includes('[某公司]'), false);
    }
  });
});
