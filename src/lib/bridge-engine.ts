import fs from 'fs';
import path from 'path';
import { getAgentTwin, toPublicTwinSummary } from './agent-twins';
import { assembleAgentSystemPrompt, buildSlotDispatchPrompt } from './gacha-engine';
import { loadRefereePhasePrompt } from './referee-engine';
import { assembleSkillSystemPrompt } from './skill-roster';
import type { AgentSlot, FiredRecord, HandoffFileInfo, RosterEmployee, TaskMeta, TraitsDB } from './types';

function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

function toForwardSlash(p: string): string {
  return p.replace(/\\/g, '/');
}

export function buildSkillSystemPrompt(
  slot: AgentSlot,
  handoffs: { filename: string; content: string }[],
  anonymize: boolean
): string {
  let prompt = assembleSkillSystemPrompt(slot.skillId as string);
  if (handoffs.length > 0) {
    prompt += `\n\n---\n## 历史交接单\n${handoffs.map((h) => `### ${h.filename}\n${h.content.trim()}`).join('\n\n')}`;
  }
  if (anonymize) {
    prompt += `\n\n【匿名盲跑纪律】禁止在产出中自报真实姓名或身份，如需自称请使用「${slot.skillAlias ?? 'Skill Agent'}」。`;
  }
  return prompt;
}

export function writeSlotDispatchFiles(params: {
  taskDir: string;
  taskId: string;
  meta: TaskMeta;
  traits: TraitsDB;
  rosterEmployees: RosterEmployee[];
  briefContent: string;
  handoffs: HandoffFileInfo[];
  onlySlotId?: string;
}): string[] {
  const { taskDir, taskId, meta, traits, rosterEmployees, briefContent, handoffs, onlySlotId } = params;
  const dispatchDir = path.join(taskDir, 'dispatch');
  ensureDir(dispatchDir);

  const written: string[] = [];
  const targetSlots = onlySlotId ? meta.slots.filter((s) => s.slotId === onlySlotId) : meta.slots;

  for (const slot of targetSlots) {
    const employee = rosterEmployees.find((e) => e.id === slot.employeeId);
    const memories = employee?.memories ?? [];
    const handoffPairs = handoffs.map((h) => ({ filename: h.filename, content: h.content }));
    let systemPrompt = assembleAgentSystemPrompt(slot, traits, memories, handoffPairs);
    if (slot.twinId) {
      try {
        const twinRaw = getAgentTwin(slot.twinId, { sanitizePublic: true });
        if (twinRaw) {
          const pub = toPublicTwinSummary(twinRaw);
          systemPrompt = [
            `# Talent Hub Digital Twin Slot: ${pub.name}`,
            `- Twin ID: ${pub.id}`,
            `- Role: ${pub.industryId} / ${pub.professionId} (${pub.capabilityLevel})`,
            `- Tagline: ${pub.tagline}`,
            pub.specialties.length > 0 ? `- Specialties: ${pub.specialties.join(', ')}` : '',
            `- Persona: ${pub.age !== undefined ? `${pub.age} y/o` : 'n/a'} · ${pub.currentMbti || slot.mbti} · ${pub.zodiac || 'n/a'}`,
            '',
            '> Protected Core Notice: Private system instructions and external upstream credentials stay server-side inside FateOps and are intentionally omitted from dispatch files.',
            handoffPairs.length > 0
              ? `\n---\n## Handoffs\n${handoffPairs.map((h) => `### ${h.filename}\n${h.content.trim()}`).join('\n\n')}`
              : '',
          ]
            .filter(Boolean)
            .join('\n');
        }
      } catch {
        // Fall back to public gacha-engine prompt
      }
    } else if (slot.skillId) {
      try {
        systemPrompt = buildSkillSystemPrompt(slot, handoffPairs, Boolean(meta.anonymizeForReferee));
      } catch {
        // fall back to gacha-engine prompt
      }
    }

    const targetOutputAbs = toForwardSlash(path.join(taskDir, slot.outputFile));
    const dispatchContent = buildSlotDispatchPrompt({
      taskId,
      taskTitle: meta.title,
      slot,
      systemPrompt,
      briefContent,
      targetOutputPath: targetOutputAbs,
    });

    const absDispatchPath = path.join(taskDir, slot.dispatchFile);
    ensureDir(path.dirname(absDispatchPath));
    fs.writeFileSync(absDispatchPath, dispatchContent, 'utf-8');
    written.push(slot.dispatchFile);
  }

  // Always update master_dispatch_command.md so users can copy the combined instruction to any AI app
  if (meta.slots.length > 0) {
    const masterCmd = buildAgentsDispatchCommand(taskDir, meta.slots, false);
    const masterPath = path.join(dispatchDir, 'master_dispatch_command.md');
    fs.writeFileSync(
      masterPath,
      `# FateOps V0.2 — 通用 Agent 主派工指令\n\n> 支持 Claude Code / Cursor / Codex / Gemini / ChatGPT / 任意 AI App\n\n\`\`\`text\n${masterCmd}\n\`\`\`\n`,
      'utf-8'
    );
  }

  return written;
}

