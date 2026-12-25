import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {
  buildAgentsDispatchCommand,
  buildHandoffDispatchCommand,
  buildPromoteDispatchCommand,
  buildSingleSlotDispatchCommand,
  writeRubricDispatch,
  writeSlotDispatchFiles,
} from './bridge-engine';
import { extractJson } from './llm-client';
import { buildDefaultRubric, normalizeRefereeReport } from './referee-engine';

export {
  scanSkillRoster,
  assembleSkillSystemPrompt,
  anonymizeSkillText,
  getSkillNameKeywords,
  SKILLS_DIR,
} from './skill-roster';
import type {
  DispatchCommands,
  DispatchFileInfo,
  HandoffFileInfo,
  OrchestrationPlan,
  RefereeReport,
  RosterFile,
  RubricItem,
  SubtaskFeedback,
  TaskDetailResponse,
  TaskMeta,
  TaskMode,
  TaskSummary,
  TraitsDB,
} from './types';
import { DATA_ROOT } from './data-root';

export const ROOT_DIR = DATA_ROOT;
export const WORKSPACES_DIR = path.join(ROOT_DIR, 'workspaces');
export const CONFIG_DIR = path.join(ROOT_DIR, 'config');
export const ROSTER_PATH = path.join(ROOT_DIR, 'roster', 'employees.json');
export const TRAITS_PATH = path.join(CONFIG_DIR, 'traits_db.json');

export function sanitizeTaskId(taskId: string): string {
  if (!/^[a-zA-Z0-9_-]+$/.test(taskId)) {
    throw new Error(`非法的任务 ID：${taskId}`);
  }
  return taskId;
}

export function getTaskDir(taskId: string): string {
  const safeId = sanitizeTaskId(taskId);
  return path.join(WORKSPACES_DIR, safeId);
}

function readJsonFile<T>(filePath: string): T {
  const raw = fs.readFileSync(filePath, 'utf-8').replace(/^\uFEFF/, '');
  return JSON.parse(raw) as T;
}

function writeJsonFile(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf-8');
}

export function readTraitsDb(): TraitsDB {
  return readJsonFile<TraitsDB>(TRAITS_PATH);
}

export function readRoster(): RosterFile {
  if (!fs.existsSync(ROSTER_PATH)) {
    return {
      schemaVersion: '0.1',
      description: 'FateOps persistent SSR employee roster.',
      employees: [],
    };
  }
  return readJsonFile<RosterFile>(ROSTER_PATH);
}

export function writeRoster(roster: RosterFile): void {
  writeJsonFile(ROSTER_PATH, roster);
}

