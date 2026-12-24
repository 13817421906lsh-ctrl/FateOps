import fs from 'fs';
import path from 'path';
import { chatCompletion, extractJson, isByokConfigured } from './llm-client';
import type { RecommendedAction, RefereeReport, RubricItem } from './types';

const REFEREE_PROMPT_PATH = path.join(process.cwd(), 'prompts', 'referee_prompt.md');

export type RefereePhase = 'Phase 1' | 'Phase 2' | 'Phase 3A' | 'Phase 3B';

export function loadRefereePhasePrompt(phase: RefereePhase): string {
  const raw = fs.readFileSync(REFEREE_PROMPT_PATH, 'utf-8');
  const escaped = phase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const sectionRegex = new RegExp(`## ${escaped}:[\\s\\S]*?\`\`\`text\\r?\\n([\\s\\S]*?)\`\`\``, 'm');
  const match = raw.match(sectionRegex);
  if (!match) {
    throw new Error(`未在 prompts/referee_prompt.md 中找到 ${phase} 提示词区块`);
  }
  return match[1].trim();
}

export function buildDefaultRubric(title: string, briefText: string, customRubricLines?: string[]): RubricItem[] {
  const cleanCustom = (customRubricLines ?? [])
    .map((line) => line.trim().replace(/^[-*\[\]xX\s]+(\*\*R\d+\*\*[:：]\s*)?/, '').trim())
    .filter(Boolean);

  if (cleanCustom.length > 0) {
    const items: RubricItem[] = cleanCustom.slice(0, 4).map((criterion, idx) => ({
      id: `R${idx + 1}`,
      criterion,
      weight: 'hard',
    }));
    const hasProtocol = items.some((item) => item.criterion.includes('4 段式') || item.criterion.includes('四段式'));
    if (!hasProtocol) {
      items.push({
        id: `R${items.length + 1}`,
        criterion: '严格按 4 段式结构化收口协议输出（核心结论 / 支撑论据 / 最大风险 / 行动项）。',
        weight: 'hard',
      });
    }
    return items;
  }

  const constraintHint = /预算|成本|元|时间|小时|周|天|约束|限制/.test(briefText)
    ? '所有方案与建议必须严格遵守任务简报中的硬性约束条件（预算/人力/周期），不得越界。'
    : `核心结论必须直接回应「${title}」的核心目标，且与行动项之间无逻辑自相矛盾。`;

  return [
    {
      id: 'R1',
      criterion: constraintHint,
      weight: 'hard',
    },
    {
      id: 'R2',
      criterion: '必须至少指出 2 个可导致方案失败的具体反面风险及对应规避动作。',
      weight: 'hard',
    },
    {
      id: 'R3',
      criterion: '行动项必须给出明确先后顺序与可验证的第一步落地动作，拒绝空泛口号。',
      weight: 'hard',
    },
    {
      id: 'R4',
      criterion: '严格按 4 段式结构化收口协议输出（核心结论 / 支撑论据 / 最大风险 / 行动项）。',
      weight: 'hard',
    },
  ];
}

export async function generateRubric(
  title: string,
  briefText: string,
  customRubricLines?: string[]
): Promise<{ rubric: RubricItem[]; source: 'byok' | 'local' }> {
  if (customRubricLines && customRubricLines.some((l) => l.trim().length > 0)) {
    return { rubric: buildDefaultRubric(title, briefText, customRubricLines), source: 'local' };
  }

  if (isByokConfigured()) {
    try {
      const systemPrompt = loadRefereePhasePrompt('Phase 1');
      const result = await chatCompletion({
        systemPrompt,
        userPrompt: `任务标题：${title}\n\n任务正文：\n${briefText}`,
        modelTier: 'referee',
        temperature: 0.1,
        jsonMode: true,
        maxTokens: 1000,
      });
      const parsed = extractJson<{ rubric: RubricItem[] }>(result.content);
      if (Array.isArray(parsed.rubric) && parsed.rubric.length >= 2) {
        const normalized: RubricItem[] = parsed.rubric.slice(0, 5).map((item, idx) => ({
          id: item.id || `R${idx + 1}`,
          criterion: String(item.criterion ?? '').trim(),
          weight: item.weight === 'soft' ? 'soft' : 'hard',
        }));
        return { rubric: normalized, source: 'byok' };
      }
    } catch {
      // Graceful fallback to deterministic Rubric
    }
  }

  return { rubric: buildDefaultRubric(title, briefText), source: 'local' };
}