export function buildSingleSlotDispatchCommand(taskDir: string, slot: AgentSlot): string {
  const promptAbs = toForwardSlash(path.join(taskDir, slot.dispatchFile));
  const outAbs = toForwardSlash(path.join(taskDir, slot.outputFile));
  return [
    `【FateOps · 通用 Agent 单工位派工指令】`,
    `（适用于 Claude Code / Cursor / Codex / Gemini / ChatGPT / 任意 AI App）`,
    `请读取以下派工提示词文件：`,
    `- ${promptAbs}`,
    ``,
    `执行要求：`,
    `1. 严格扮演该工位（${slot.slotId} · ${slot.codename}）并遵守 70% MBTI 骨架 + 30% 玄学命盘与历史记忆/交接单。`,
    `2. 保持隔离沙盒视角，严禁读取 agents/ 目录下其他工位的文件。`,
    `3. 严格按 4 段式结构化协议（## 1. 核心结论 / ## 2. 支撑论据 / ## 3. 最大风险 / ## 4. 行动项）将完整 Markdown 写入：`,
    `   ${outAbs}`,
  ].join('\n');
}

export function buildAgentsDispatchCommand(taskDir: string, slots: AgentSlot[], onlyPending = false): string {
  const selected = onlyPending ? slots.filter((s) => s.status !== 'completed') : slots;
  if (selected.length === 0) {
    return '当前所有工位产出已落盘，可继续执行客观裁判打分或决策门操作。';
  }
  if (selected.length === 1) {
    return buildSingleSlotDispatchCommand(taskDir, selected[0]);
  }

  const mappingLines = selected.map((slot) => {
    const promptAbs = toForwardSlash(path.join(taskDir, slot.dispatchFile));
    const outAbs = toForwardSlash(path.join(taskDir, slot.outputFile));
    return `- [${slot.slotId} · ${slot.codename}]\n  读取: ${promptAbs}\n  写入: ${outAbs}`;
  });

  return [
    `【FateOps · 通用 Agent 并发派工指令（隔离沙盒模式）】`,
    `（适用于 Claude Code / Cursor / Codex / Gemini / ChatGPT / 任意 AI App）`,
    `请依次为以下 ${selected.length} 个工位执行**完全隔离**的独立推演（如支持子任务请并行处理，严禁互相参考其他工位的输出）：`,
    ``,
    ...mappingLines,
    ``,
    `铁律：`,
    `1. 处理每个工位时，只允许读取该工位对应的 dispatch/*.md 文件（禁止读取 agents/ 目录）。`,
    `2. 每个输出文件必须严格包含 4 个二级标题：## 1. 核心结论 / ## 2. 支撑论据 / ## 3. 最大风险 / ## 4. 行动项。`,
    `3. 全部落盘后回复「已完成 ${selected.length} 个工位落盘」，FateOps 控制台会自动检测并点亮。`,
  ].join('\n');
}

export function writeRubricDispatch(taskDir: string, taskId: string, title: string, briefText: string): {
  dispatchFile: string;
  dispatchCommand: string;
} {
  const dispatchDir = path.join(taskDir, 'dispatch');
  ensureDir(dispatchDir);

  const relFile = 'dispatch/rubric_prompt.md';
  const targetJsonAbs = toForwardSlash(path.join(taskDir, 'dispatch', 'rubric.json'));
  const phase1 = loadRefereePhasePrompt('Phase 1');

  const content = `# FateOps Objective Referee — Phase 1 Rubric 生成指令

> **任务 ID**：\`${taskId}\`  
> **任务标题**：${title}  
> **目标输出文件**：\`${targetJsonAbs}\`（必须是合法 JSON）

---

## System Prompt

${phase1}

---

## 原始任务正文

${briefText.trim()}
`;

  const absDispatchPath = path.join(taskDir, relFile);
  fs.writeFileSync(absDispatchPath, content, 'utf-8');

  const dispatchCommand = [
    `【FateOps · 通用 Agent 客观裁判 Rubric 精炼指令】`,
    `请读取以下提示词文件并严格按其中要求生成 3-5 条硬性 Pass/Fail 验收清单：`,
    `- 读取: ${toForwardSlash(absDispatchPath)}`,
    `- 写入合法 JSON（不要 Markdown 代码块包裹）至: ${targetJsonAbs}`,
  ].join('\n');

  return { dispatchFile: relFile, dispatchCommand };
}