export function parseBriefTitleAndRubric(briefContent: string, fallbackId: string): {
  title: string;
  rubric: RubricItem[];
} {
  const titleMatch = briefContent.match(/^#\s*(?:Task Brief:\s*)?(.+)$/m);
  const title = titleMatch ? titleMatch[1].trim() : fallbackId;

  const rubric: RubricItem[] = [];
  const lineRegex = /^[-*]\s*\[[ xX]\]\s*\*\*(R\d+)\*\*[:：]\s*(.+)$/gm;
  let match: RegExpExecArray | null;
  while ((match = lineRegex.exec(briefContent)) !== null) {
    rubric.push({
      id: match[1].trim(),
      criterion: match[2].trim(),
      weight: 'hard',
    });
  }

  return {
    title,
    rubric: rubric.length > 0 ? rubric : buildDefaultRubric(title, briefContent),
  };
}

export function formatBriefMarkdown(title: string, briefText: string, rubric: RubricItem[]): string {
  const rubricLines = rubric.map((r) => `- [ ] **${r.id}**: ${r.criterion}`).join('\n');
  return `# Task Brief: ${title}

## 原始任务
${briefText.trim()}

## 客观裁判验收清单（Rubric）
${rubricLines}
`;
}

export function ensureTaskMeta(taskId: string): TaskMeta {
  const taskDir = getTaskDir(taskId);
  if (!fs.existsSync(taskDir)) {
    throw new Error(`任务不存在：${taskId}`);
  }

  const metaPath = path.join(taskDir, 'meta.json');
  if (fs.existsSync(metaPath)) {
    const meta = readJsonFile<TaskMeta>(metaPath);
    meta.mode = meta.mode === 'orchestrate' ? 'orchestrate' : 'race';
    if (!Array.isArray(meta.slots)) meta.slots = [];
    if (!Array.isArray(meta.firedHistory)) meta.firedHistory = [];
    if (!Array.isArray(meta.rubric)) meta.rubric = [];
    return meta;
  }

  // Bootstrap meta.json in-memory (and persist once) for demo workspaces that only ship brief.md
  const briefPath = path.join(taskDir, 'brief.md');
  const briefContent = fs.existsSync(briefPath) ? fs.readFileSync(briefPath, 'utf-8') : '';
  const { title, rubric } = parseBriefTitleAndRubric(briefContent, taskId);
  const createdAt = fs.existsSync(briefPath)
    ? fs.statSync(briefPath).birthtime.toISOString()
    : new Date().toISOString();

  const meta: TaskMeta = {
    id: taskId,
    title,
    mode: 'race',
    status: 'created',
    createdAt,
    slotCount: 3,
    rubric,
    slots: [],
    firedHistory: [],
  };

  writeJsonFile(metaPath, meta);
  return meta;
}

export function saveTaskMeta(taskId: string, meta: TaskMeta): void {
  const taskDir = getTaskDir(taskId);
  meta.updatedAt = new Date().toISOString();
  writeJsonFile(path.join(taskDir, 'meta.json'), meta);
}

export function generateNextTaskId(): string {
  fs.mkdirSync(WORKSPACES_DIR, { recursive: true });
  const dirs = fs
    .readdirSync(WORKSPACES_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  let maxNum = 0;
  for (const name of dirs) {
    const m = name.match(/^task_(\d+)/);
    if (m) {
      const n = Number.parseInt(m[1], 10);
      if (!Number.isNaN(n) && n > maxNum) maxNum = n;
    }
  }
  const nextNum = String(maxNum + 1).padStart(3, '0');
  return `task_${nextNum}`;
}

export function createTaskWorkspace(params: {
  title: string;
  briefText: string;
  slotCount: number;
  rubric: RubricItem[];
  mode?: TaskMode;
  presetId?: string;
  presetName?: string;
  recommendedMbti?: string[];
  gateCommand?: string;
  regressionGuard?: string;
}): TaskMeta {
  const taskId = generateNextTaskId();
  const taskDir = getTaskDir(taskId);

  fs.mkdirSync(path.join(taskDir, 'agents'), { recursive: true });
  fs.mkdirSync(path.join(taskDir, 'handoffs'), { recursive: true });
  fs.mkdirSync(path.join(taskDir, 'dispatch'), { recursive: true });
  if (params.mode === 'orchestrate') {
    fs.mkdirSync(path.join(taskDir, 'subtasks'), { recursive: true });
  }

  const briefContent = formatBriefMarkdown(params.title, params.briefText, params.rubric);
  fs.writeFileSync(path.join(taskDir, 'brief.md'), briefContent, 'utf-8');

  const { dispatchFile } = writeRubricDispatch(taskDir, taskId, params.title, params.briefText);

  const meta: TaskMeta = {
    id: taskId,
    title: params.title,
    mode: params.mode === 'orchestrate' ? 'orchestrate' : 'race',
    status: 'created',
    createdAt: new Date().toISOString(),
    slotCount: Math.max(2, Math.min(4, params.slotCount || 3)),
    presetId: params.presetId,
    presetName: params.presetName,
    recommendedMbti: params.recommendedMbti,
    rubric: params.rubric,
    slots: [],
    firedHistory: [],
    rubricDispatchFile: dispatchFile,
    ...(params.gateCommand?.trim() ? { gateCommand: params.gateCommand.trim() } : {}),
    ...(params.regressionGuard?.trim() ? { regressionGuard: params.regressionGuard.trim() } : {}),
  };

  saveTaskMeta(taskId, meta);
  return meta;
}

function listMarkdownFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md') && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();
}

function categorizeDispatchFile(filename: string): DispatchFileInfo['category'] {
  if (filename === 'master_dispatch_command.md') return 'master';
  if (filename.startsWith('slot_')) return 'slot';
  if (filename.startsWith('referee_')) return 'referee';
  if (filename.startsWith('handoff_')) return 'handoff';
  if (filename.startsWith('promote_')) return 'promote';
  if (filename.startsWith('rubric_')) return 'rubric';
  return 'other';
}

function replaceBriefRubricSection(briefContent: string, rubric: RubricItem[]): string {
  const rubricLines = rubric.map((r) => `- [ ] **${r.id}**: ${r.criterion}`).join('\n');
  const sectionRegex = /##\s*客观裁判验收清单（Rubric）[\s\S]*$/;
  if (sectionRegex.test(briefContent)) {
    return briefContent.replace(sectionRegex, `## 客观裁判验收清单（Rubric）\n${rubricLines}\n`);
  }
  return `${briefContent.trim()}\n\n## 客观裁判验收清单（Rubric）\n${rubricLines}\n`;
}

export function syncTaskFromDisk(taskId: string): TaskDetailResponse {
  const taskDir = getTaskDir(taskId);
  const meta = ensureTaskMeta(taskId);
  let metaDirty = false;

  const briefPath = path.join(taskDir, 'brief.md');
  let briefContent = fs.existsSync(briefPath) ? fs.readFileSync(briefPath, 'utf-8') : '';

  // 1. Check dispatch/rubric.json auto-import
  const rubricJsonPath = path.join(taskDir, 'dispatch', 'rubric.json');
  if (fs.existsSync(rubricJsonPath)) {
    try {
      const rawRubric = fs.readFileSync(rubricJsonPath, 'utf-8');
      const parsed = extractJson<{ rubric?: RubricItem[] }>(rawRubric);
      if (Array.isArray(parsed.rubric) && parsed.rubric.length > 0) {
        const normalized: RubricItem[] = parsed.rubric.slice(0, 5).map((item, idx) => ({
          id: item.id || `R${idx + 1}`,
          criterion: String(item.criterion ?? '').trim(),
          weight: item.weight === 'soft' ? 'soft' : 'hard',
        }));
        if (JSON.stringify(normalized) !== JSON.stringify(meta.rubric)) {
          meta.rubric = normalized;
          metaDirty = true;
          const updatedBrief = replaceBriefRubricSection(briefContent, normalized);
          if (updatedBrief !== briefContent) {
            briefContent = updatedBrief;
            fs.writeFileSync(briefPath, briefContent, 'utf-8');
          }
        }
      }
    } catch {
      // Ignore incomplete JSON while external agent is still writing
    }
  }

  // 2. Scan handoffs/
  const handoffsDir = path.join(taskDir, 'handoffs');
  const handoffFiles = listMarkdownFiles(handoffsDir);
  const handoffs: HandoffFileInfo[] = handoffFiles.map((filename) => {
    const abs = path.join(handoffsDir, filename);
    const stat = fs.statSync(abs);
    return {
      filename,
      relativePath: `handoffs/${filename}`,
      content: fs.readFileSync(abs, 'utf-8'),
      updatedAt: stat.mtime.toISOString(),
    };
  });

  let newHandoffLanded = false;
  for (const record of meta.firedHistory) {
    const absHandoff = path.join(taskDir, record.handoffFile);
    const ready = fs.existsSync(absHandoff) && fs.readFileSync(absHandoff, 'utf-8').trim().length > 0;
    if (ready && !record.handoffReady) {
      record.handoffReady = true;
      metaDirty = true;
      newHandoffLanded = true;
    } else if (!ready && record.handoffReady) {
      record.handoffReady = false;
      metaDirty = true;
    }
  }

  // 3. Scan agents/ for isolated slot outputs
  const agentsDir = path.join(taskDir, 'agents');
  const slotOutputs: Record<string, string> = {};

  for (const slot of meta.slots) {
    const primaryPath = path.join(taskDir, slot.outputFile);
    const fallbackPath = path.join(agentsDir, `${slot.slotId}.md`);
    let resolvedPath: string | null = null;

    if (fs.existsSync(primaryPath)) {
      resolvedPath = primaryPath;
    } else if (fs.existsSync(fallbackPath)) {
      resolvedPath = fallbackPath;
    }

    if (resolvedPath) {
      const content = fs.readFileSync(resolvedPath, 'utf-8');
      if (content.trim().length > 0) {
        const mtime = fs.statSync(resolvedPath).mtime.toISOString();
        slotOutputs[slot.slotId] = content;
        if (slot.status !== 'completed' || slot.updatedAt !== mtime) {
          slot.status = 'completed';
          slot.updatedAt = mtime;
          slot.errorMessage = undefined;
          metaDirty = true;
        }
        continue;
      }
    }

    // If file was deleted after being completed, roll back to dispatched/pending
    if (slot.status === 'completed') {
      const hasDispatch = fs.existsSync(path.join(taskDir, slot.dispatchFile));
      slot.status = hasDispatch ? 'dispatched' : 'pending';
      metaDirty = true;
    }
  }

  // If a handoff file just landed, refresh dispatch prompts for non-completed slots so it is injected
  if (newHandoffLanded && meta.slots.some((s) => s.status !== 'completed')) {
    try {
      const traits = readTraitsDb();
      const roster = readRoster();
      for (const slot of meta.slots) {
        if (slot.status !== 'completed') {
          writeSlotDispatchFiles({
            taskDir,
            taskId,
            meta,
            traits,
            rosterEmployees: roster.employees,
            briefContent,
            handoffs,
            onlySlotId: slot.slotId,
          });
        }
      }
    } catch {
      // Non-fatal
    }
  }

  // 4. Auto-sync task status based on slot outputs
  if (meta.slots.length > 0) {
    const completedCount = meta.slots.filter((s) => s.status === 'completed').length;
    if (completedCount === meta.slots.length && (meta.status === 'recruited' || meta.status === 'dispatched' || meta.status === 'running' || meta.status === 'created')) {
      meta.status = 'completed';
      metaDirty = true;
    }
  }

  // 5. Scan referee_report.json
  const reportPath = path.join(taskDir, 'referee_report.json');
  let report: RefereeReport | null = null;
  let reportError: string | null = null;

  if (fs.existsSync(reportPath)) {
    try {
      const rawReport = fs.readFileSync(reportPath, 'utf-8');
      if (rawReport.trim().length > 0) {
        const parsed = extractJson<Partial<RefereeReport>>(rawReport);
        report = normalizeRefereeReport(
          parsed,
          fs.statSync(reportPath).mtime.toISOString(),
          meta.rubric
        );
        if (meta.status !== 'promoted' && meta.status !== 'judged') {
          meta.status = 'judged';
          metaDirty = true;
        }
      }
    } catch (err) {
      reportError = err instanceof Error ? err.message : 'referee_report.json 格式无效';
    }
  }

  // 6. Check dispatch/promote_<slotId>_memory.md for externally refined Few-Shot memory
  if (meta.promotedSlotId && meta.promotedEmployeeId) {
    const memPath = path.join(taskDir, 'dispatch', `promote_${meta.promotedSlotId}_memory.md`);
    if (fs.existsSync(memPath)) {
      const refinedText = fs.readFileSync(memPath, 'utf-8').replace(/^\uFEFF/, '').trim();
      if (refinedText.length > 0) {
        const roster = readRoster();
        const emp = roster.employees.find((e) => e.id === meta.promotedEmployeeId);
        if (emp) {
          const targetMem = [...emp.memories].reverse().find((m) => m.sourceTaskId === taskId);
          if (targetMem && (targetMem.pendingRefine || targetMem.lesson !== refinedText.slice(0, 120))) {
            targetMem.lesson = refinedText.slice(0, 120);
            targetMem.pendingRefine = false;
            writeRoster(roster);
          }
        }
      }
    }
  }

  // 7. Read final_merged.md
  const finalMergedPath = path.join(taskDir, 'final_merged.md');
  const finalMerged = fs.existsSync(finalMergedPath) ? fs.readFileSync(finalMergedPath, 'utf-8') : null;
  if (finalMerged && finalMerged.trim().length > 0 && meta.status !== 'promoted') {
    meta.status = 'promoted';
    metaDirty = true;
  }

  // 8. Scan dispatch/*.md
  const dispatchDir = path.join(taskDir, 'dispatch');
  const dispatchFiles: DispatchFileInfo[] = listMarkdownFiles(dispatchDir).map((filename) => {
    const abs = path.join(dispatchDir, filename);
    const stat = fs.statSync(abs);
    return {
      filename,
      relativePath: `dispatch/${filename}`,
      absolutePath: abs.replace(/\\/g, '/'),
      category: categorizeDispatchFile(filename),
      content: fs.readFileSync(abs, 'utf-8'),
      updatedAt: stat.mtime.toISOString(),
    };
  });

  if (metaDirty) {
    saveTaskMeta(taskId, meta);
  }

  // 9. Build copyable universal Agent dispatch commands
  const bySlot: Record<string, string> = {};
  for (const slot of meta.slots) {
    bySlot[slot.slotId] = buildSingleSlotDispatchCommand(taskDir, slot);
  }

  const handoffByFile: Record<string, string> = {};
  for (const record of meta.firedHistory) {
    if (fs.existsSync(path.join(taskDir, record.handoffDispatchFile))) {
      const replacement = meta.slots.find((s) => s.slotId === record.slotId);
      handoffByFile[record.handoffFile] = buildHandoffDispatchCommand(taskDir, record, replacement);
    }
  }

  const judgePromptAbs = path.join(taskDir, 'dispatch', 'referee_judge_prompt.md').replace(/\\/g, '/');
  const reportTargetAbs = path.join(taskDir, 'referee_report.json').replace(/\\/g, '/');
  const judgeCmd = fs.existsSync(path.join(taskDir, 'dispatch', 'referee_judge_prompt.md'))
    ? [
        `【FateOps · 通用 Agent 客观裁判盲审指令】`,
        `请读取以下盲审裁判包，严格执行 Pass/Fail 验收并生成共识点与分歧矩阵：`,
        `- 读取: ${judgePromptAbs}`,
        `- 写入合法 JSON（不要 Markdown 解释文字，直接输出 JSON 对象）至: ${reportTargetAbs}`,
      ].join('\n')
    : null;

  const rubricPromptAbs = path.join(taskDir, 'dispatch', 'rubric_prompt.md').replace(/\\/g, '/');
  const rubricJsonAbs = path.join(taskDir, 'dispatch', 'rubric.json').replace(/\\/g, '/');
  const rubricCmd = fs.existsSync(path.join(taskDir, 'dispatch', 'rubric_prompt.md'))
    ? [
        `【FateOps · 通用 Agent 客观裁判 Rubric 精炼指令】`,
        `请读取以下提示词文件并生成 3-5 条硬性 Pass/Fail 验收清单：`,
        `- 读取: ${rubricPromptAbs}`,
        `- 写入合法 JSON（不要 Markdown 代码块包裹）至: ${rubricJsonAbs}`,
      ].join('\n')
    : null;

  const promoteCmd =
    meta.promoteDispatchFile && fs.existsSync(path.join(taskDir, meta.promoteDispatchFile))
      ? buildPromoteDispatchCommand(taskDir, meta.promoteDispatchFile, meta.promotedSlotId)
      : null;

  const dispatchCommands: DispatchCommands = {
    allSlots: buildAgentsDispatchCommand(taskDir, meta.slots, false),
    pendingSlots: buildAgentsDispatchCommand(taskDir, meta.slots, true),
    bySlot,
    judge: judgeCmd,
    rubric: rubricCmd,
    handoffByFile,
    promote: promoteCmd,
  };

  return {
    meta,
    briefContent,
    slotOutputs,
    handoffs,
    dispatchFiles,
    report,
    reportError,
    finalMerged,
    dispatchCommands,
    taskDir: taskDir.replace(/\\/g, '/'),
    syncedAt: new Date().toISOString(),
  };
}

export function listTasks(): TaskSummary[] {
  if (!fs.existsSync(WORKSPACES_DIR)) return [];
  const entries = fs
    .readdirSync(WORKSPACES_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
    .map((d) => d.name)
    .sort((a, b) => {
      if (a === 'task_000_demo') return 1;
      if (b === 'task_000_demo') return -1;
      return b.localeCompare(a);
    });

  const summaries: TaskSummary[] = [];
  for (const id of entries) {
    try {
      const detail = syncTaskFromDisk(id);
      summaries.push({
        id: detail.meta.id,
        title: detail.meta.title,
        mode: detail.meta.mode ?? 'race',
        status: detail.meta.status,
        slotCount: detail.meta.slotCount,
        activeSlots: detail.meta.slots.length,
        completedSlots: detail.meta.slots.filter((s) => s.status === 'completed').length,
        presetName: detail.meta.presetName,
        hasReport: Boolean(detail.report),
        hasFinalMerged: Boolean(detail.finalMerged),
        createdAt: detail.meta.createdAt,
        updatedAt: detail.meta.updatedAt,
      });
    } catch {
      // Skip invalid directories
    }
  }
  return summaries;
}

// --- v0.3b Orca Coordinator DAG Storage & Concurrency Helpers ---

const planLocks = new Map<string, Promise<unknown>>();

export async function withPlanLock<T>(taskId: string, fn: () => Promise<T>): Promise<T> {
  const key = sanitizeTaskId(taskId);
  const prev = planLocks.get(key) ?? Promise.resolve();
  let releaseCurrent!: () => void;
  const current = new Promise<void>((resolve) => {
    releaseCurrent = resolve;
  });
  const tail = prev.then(() => current, () => current);
  planLocks.set(key, tail);

  await prev.catch(() => {});
  try {
    return await fn();
  } finally {
    releaseCurrent();
    if (planLocks.get(key) === tail) {
      planLocks.delete(key);
    }
  }
}

export async function writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
  await fsp.mkdir(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  const payload = `${JSON.stringify(data, null, 2)}
`;
  await fsp.writeFile(tmpPath, payload, 'utf-8');
  try {
    await fsp.rename(tmpPath, filePath);
  } catch (err) {
    // Windows fallback when destination is momentarily locked
    await fsp.copyFile(tmpPath, filePath).catch(() => {
      throw err;
    });
    await fsp.rm(tmpPath, { force: true }).catch(() => {});
  }
}

export function resolveTaskDir(taskId: string, workspacesRoot: string = WORKSPACES_DIR): string {
  return path.join(workspacesRoot, sanitizeTaskId(taskId));
}

export function sanitizeSubtaskId(subtaskId: string): string {
  if (!/^[a-zA-Z0-9_-]+$/.test(subtaskId)) {
    throw new Error(`非法的子任务 ID：${subtaskId}`);
  }
  return subtaskId;
}

export function getPlanPath(taskId: string, workspacesRoot: string = WORKSPACES_DIR): string {
  return path.join(resolveTaskDir(taskId, workspacesRoot), 'plan.json');
}

export function getSubtaskDir(
  taskId: string,
  subtaskId: string,
  workspacesRoot: string = WORKSPACES_DIR
): string {
  return path.join(
    resolveTaskDir(taskId, workspacesRoot),
    'subtasks',
    sanitizeSubtaskId(subtaskId)
  );
}

export function readOrchestrationPlan(
  taskId: string,
  workspacesRoot: string = WORKSPACES_DIR
): OrchestrationPlan | null {
  const planPath = getPlanPath(taskId, workspacesRoot);
  if (!fs.existsSync(planPath)) return null;
  return readJsonFile<OrchestrationPlan>(planPath);
}

export async function saveOrchestrationPlan(
  taskId: string,
  plan: OrchestrationPlan,
  workspacesRoot: string = WORKSPACES_DIR
): Promise<void> {
  plan.updatedAt = new Date().toISOString();
  await writeJsonAtomic(getPlanPath(taskId, workspacesRoot), plan);
}

export function readSubtaskTextFile(
  taskId: string,
  subtaskId: string,
  filename: 'output.md' | 'summary.md' | 'handoff.md',
  workspacesRoot: string = WORKSPACES_DIR
): string | null {
  const filePath = path.join(getSubtaskDir(taskId, subtaskId, workspacesRoot), filename);
  if (!fs.existsSync(filePath)) return null;
  return fs.readFileSync(filePath, 'utf-8');
}

export async function writeSubtaskTextFile(
  taskId: string,
  subtaskId: string,
  filename: 'output.md' | 'summary.md' | 'handoff.md',
  content: string,
  workspacesRoot: string = WORKSPACES_DIR
): Promise<string> {
  const filePath = path.join(getSubtaskDir(taskId, subtaskId, workspacesRoot), filename);
  await fsp.mkdir(path.dirname(filePath), { recursive: true });
  await fsp.writeFile(filePath, content, 'utf-8');
  return filePath;
}

export function readSubtaskFeedback(
  taskId: string,
  subtaskId: string,
  workspacesRoot: string = WORKSPACES_DIR
): SubtaskFeedback[] {
  const filePath = path.join(getSubtaskDir(taskId, subtaskId, workspacesRoot), 'feedback.json');
  if (!fs.existsSync(filePath)) return [];
  try {
    const data = readJsonFile<SubtaskFeedback[]>(filePath);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function writeSubtaskFeedback(
  taskId: string,
  subtaskId: string,
  items: SubtaskFeedback[],
  workspacesRoot: string = WORKSPACES_DIR
): Promise<void> {
  const filePath = path.join(getSubtaskDir(taskId, subtaskId, workspacesRoot), 'feedback.json');
  await writeJsonAtomic(filePath, items);
}

export function readFinalOutput(
  taskId: string,
  workspacesRoot: string = WORKSPACES_DIR
): string | null {
  const filePath = path.join(resolveTaskDir(taskId, workspacesRoot), 'final_output.md');
  if (!fs.existsSync(filePath)) return null;
  return fs.readFileSync(filePath, 'utf-8');
}

export async function writeFinalOutput(
  taskId: string,
  content: string,
  workspacesRoot: string = WORKSPACES_DIR
): Promise<string> {
  const filePath = path.join(resolveTaskDir(taskId, workspacesRoot), 'final_output.md');
  await fsp.mkdir(path.dirname(filePath), { recursive: true });
  await fsp.writeFile(filePath, content, 'utf-8');
  return filePath;
}
