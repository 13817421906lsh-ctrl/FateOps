import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { saveTaskMeta, syncTaskFromDisk, WORKSPACES_DIR } from '../src/lib/fs-store';
import { rollBlindBoxEmployee } from '../src/lib/gacha-engine';
import { extractJson } from '../src/lib/llm-client';
import { parseStructuredSections } from '../src/lib/markdown-sections';
import { maskApiKey } from '../src/lib/providers-store';
import {
  derivePreservedClaims,
  formatHandoffWithPreservedClaims,
  resolveRecommendedAction,
} from '../src/lib/referee-engine';
import type { TaskMeta, TraitsDB } from '../src/lib/types';

const traits: TraitsDB = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'config', 'traits_db.json'), 'utf-8')
);

const TEMP_TASK_ID = `__test_sync_${process.pid}`;
const TEMP_TASK_DIR = path.join(WORKSPACES_DIR, TEMP_TASK_ID);

after(() => {
  if (fs.existsSync(TEMP_TASK_DIR)) {
    fs.rmSync(TEMP_TASK_DIR, { recursive: true, force: true });
  }
});

describe('llm-client extractJson()', () => {
  it('parses plain JSON, UTF-8 BOM, markdown code fences, and prose-wrapped JSON', () => {
    assert.deepEqual(extractJson<{ ok: number }>('{"ok":1}'), { ok: 1 });
    assert.deepEqual(extractJson<{ ok: number }>('\uFEFF{"ok":2}'), { ok: 2 });
    assert.deepEqual(extractJson<{ ok: number }>('\uFEFF```json\n{"ok":3}\n```'), { ok: 3 });
    assert.deepEqual(extractJson<{ ok: number }>('```\n{"ok":4}\n```'), { ok: 4 });
    assert.deepEqual(extractJson<{ ok: number }>('以下是结果：\n{"ok":5}\n请查收。'), { ok: 5 });
    assert.throws(() => extractJson('not valid json at all'));
  });
});

describe('markdown-sections parseStructuredSections()', () => {
  it('extracts all 4 structured sections and flags incomplete markdown', () => {
    const full = [
      '## 1. 核心结论',
      '结论内容',
      '## 2. 支撑论据',
      '论据内容',
      '## 3. 最大风险',
      '风险内容',
      '## 4. 行动项',
      '行动内容',
    ].join('\n');

    const parsed = parseStructuredSections(full);
    assert.equal(parsed.hasAllFour, true);
    assert.equal(parsed.conclusion, '结论内容');
    assert.equal(parsed.evidence, '论据内容');
    assert.equal(parsed.risks, '风险内容');
    assert.equal(parsed.actions, '行动内容');

    const partial = '## 1. 核心结论\n只有一节';
    const parsedPartial = parseStructuredSections(partial);
    assert.equal(parsedPartial.hasAllFour, false);
    assert.equal(parsedPartial.conclusion, '只有一节');
  });
});

describe('providers-store helpers', () => {
  it('masks API keys safely without exposing full secrets', () => {
    assert.equal(maskApiKey(''), '(empty)');
    assert.equal(maskApiKey('ollama'), 'ol***');
    assert.equal(maskApiKey('sk-1234567890abcdef'), 'sk-1***cdef');
  });
});