export function resolveRecommendedAction(
  report: Partial<RefereeReport>,
  rubric?: RubricItem[]
): RecommendedAction {
  if (report.recommendedAction === 'synthesize_directly' || report.recommendedAction === 'fire_and_retry') {
    return report.recommendedAction;
  }
  const evals = Array.isArray(report.evaluations) ? report.evaluations : [];
  if (evals.length === 0) return 'fire_and_retry';
  const hardIds = rubric ? new Set(rubric.filter((r) => r.weight === 'hard').map((r) => r.id)) : null;
  const allPass = evals.every((ev) => {
    const checks = Array.isArray(ev.checks) ? ev.checks : [];
    if (checks.length === 0) return ev.totalCount > 0 && ev.passedCount === ev.totalCount;
    const relevant = hardIds && hardIds.size > 0 ? checks.filter((c) => hardIds.has(c.rubricId)) : checks;
    if (relevant.length === 0) return ev.totalCount > 0 && ev.passedCount === ev.totalCount;
    return relevant.every((c) => c.pass === true);
  });
  return allPass ? 'synthesize_directly' : 'fire_and_retry';
}

export function normalizeRefereeReport(
  parsed: Partial<RefereeReport>,
  fallbackGeneratedAt: string,
  rubric?: RubricItem[]
): RefereeReport {
  return {
    generatedAt: parsed.generatedAt || fallbackGeneratedAt,
    evaluations: Array.isArray(parsed.evaluations) ? parsed.evaluations : [],
    consensusPoints: Array.isArray(parsed.consensusPoints) ? parsed.consensusPoints : [],
    divergenceMatrix: Array.isArray(parsed.divergenceMatrix) ? parsed.divergenceMatrix : [],
    preservedClaims: Array.isArray(parsed.preservedClaims)
      ? parsed.preservedClaims.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
      : [],
    recommendedAction: resolveRecommendedAction(parsed, rubric),
  };
}

export function derivePreservedClaims(report: RefereeReport | null, slotId: string): string[] {
  if (!report) return [];
  if (Array.isArray(report.preservedClaims) && report.preservedClaims.length > 0) {
    return report.preservedClaims.slice(0, 6);
  }
  const ev = report.evaluations.find((e) => e.slotId === slotId);
  if (!ev || !Array.isArray(ev.checks)) return [];
  return ev.checks
    .filter((c) => c.pass)
    .map((c) => `${c.rubricId}: ${c.note}`)
    .slice(0, 6);
}

export function formatHandoffWithPreservedClaims(pitfallsText: string, preservedClaims: string[]): string {
  const text = pitfallsText.trim();
  if (text.includes('前任已命中的保留链路')) return text;
  const claims =
    preservedClaims.length > 0
      ? preservedClaims.map((c) => `- ${c}`).join('\n')
      : '- （裁判未列出保留链路；继任者仍须保留前任已通过的全部 Rubric 项）';
  return `## 已证伪的坑（最多 3 句）\n${text}\n\n## 前任已命中的保留链路（继任者严禁丢弃）\n${claims}`;
}

export async function runBlindJudgeByok(
  briefContent: string,
  slotOutputs: Record<string, string>,
  rubric?: RubricItem[]
): Promise<RefereeReport> {
  const systemPrompt = loadRefereePhasePrompt('Phase 2');
  const submissions = Object.entries(slotOutputs)
    .map(([slotId, content]) => `### 工位：${slotId}\n\n${content.trim()}`)
    .join('\n\n---\n\n');

  const userPrompt = `## 原始任务与验收清单（brief.md）\n\n${briefContent.trim()}\n\n---\n\n## 各工位匿名提交方案\n\n${submissions}`;

  const result = await chatCompletion({
    systemPrompt,
    userPrompt,
    modelTier: 'referee',
    temperature: 0.1,
    jsonMode: true,
    maxTokens: 2500,
  });

  const parsed = extractJson<Partial<RefereeReport>>(result.content);
  return normalizeRefereeReport({ ...parsed, generatedAt: undefined }, new Date().toISOString(), rubric);
}

export function buildLocalFallbackHandoff(codename: string, reason: string): string {
  const cleanReason = reason.trim() || '未满足客观验收标准或存在关键盲区';
  return `1. 前任（${codename}）提交了初始方案尝试解决当前任务目标。
2. 该方案因「${cleanReason}」被裁员，说明原有切入角度未能完全满足验收红线。
3. 继任者请勿沿用上述失效假设，务必逐条对齐 brief.md 中的硬性 Rubric，重点补齐被否决的薄弱环节后再交卷。`;
}

