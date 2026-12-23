import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { writePromoteMemoryDispatch } from '@/lib/bridge-engine';
import {
  ensureTaskMeta,
  getTaskDir,
  readRoster,
  saveTaskMeta,
  syncTaskFromDisk,
  writeRoster,
} from '@/lib/fs-store';
import { isByokConfigured } from '@/lib/llm-client';
import { buildLocalFallbackMemory, distillStarUpMemoryByok } from '@/lib/referee-engine';
import type { EmployeeMemory, RosterEmployee } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as {
      slotId?: string;
      customContent?: string;
    };

    const slotId = (body.slotId ?? '').trim();
    if (!slotId) {
      return NextResponse.json({ error: '缺少参数 slotId' }, { status: 400 });
    }

    const taskDir = getTaskDir(id);
    const meta = ensureTaskMeta(id);
    const currentDetail = syncTaskFromDisk(id);

    const slotIndex = meta.slots.findIndex((s) => s.slotId === slotId);
    if (slotIndex === -1) {
      return NextResponse.json({ error: `未找到工位：${slotId}` }, { status: 404 });
    }

    const slot = meta.slots[slotIndex];
    const winningOutput = (body.customContent ?? currentDetail.slotOutputs[slotId] ?? '').trim();
    if (!winningOutput) {
      return NextResponse.json({ error: '该工位尚未产出内容，无法采纳并升星。' }, { status: 400 });
    }

    // 1. Write final_merged.md
    const finalContent = `# 最终采纳方案 — ${meta.title}

> **获胜工位**：\`${slot.slotId}\` · \`${slot.codename}\`  
> **任务 ID**：\`${id}\`  
> **采纳时间**：${new Date().toISOString()}

---

${winningOutput}
`;
    fs.writeFileSync(path.join(taskDir, 'final_merged.md'), finalContent, 'utf-8');

    // 2. Distill Few-Shot memory (BYOK or local fallback + App-Bridge refinement prompt)
    const evalItem = currentDetail.report?.evaluations.find((e) => e.slotId === slotId);
    const standoutInsight = evalItem?.standoutInsight;
    const useByok = isByokConfigured();

    const lesson = useByok
      ? await distillStarUpMemoryByok(meta.title, winningOutput, standoutInsight)
      : buildLocalFallbackMemory(winningOutput, standoutInsight);

    const { dispatchFile, dispatchCommand } = writePromoteMemoryDispatch({
      taskDir,
      taskId: id,
      slot,
      taskTitle: meta.title,
      winningOutput,
      standoutInsight,
    });

    const memory: EmployeeMemory = {
      taskTitle: meta.title,
      lesson,
      earnedAt: new Date().toISOString(),
      sourceTaskId: id,
      pendingRefine: !useByok,
    };

    // 3. Persist/Promote in roster/employees.json
    const roster = readRoster();
    let employee: RosterEmployee | undefined = roster.employees.find(
      (e) => e.id === slot.employeeId
    );

    if (employee) {
      employee.stars = Math.min(5, employee.stars + 1);
      employee.wins += 1;
      employee.tasksCompleted += 1;
      employee.modelTier = employee.stars >= 3 ? 'strong' : 'default';
      employee.memories.push(memory);
    } else {
      const nextStars = Math.min(5, Math.max(2, slot.stars + 1));
      employee = {
        id: slot.employeeId,
        codename: slot.codename,
        mbti: slot.mbti,
        astrology: slot.astrology,
        bloodType: slot.bloodType,
        bazi: slot.bazi,
        rarity: slot.rarity ?? 'R',
        synergy: slot.synergy ?? null,
        stars: nextStars,
        wins: 1,
        tasksCompleted: 1,
        modelTier: nextStars >= 3 ? 'strong' : 'default',
        memories: [memory],
        createdAt: new Date().toISOString(),
      };
      roster.employees.unshift(employee);
    }

    writeRoster(roster);

    slot.stars = employee.stars;
    slot.isFromRoster = true;
    meta.slots[slotIndex] = slot;
    meta.status = 'promoted';
    meta.promotedSlotId = slotId;
    meta.promotedEmployeeId = employee.id;
    meta.promotedAt = new Date().toISOString();
    meta.promoteDispatchFile = dispatchFile;
    saveTaskMeta(id, meta);

    const detail = syncTaskFromDisk(id);
    return NextResponse.json({
      mode: useByok ? 'byok' : 'bridge',
      employee,
      memory,
      dispatchFile,
      dispatchCommand,
      roster,
      task: detail,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '采纳升星失败' },
      { status: 500 }
    );
  }
}