export function writeRefereeJudgeDispatch(
  taskDir: string,
  taskId: string,
  briefContent: string,
  slotOutputs: Record<string, string>
): {
  dispatchFile: string;
  dispatchCommand: string;
} {
  const dispatchDir = path.join(taskDir, 'dispatch');
  ensureDir(dispatchDir);

  const relFile = 'dispatch/referee_judge_prompt.md';
  const targetJsonAbs = toForwardSlash(path.join(taskDir, 'referee_report.json'));
  const phase2 = loadRefereePhasePrompt('Phase 2');

  const submissions = Object.entries(slotOutputs)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([slotId, text]) => `### 匿名工位：${slotId}\n\n${text.trim()}`)
    .join('\n\n---\n\n');

  const content = `# FateOps Objective Referee — Phase 2 盲审与分歧 Diff 指令

> **任务 ID**：\`${taskId}\`  
> **目标输出文件**：\`${targetJsonAbs}\`（必须是合法 JSON）  
> **注意**：以下工位已匿名编号，严禁受字数、排版美观度或风格偏好影响，必须冷酷按 Rubric 逐条判 Pass/Fail。

---

## System Prompt

${phase2}

---

## 第一部分：原始任务与验收清单（brief.md）

${briefContent.trim()}

---

## 第二部分：各工位独立提交方案

${submissions || '（尚无已落盘方案，请先完成工位派工）'}
`;

  const absDispatchPath = path.join(taskDir, relFile);
  fs.writeFileSync(absDispatchPath, content, 'utf-8');

  const dispatchCommand = [
    `【FateOps · 通用 Agent 客观裁判盲审指令】`,
    `请读取以下盲审裁判包，严格执行 Pass/Fail 验收并生成共识点与分歧矩阵：`,
    `- 读取: ${toForwardSlash(absDispatchPath)}`,
    `- 写入合法 JSON（不要 Markdown 解释文字，直接输出 JSON 对象）至: ${targetJsonAbs}`,
    ``,
    `落盘后 FateOps 控制台将自动刷新 Rubric 通过徽章与红绿分歧 Diff 视图。`,
  ].join('\n');

  return { dispatchFile: relFile, dispatchCommand };
}

export function buildHandoffDispatchCommand(
  taskDir: string,
  firedRecord: FiredRecord,
  replacementSlot?: AgentSlot
): string {
  const handoffPromptAbs = toForwardSlash(path.join(taskDir, firedRecord.handoffDispatchFile));
  const handoffOutAbs = toForwardSlash(path.join(taskDir, firedRecord.handoffFile));

  const lines = [
    `【FateOps · 通用 Agent 裁员交接单${replacementSlot ? ' + 继任者重抽' : ''}指令】`,
    `第一步（生成两栏离职交接单）：`,
    `- 读取: ${handoffPromptAbs}`,
    `- 写入（两栏 Markdown：「已证伪的坑（最多 3 句）」+「前任已命中的保留链路（继任者严禁丢弃）」，不超过 300 字）至: ${handoffOutAbs}`,
  ];

  if (replacementSlot) {
    const repPromptAbs = toForwardSlash(path.join(taskDir, replacementSlot.dispatchFile));
    const repOutAbs = toForwardSlash(path.join(taskDir, replacementSlot.outputFile));
    lines.push(
      ``,
      `第二步（交接单落盘后，立即执行继任工位 ${replacementSlot.slotId} · ${replacementSlot.codename}）：`,
      `- 请把刚才生成的交接单内容一并纳入上下文，并读取: ${repPromptAbs}`,
      `- 保持隔离沙盒视角，严禁读取 agents/ 目录中其他同事的文件。`,
      `- 按 4 段式结构化协议将完整方案写入: ${repOutAbs}`
    );
  }

  return lines.join('\n');
}