export async function distillFireHandoffByok(
  briefContent: string,
  firedOutput: string,
  reason: string,
  codename: string,
  preservedClaims?: string[]
): Promise<string> {
  if (!isByokConfigured() || !firedOutput.trim()) {
    return buildLocalFallbackHandoff(codename, reason);
  }
  const systemPrompt = loadRefereePhasePrompt('Phase 3A');
  const claimsBlock =
    preservedClaims && preservedClaims.length > 0
      ? `\n\n## 裁判确认的保留链路\n${preservedClaims.map((c) => `- ${c}`).join('\n')}`
      : '';
  const userPrompt = `## 原始任务\n${briefContent.trim()}\n\n## 裁员原因\n${reason}\n\n## 前任失败产出\n${firedOutput.trim()}${claimsBlock}`;
  const result = await chatCompletion({
    systemPrompt,
    userPrompt,
    modelTier: 'referee',
    temperature: 0.15,
    maxTokens: 700,
  });
  return result.content.trim() || buildLocalFallbackHandoff(codename, reason);
}

export function sanitizeMemoryText(raw: string): string {
  return raw
    .replace(/[#>*`]/g, '')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[已脱敏邮箱]')
    .replace(/https?:\/\/[^\s)）\]】]+/g, '[已脱敏链接]')
    .replace(/(?:\+?86[-\s]?)?1[3-9]\d{9}\b/g, '[已脱敏电话]')
    .replace(/\b0\d{2,3}[-\s]?\d{7,8}\b/g, '[已脱敏电话]')
    .replace(/[$￥¥€£]\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:万|亿|千|百|[kKmMbB]))?/g, '[已脱敏金额]')
    .replace(/\d[\d,]*(?:\.\d+)?\s*(?:万元|亿元|千元|元|美元|美金|人民币|港币|欧元|RMB|USD|EUR|HKD|CNY)/gi, '[已脱敏金额]')
    .replace(/(?:项目代号|代号|Project)\s*[:：]?\s*[A-Za-z0-9_-]{2,24}/gi, '[某项目]')
    .replace(/[\u4e00-\u9fa5A-Za-z0-9]{2,20}(?:有限责任公司|股份有限公司|有限公司|集团公司|网络科技|科技公司)/g, '[某公司]')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildLocalFallbackMemory(winningOutput: string, standoutInsight?: string): string {
  const DEFAULT_SAFE_MEMORY = '先锁定硬约束与最大反面风险，再以最小可行第一步倒推执行顺序（已执行脱敏自检）。';

  if (standoutInsight && standoutInsight.trim().length > 0) {
    const cleaned = sanitizeMemoryText(standoutInsight);
    if (cleaned.length >= 6) {
      return cleaned.slice(0, 80);
    }
  }
  const conclusionMatch = winningOutput.match(/##\s*1\.\s*核心结论\s*\r?\n([\s\S]*?)(?:\r?\n##\s*2\.|$)/);
  if (conclusionMatch) {
    const cleaned = sanitizeMemoryText(conclusionMatch[1]);
    if (cleaned.length >= 6) {
      return `遇到同类任务时优先验证：${cleaned.slice(0, 68)}`;
    }
  }
  return DEFAULT_SAFE_MEMORY;
}

export async function distillStarUpMemoryByok(
  taskTitle: string,
  winningOutput: string,
  standoutInsight?: string
): Promise<string> {
  if (!isByokConfigured()) {
    return buildLocalFallbackMemory(winningOutput, standoutInsight);
  }
  const systemPrompt = loadRefereePhasePrompt('Phase 3B');
  const userPrompt = `## 任务标题\n${taskTitle}\n\n## 裁判亮点\n${standoutInsight || '无'}\n\n## 获胜方案\n${winningOutput.trim()}\n\n（请严格执行脱敏闸门，剥离公司名、人名、项目代号、金额及原文片段。）`;
  const result = await chatCompletion({
    systemPrompt,
    userPrompt,
    modelTier: 'referee',
    temperature: 0.15,
    maxTokens: 300,
  });
  const sanitized = sanitizeMemoryText(result.content.replace(/^["'「]|["'」]$/g, ''));
  return sanitized.slice(0, 100) || buildLocalFallbackMemory(winningOutput, standoutInsight);
}