describe('fs-store syncTaskFromDisk()', () => {
  it('detects landed agent outputs, BOM+fenced referee_report.json, and handoffs', () => {
    fs.mkdirSync(path.join(TEMP_TASK_DIR, 'agents'), { recursive: true });
    fs.mkdirSync(path.join(TEMP_TASK_DIR, 'handoffs'), { recursive: true });
    fs.mkdirSync(path.join(TEMP_TASK_DIR, 'dispatch'), { recursive: true });

    fs.writeFileSync(
      path.join(TEMP_TASK_DIR, 'brief.md'),
      '# Task Brief: 单元测试任务\n\n## 原始任务\n测试文件同步\n\n## 客观裁判验收清单（Rubric）\n- [ ] **R1**: 测试标准\n',
      'utf-8'
    );

    const slot1 = rollBlindBoxEmployee('slot_1', traits, new Set(), 'INTJ');
    slot1.status = 'dispatched';

    const meta: TaskMeta = {
      id: TEMP_TASK_ID,
      title: '单元测试任务',
      status: 'dispatched',
      createdAt: new Date().toISOString(),
      slotCount: 1,
      rubric: [{ id: 'R1', criterion: '测试标准', weight: 'hard' }],
      slots: [slot1],
      firedHistory: [
        {
          slotId: 'slot_1',
          employeeId: 'emp_old',
          codename: 'ENFP·白羊·丙火偏财·B型',
          mbti: 'ENFP',
          reason: '违反 R1',
          handoffFile: 'handoffs/fired_01_ENFP.md',
          handoffDispatchFile: 'dispatch/handoff_fired_01_ENFP_prompt.md',
          handoffReady: false,
          firedAt: new Date().toISOString(),
        },
      ],
    };
    saveTaskMeta(TEMP_TASK_ID, meta);

    // Simulate external agent dropping output, handoff, and BOM+fenced referee report
    fs.writeFileSync(
      path.join(TEMP_TASK_DIR, slot1.outputFile),
      '## 1. 核心结论\n通过测试\n## 2. 支撑论据\n依据\n## 3. 最大风险\n无\n## 4. 行动项\n完成\n',
      'utf-8'
    );
    fs.writeFileSync(
      path.join(TEMP_TASK_DIR, 'handoffs', 'fired_01_ENFP.md'),
      '1. 前任方向有误。\n2. 违反 R1。\n3. 请勿重蹈覆辙。\n',
      'utf-8'
    );
    fs.writeFileSync(
      path.join(TEMP_TASK_DIR, 'referee_report.json'),
      `\uFEFF\`\`\`json\n${JSON.stringify({
        generatedAt: '2026-12-23T00:00:00Z',
        evaluations: [
          {
            slotId: 'slot_1',
            passedCount: 1,
            totalCount: 1,
            verdict: 'RECOMMEND_PROMOTE',
            checks: [{ rubricId: 'R1', pass: true, note: '满足测试标准' }],
            fatalFlaws: [],
            standoutInsight: '同步正常',
          },
        ],
        consensusPoints: ['一致通过'],
        divergenceMatrix: [],
      })}\n\`\`\``,
      'utf-8'
    );

    const synced = syncTaskFromDisk(TEMP_TASK_ID);
    assert.equal(synced.meta.slots[0].status, 'completed');
    assert.ok(synced.slotOutputs.slot_1.includes('通过测试'));
    assert.equal(synced.meta.firedHistory[0].handoffReady, true);
    assert.equal(synced.handoffs.length, 1);
    assert.equal(synced.reportError, null);
    assert.ok(synced.report);
    assert.equal(synced.report.evaluations[0].verdict, 'RECOMMEND_PROMOTE');
    assert.equal(synced.meta.status, 'judged');
    assert.equal(synced.report.recommendedAction, 'synthesize_directly');
  });
});

describe('referee anti-Goodhart helpers', () => {
  const ev = (pass: boolean) => ({
    slotId: 's',
    passedCount: pass ? 1 : 0,
    totalCount: 1,
    verdict: 'BORDERLINE' as const,
    checks: [{ rubricId: 'R1', pass, note: 'n' }],
    fatalFlaws: [],
    standoutInsight: '',
  });

  it('defaults to synthesize_directly when all pass, fire_and_retry otherwise, explicit wins', () => {
    assert.equal(resolveRecommendedAction({ evaluations: [ev(true), ev(true)] }), 'synthesize_directly');
    assert.equal(resolveRecommendedAction({ evaluations: [ev(true), ev(false)] }), 'fire_and_retry');
    assert.equal(
      resolveRecommendedAction({ evaluations: [ev(true)], recommendedAction: 'fire_and_retry' }),
      'fire_and_retry'
    );
  });

  it('preserves claims in handoff and derives them from passing checks', () => {
    const text = formatHandoffWithPreservedClaims('1. a。2. b。', ['因果链X', '约束Y']);
    assert.ok(text.includes('已证伪的坑'));
    assert.ok(text.includes('前任已命中的保留链路'));
    assert.ok(text.includes('- 因果链X') && text.includes('- 约束Y'));
    const report = {
      generatedAt: 'x',
      evaluations: [ev(true)],
      consensusPoints: [],
      divergenceMatrix: [],
    };
    assert.deepEqual(derivePreservedClaims(report, 's'), ['R1: n']);
    assert.deepEqual(derivePreservedClaims({ ...report, preservedClaims: ['Z'] }, 's'), ['Z']);
  });
});