export function writeFireHandoffDispatch(params: {
  taskDir: string;
  taskId: string;
  firedRecord: FiredRecord;
  briefContent: string;
  firedOutput: string;
  replacementSlot?: AgentSlot;
  preservedClaims?: string[];
}): {
  dispatchFile: string;
  dispatchCommand: string;
} {
  const { taskDir, taskId, firedRecord, briefContent, firedOutput, replacementSlot, preservedClaims } = params;
  const claimsBlock =
    preservedClaims && preservedClaims.length > 0
      ? preservedClaims.map((c) => `- ${c}`).join('\n')
      : '（裁判未列出；请从前任产出中识别已命中的因果链路与约束）';
  const dispatchDir = path.join(taskDir, 'dispatch');
  ensureDir(dispatchDir);

  const phase3A = loadRefereePhasePrompt('Phase 3A');
  const targetHandoffAbs = toForwardSlash(path.join(taskDir, firedRecord.handoffFile));

  const content = `# FateOps Phase 3A — 离职交接单生成器

> **任务 ID**：\`${taskId}\`  
> **被裁员工**：\`${firedRecord.slotId}\` · \`${firedRecord.codename}\`  
> **裁员原因**：${firedRecord.reason}  
> **目标输出文件**：\`${targetHandoffAbs}\`

---

## System Prompt

${phase3A}

---

## 原始任务（brief.md）

${briefContent.trim()}

---

## 被裁员前任的失败产出

${firedOutput.trim() || '（该工位尚未产出完整内容，请结合裁员原因直接生成两栏避坑交接单。）'}

---

## 裁判确认的保留链路

${claimsBlock}
`;

  const absDispatchPath = path.join(taskDir, firedRecord.handoffDispatchFile);
  ensureDir(path.dirname(absDispatchPath));
  fs.writeFileSync(absDispatchPath, content, 'utf-8');

  return {
    dispatchFile: firedRecord.handoffDispatchFile,
    dispatchCommand: buildHandoffDispatchCommand(taskDir, firedRecord, replacementSlot),
  };
}

export function writePromoteMemoryDispatch(params: {
  taskDir: string;
  taskId: string;
  slot: AgentSlot;
  taskTitle: string;
  winningOutput: string;
  standoutInsight?: string;
}): {
  dispatchFile: string;
  targetMemoryFile: string;
  dispatchCommand: string;
} {
  const { taskDir, taskId, slot, taskTitle, winningOutput, standoutInsight } = params;
  const dispatchDir = path.join(taskDir, 'dispatch');
  ensureDir(dispatchDir);

  const relFile = `dispatch/promote_${slot.slotId}_${slot.mbti}_prompt.md`;
  const targetMemoryRel = `dispatch/promote_${slot.slotId}_memory.md`;
  const targetMemoryAbs = toForwardSlash(path.join(taskDir, targetMemoryRel));
  const phase3B = loadRefereePhasePrompt('Phase 3B');

  const content = `# FateOps Phase 3B — 升星 Few-Shot 肌肉记忆精炼指令

> **任务 ID**：\`${taskId}\`  
> **获胜员工**：\`${slot.slotId}\` · \`${slot.codename}\`  
> **目标输出文件**：\`${targetMemoryAbs}\`（仅输出 1 句话纯文本，不超过 80 字，必须执行脱敏闸门）

---

## System Prompt

${phase3B}

---

## 任务标题
${taskTitle}

## 裁判亮点
${standoutInsight || '无'}

## 获胜方案
${winningOutput.trim()}
`;

  const absDispatchPath = path.join(taskDir, relFile);
  fs.writeFileSync(absDispatchPath, content, 'utf-8');

  const dispatchCommand = [
    `【FateOps · 通用 Agent 升星记忆精炼指令】`,
    `请读取获胜方案并提炼 1 条不超过 80 字的可复用脱敏 Few-Shot 肌肉记忆：`,
    `- 读取: ${toForwardSlash(absDispatchPath)}`,
    `- 写入（仅输出那一句话纯文本）至: ${targetMemoryAbs}`,
    ``,
    `落盘后 FateOps 将自动回读并更新 roster/employees.json 中的员工记忆。`,
  ].join('\n');

  return { dispatchFile: relFile, targetMemoryFile: targetMemoryRel, dispatchCommand };
}

export function buildPromoteDispatchCommand(taskDir: string, promoteDispatchFile: string, slotId?: string): string {
  const promptAbs = toForwardSlash(path.join(taskDir, promoteDispatchFile));
  const memoryTarget = slotId
    ? toForwardSlash(path.join(taskDir, 'dispatch', `promote_${slotId}_memory.md`))
    : toForwardSlash(path.join(taskDir, 'dispatch', 'promote_slot_X_memory.md'));
  return [
    `【FateOps · 通用 Agent 升星记忆精炼指令】`,
    `请读取获胜方案并提炼 1 条不超过 80 字的可复用脱敏 Few-Shot 肌肉记忆：`,
    `- 读取: ${promptAbs}`,
    `- 写入（仅输出那一句话纯文本）至: ${memoryTarget}`,
  ].join('\n');
}
