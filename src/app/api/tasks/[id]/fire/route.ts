import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { writeFireHandoffDispatch, writeSlotDispatchFiles } from '@/lib/bridge-engine';
import { assembleAgentSystemPrompt, rollBlindBoxEmployee } from '@/lib/gacha-engine';
import {
  ensureTaskMeta,
  getTaskDir,
  readRoster,
  readTraitsDb,
  saveTaskMeta,
  syncTaskFromDisk,
} from '@/lib/fs-store';
import { chatCompletion, isByokConfigured } from '@/lib/llm-client';
import { buildLocalFallbackHandoff, derivePreservedClaims, distillFireHandoffByok, formatHandoffWithPreservedClaims } from '@/lib/referee-engine';
import type { FiredRecord } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as {
      slotId?: string;
      reason?: string;
      useLocalFallback?: boolean;
      autoRun?: boolean;
      replacementMbti?: string;
    };

    const slotId = (body.slotId ?? '').trim();
    if (!slotId) {
      return NextResponse.json({ error: '缺少参数 slotId' }, { status: 400 });
    }

    const reason = (body.reason ?? '').trim() || '未满足客观裁判验收标准，触发盲盒重抽。';
    const taskDir = getTaskDir(id);
    const meta = ensureTaskMeta(id);
    const currentDetail = syncTaskFromDisk(id);

    const slotIndex = meta.slots.findIndex((s) => s.slotId === slotId);
    if (slotIndex === -1) {
      return NextResponse.json({ error: `未找到工位：${slotId}` }, { status: 404 });
    }

    const firedSlot = meta.slots[slotIndex];
    const firedOutput = currentDetail.slotOutputs[slotId] ?? '';
    const preservedClaims = derivePreservedClaims(currentDetail.report, slotId);
    const fireNum = String(meta.firedHistory.length + 1).padStart(2, '0');
    const handoffFile = `handoffs/fired_${fireNum}_${firedSlot.mbti}.md`;
    const handoffDispatchFile = `dispatch/handoff_fired_${fireNum}_${firedSlot.mbti}_prompt.md`;

    const firedRecord: FiredRecord = {
      slotId: firedSlot.slotId,
      employeeId: firedSlot.employeeId,
      codename: firedSlot.codename,
      mbti: firedSlot.mbti,
      reason,
      handoffFile,
      handoffDispatchFile,
      handoffReady: false,
      firedAt: new Date().toISOString(),
    };

    // Write Phase 3A handoff content if BYOK or explicit local fallback requested
    const useByok = isByokConfigured();
    if (useByok) {
      const handoffText = await distillFireHandoffByok(
        currentDetail.briefContent,
        firedOutput,
        reason,
        firedSlot.codename,
        preservedClaims
      );
      const absHandoff = path.join(taskDir, handoffFile);
      fs.mkdirSync(path.dirname(absHandoff), { recursive: true });
      fs.writeFileSync(absHandoff, `${formatHandoffWithPreservedClaims(handoffText, preservedClaims)}\n`, 'utf-8');
      firedRecord.handoffReady = true;
    } else if (body.useLocalFallback) {
      const fallback = buildLocalFallbackHandoff(firedSlot.codename, reason);
      const absHandoff = path.join(taskDir, handoffFile);
      fs.mkdirSync(path.dirname(absHandoff), { recursive: true });
      fs.writeFileSync(absHandoff, `${formatHandoffWithPreservedClaims(fallback, preservedClaims)}\n`, 'utf-8');
      firedRecord.handoffReady = true;
    }

    // Remove fired agent's isolated output & previous dispatch prompt
    const oldOutAbs = path.join(taskDir, firedSlot.outputFile);
    if (fs.existsSync(oldOutAbs)) fs.unlinkSync(oldOutAbs);
    const oldDispatchAbs = path.join(taskDir, firedSlot.dispatchFile);
    if (fs.existsSync(oldDispatchAbs)) fs.unlinkSync(oldDispatchAbs);

    // Roll a fresh replacement blind-box employee avoiding active + fired MBTI
    const traits = readTraitsDb();
    const excludeMbtis = new Set<string>(
      meta.slots.filter((s) => s.slotId !== slotId).map((s) => s.mbti)
    );
    excludeMbtis.add(firedSlot.mbti);

    const lockedReplacementMbti =
      body.replacementMbti && traits.mbti[body.replacementMbti]
        ? body.replacementMbti
        : undefined;

    const replacementSlot = rollBlindBoxEmployee(
      slotId,
      traits,
      excludeMbtis,
      lockedReplacementMbti
    );
    replacementSlot.status = 'dispatched';

    meta.firedHistory.push(firedRecord);
    meta.slots[slotIndex] = replacementSlot;
    if (meta.status === 'judged' || meta.status === 'completed') {
      meta.status = 'dispatched';
    }
    saveTaskMeta(id, meta);

    // Refresh handoffs list after potential handoff write
    const postHandoffDetail = syncTaskFromDisk(id);
    const roster = readRoster();

    // Generate dispatch prompt for the fresh replacement slot (injecting all landed handoffs)
    writeSlotDispatchFiles({
      taskDir,
      taskId: id,
      meta,
      traits,
      rosterEmployees: roster.employees,
      briefContent: postHandoffDetail.briefContent,
      handoffs: postHandoffDetail.handoffs,
      onlySlotId: replacementSlot.slotId,
    });

    // Generate dispatch/handoff_fired_XX_MBTI_prompt.md + combined dispatch command
    const { dispatchCommand } = writeFireHandoffDispatch({
      taskDir,
      taskId: id,
      firedRecord,
      briefContent: postHandoffDetail.briefContent,
      firedOutput,
      replacementSlot,
      preservedClaims,
    });

    // Optional immediate re-run in BYOK mode
    if (useByok && body.autoRun) {
      const systemPrompt = assembleAgentSystemPrompt(
        replacementSlot,
        traits,
        [],
        postHandoffDetail.handoffs.map((h) => ({ filename: h.filename, content: h.content }))
      );
      const completion = await chatCompletion({
        systemPrompt,
        userPrompt: postHandoffDetail.briefContent,
        modelTier: 'default',
        temperature: replacementSlot.effectiveTemperature,
        maxTokens: 2200,
      });
      const outPath = path.join(taskDir, replacementSlot.outputFile);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, `${completion.content}\n`, 'utf-8');
      replacementSlot.status = 'completed';
      replacementSlot.tokenUsage = completion.tokenUsage;
      replacementSlot.updatedAt = new Date().toISOString();
      meta.slots[slotIndex] = replacementSlot;
      saveTaskMeta(id, meta);
    }

    const detail = syncTaskFromDisk(id);
    return NextResponse.json({
      mode: useByok ? 'byok' : 'bridge',
      fired: firedRecord,
      replacement: replacementSlot,
      dispatchCommand,
      task: detail,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '裁员重抽失败' },
      { status: 500 }
    );
  }
}
