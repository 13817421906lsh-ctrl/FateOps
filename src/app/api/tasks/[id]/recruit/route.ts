import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { buildAgentsDispatchCommand, writeSlotDispatchFiles } from '@/lib/bridge-engine';
import {
  assignRosterEmployeeToSlot,
  rerollSlotMetaphysics,
  rollBlindBoxEmployee,
} from '@/lib/gacha-engine';
import {
  ensureTaskMeta,
  getTaskDir,
  readRoster,
  readTraitsDb,
  saveTaskMeta,
  scanSkillRoster,
  syncTaskFromDisk,
} from '@/lib/fs-store';
import { resolveProviderConfig } from '@/lib/providers-store';
import type { AgentSlot } from '@/lib/types';

export const dynamic = 'force-dynamic';

interface SlotConfigInput {
  slotId?: string;
  mode?: 'random' | 'lock' | 'roster';
  mbti?: string;
  employeeId?: string;
  providerId?: string;
}

function applyProviderBinding(slot: AgentSlot, providerId?: string): AgentSlot {
  if (!providerId || providerId === 'bridge') {
    return {
      ...slot,
      executionMode: 'bridge',
      providerId: undefined,
      providerLabel: undefined,
    };
  }
  const resolved = resolveProviderConfig(providerId, false);
  if (!resolved) {
    return {
      ...slot,
      executionMode: 'bridge',
      providerId: undefined,
      providerLabel: undefined,
    };
  }
  return {
    ...slot,
    executionMode: 'provider',
    providerId: resolved.id,
    providerLabel: `${resolved.name} · ${resolved.model}`,
  };
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json().catch(() => ({}))) as {
      slotCount?: number;
      singleSignMode?: boolean;
      rerollSlotId?: string;
      updateProviderSlotId?: string;
      providerId?: string;
      slots?: SlotConfigInput[];
    };

    const taskDir = getTaskDir(id);
    const meta = ensureTaskMeta(id);
    const traits = readTraitsDb();
    const roster = readRoster();
    const currentDetail = syncTaskFromDisk(id);

    // Quick per-slot execution provider switch (App-Bridge <-> any BYOM Provider)
    if (body.updateProviderSlotId) {
      const slotIndex = meta.slots.findIndex((s) => s.slotId === body.updateProviderSlotId);
      if (slotIndex === -1) {
        return NextResponse.json({ error: `未找到工位：${body.updateProviderSlotId}` }, { status: 404 });
      }
      meta.slots[slotIndex] = applyProviderBinding(meta.slots[slotIndex], body.providerId);
      saveTaskMeta(id, meta);
      const detail = syncTaskFromDisk(id);
      return NextResponse.json({
        updatedSlot: meta.slots[slotIndex],
        dispatchCommand: buildAgentsDispatchCommand(taskDir, detail.meta.slots, false),
        task: detail,
      });
    }

    // Single-slot metaphysics reroll: keep MBTI and other slots intact, refresh only that slot's dispatch prompt
    if (body.rerollSlotId) {
      const slotIndex = meta.slots.findIndex((s) => s.slotId === body.rerollSlotId);
      if (slotIndex === -1) {
        return NextResponse.json({ error: `未找到工位：${body.rerollSlotId}` }, { status: 404 });
      }

      const prev = meta.slots[slotIndex];
      const rerolled = rerollSlotMetaphysics(
        prev,
        traits,
        Boolean(body.singleSignMode)
      );
      rerolled.skillId = prev.skillId;
      rerolled.skillAlias = prev.skillAlias;
      rerolled.skillDisplayName = prev.skillDisplayName;
      meta.slots[slotIndex] = rerolled;
      saveTaskMeta(id, meta);

      const writtenFiles = writeSlotDispatchFiles({
        taskDir,
        taskId: id,
        meta,
        traits,
        rosterEmployees: roster.employees,
        briefContent: currentDetail.briefContent,
        handoffs: currentDetail.handoffs,
        onlySlotId: rerolled.slotId,
      });

      const detail = syncTaskFromDisk(id);
      const dispatchCommand = buildAgentsDispatchCommand(taskDir, detail.meta.slots, false);
      return NextResponse.json({
        rerolledSlot: rerolled,
        writtenDispatchFiles: writtenFiles,
        dispatchCommand,
        task: detail,
      });
    }

    const requestedCount = Math.max(
      2,
      Math.min(4, Number(body.slotCount ?? (body.slots?.length || meta.slotCount || 3)))
    );

    const usedMbtis = new Set<string>();
    const newSlots: AgentSlot[] = [];

    // Pre-reserve locked and roster MBTIs so random slots don't collide
    const configs: SlotConfigInput[] = Array.from({ length: requestedCount }, (_, idx) => {
      const incoming = body.slots?.[idx];
      return {
        slotId: incoming?.slotId || `slot_${idx + 1}`,
        mode: incoming?.mode || 'lock',
        mbti: incoming?.mbti,
        employeeId: incoming?.employeeId,
        providerId: incoming?.providerId,
      };
    });

    for (const cfg of configs) {
      if (cfg.mode === 'roster' && cfg.employeeId) {
        const emp = roster.employees.find((e) => e.id === cfg.employeeId);
        if (emp) usedMbtis.add(emp.mbti);
      } else if (cfg.mode === 'lock' && cfg.mbti && traits.mbti[cfg.mbti]) {
        usedMbtis.add(cfg.mbti);
      }
    }

    // Clear previous dispatch/slot_* and agents/slot_* outputs only when doing a full recruit
    const agentsDir = path.join(taskDir, 'agents');
    fs.mkdirSync(agentsDir, { recursive: true });
    for (const old of fs.readdirSync(agentsDir)) {
      if (old.endsWith('.md')) {
        fs.unlinkSync(path.join(agentsDir, old));
      }
    }
    const dispatchDir = path.join(taskDir, 'dispatch');
    fs.mkdirSync(dispatchDir, { recursive: true });
    for (const old of fs.readdirSync(dispatchDir)) {
      if (old.startsWith('slot_') && old.endsWith('_prompt.md')) {
        fs.unlinkSync(path.join(dispatchDir, old));
      }
    }

    for (const cfg of configs) {
      const slotId = cfg.slotId!;
      if (cfg.mode === 'roster' && cfg.employeeId) {
        const emp = roster.employees.find((e) => e.id === cfg.employeeId);
        if (emp) {
          newSlots.push(applyProviderBinding(assignRosterEmployeeToSlot(slotId, emp, traits), cfg.providerId));
          continue;
        }
      }

      const locked = cfg.mode === 'lock' && cfg.mbti ? cfg.mbti : undefined;
      const rolled = rollBlindBoxEmployee(
        slotId,
        traits,
        usedMbtis,
        locked,
        Boolean(body.singleSignMode)
      );
      usedMbtis.add(rolled.mbti);
      newSlots.push(applyProviderBinding(rolled, cfg.providerId));
    }

    meta.slotCount = requestedCount;
    meta.slots = newSlots;
    if (meta.skillIds && meta.skillIds.length > 0) {
      const bundles = scanSkillRoster();
      meta.skillIds.forEach((skillId, i) => {
        const b = bundles.find((x) => x.id === skillId);
        if (b && newSlots[i]) {
          newSlots[i].skillId = b.id;
          newSlots[i].skillAlias = b.anonymousAlias;
          newSlots[i].skillDisplayName = b.displayName;
        }
      });
    }
    meta.status = 'recruited';
    meta.promotedSlotId = undefined;
    meta.promotedEmployeeId = undefined;
    meta.promotedAt = undefined;
    saveTaskMeta(id, meta);

    // Always compile full self-contained dispatch prompts into workspaces/<id>/dispatch/
    const writtenFiles = writeSlotDispatchFiles({
      taskDir,
      taskId: id,
      meta,
      traits,
      rosterEmployees: roster.employees,
      briefContent: currentDetail.briefContent,
      handoffs: currentDetail.handoffs,
    });

    const detail = syncTaskFromDisk(id);
    const dispatchCommand = buildAgentsDispatchCommand(taskDir, detail.meta.slots, false);

    return NextResponse.json({
      writtenDispatchFiles: writtenFiles,
      dispatchCommand,
      task: detail,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '工位招募失败' },
      { status: 500 }
    );
  }
}
