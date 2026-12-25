import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { getAgentTwin } from '@/lib/agent-twins';
import { buildAgentsDispatchCommand, buildSkillSystemPrompt, writeSlotDispatchFiles } from '@/lib/bridge-engine';
import { assembleAgentSystemPrompt } from '@/lib/gacha-engine';
import { executeAgent, isByokConfigured, resolveModel } from '@/lib/llm-client';
import { executeTwinViaCoreOrUpstream } from '@/lib/marketplace-router';
import {
  ensureTaskMeta,
  getTaskDir,
  readRoster,
  readTraitsDb,
  saveTaskMeta,
  syncTaskFromDisk,
} from '@/lib/fs-store';
import { resolveProviderConfig } from '@/lib/providers-store';
import type { AgentProviderConfig } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json().catch(() => ({}))) as {
      mode?: 'bridge' | 'byok';
      onlySlotId?: string;
    };

    const taskDir = getTaskDir(id);
    const meta = ensureTaskMeta(id);
    if (meta.slots.length === 0) {
      return NextResponse.json({ error: '请先招募分配工位后再派工' }, { status: 400 });
    }

    const traits = readTraitsDb();
    const roster = readRoster();
    const currentDetail = syncTaskFromDisk(id);

    // Ensure dispatch files are freshly generated before running in either mode
    writeSlotDispatchFiles({
      taskDir,
      taskId: id,
      meta,
      traits,
      rosterEmployees: roster.employees,
      briefContent: currentDetail.briefContent,
      handoffs: currentDetail.handoffs,
      onlySlotId: body.onlySlotId,
    });

    const useByok = body.mode !== 'bridge' && isByokConfigured();

    // Default App-Bridge mode: zero error, mark uncompleted slots dispatched, return universal Agent command
    if (!useByok) {
      const targetSlots = body.onlySlotId
        ? meta.slots.filter((s) => s.slotId === body.onlySlotId)
        : meta.slots;

      for (const slot of targetSlots) {
        if (slot.status !== 'completed') {
          slot.status = 'dispatched';
        }
      }
      if (meta.status === 'created' || meta.status === 'recruited') {
        meta.status = 'dispatched';
      }
      saveTaskMeta(id, meta);

      const detail = syncTaskFromDisk(id);
      const dispatchCommand = buildAgentsDispatchCommand(taskDir, targetSlots, true);
      return NextResponse.json({
        mode: 'bridge',
        dispatchCommand,
        task: detail,
      });
    }

    // Orca-style mixed BYOM parallel execution via Promise.allSettled()
    const targetSlots = body.onlySlotId
      ? meta.slots.filter((s) => s.slotId === body.onlySlotId)
      : meta.slots;

    const anyExplicitProvider = targetSlots.some(
      (s) => s.executionMode === 'provider' && Boolean(s.providerId)
    );

    const apiSlots = anyExplicitProvider
      ? targetSlots.filter((s) => s.executionMode === 'provider' && Boolean(s.providerId))
      : targetSlots;
    const bridgeSlots = anyExplicitProvider
      ? targetSlots.filter((s) => s.executionMode !== 'provider' || !s.providerId)
      : [];

    for (const slot of apiSlots) {
      slot.status = 'running';
      slot.errorMessage = undefined;
    }
    for (const slot of bridgeSlots) {
      if (slot.status !== 'completed') slot.status = 'dispatched';
    }
    meta.status = 'running';
    saveTaskMeta(id, meta);

    fs.mkdirSync(path.join(taskDir, 'agents'), { recursive: true });

    const results = await Promise.allSettled(
      apiSlots.map(async (slot) => {
        if (slot.twinId) {
          const twin = getAgentTwin(slot.twinId, { sanitizePublic: false });
          if (twin) {
            const racePrompt = `${currentDetail.briefContent}\n\n请严格使用以下 4 个二级标题输出：\n## 1. 核心结论\n## 2. 支撑论据\n## 3. 最大风险\n## 4. 行动项`;
            const outcome = await executeTwinViaCoreOrUpstream(twin, racePrompt, 'zh');
            const outPath = path.join(taskDir, slot.outputFile);
            fs.mkdirSync(path.dirname(outPath), { recursive: true });
            fs.writeFileSync(outPath, `${outcome.content}\n`, 'utf-8');
            return {
              slotId: slot.slotId,
              providerLabel: `${twin.name} · ${outcome.adapterKind}`,
            };
          }
        }

        const emp = roster.employees.find((e) => e.id === slot.employeeId);
        const memories = emp?.memories ?? [];
        const handoffPairs = currentDetail.handoffs.map((h) => ({ filename: h.filename, content: h.content }));
        let systemPrompt = assembleAgentSystemPrompt(slot, traits, memories, handoffPairs);
        if (slot.skillId) {
          try {
            systemPrompt = buildSkillSystemPrompt(slot, handoffPairs, Boolean(meta.anonymizeForReferee));
          } catch {
            // fall back to gacha prompt
          }
        }

        const resolved = resolveProviderConfig(slot.providerId, false);
        if (!resolved) {
          throw new Error('尚未配置可用执行器，请在右上角 BYOM 抽屉中添加 API / CLI / Webhook。');
        }

        const modelTier = emp?.modelTier === 'strong' || slot.stars >= 3 ? 'strong' : 'default';
        let execConfig: AgentProviderConfig = resolved.config;
        if (execConfig.kind === 'openai_compatible') {
          const resolvedModel =
            modelTier === 'strong' && resolved.source === 'env'
              ? resolveModel('strong', slot.providerId)
              : execConfig.model;
          execConfig = {
            ...execConfig,
            model: resolvedModel,
            temperature: slot.effectiveTemperature,
          };
        }

        const runResult = await executeAgent(execConfig, {
          taskId: id,
          slotId: slot.slotId,
          systemPrompt,
          userPrompt: currentDetail.briefContent,
        });

        const outPath = path.join(taskDir, slot.outputFile);
        fs.mkdirSync(path.dirname(outPath), { recursive: true });
        fs.writeFileSync(outPath, `${runResult.content}\n`, 'utf-8');

        const providerLabel =
          execConfig.kind === 'openai_compatible'
            ? `${execConfig.name} · ${execConfig.model}`
            : execConfig.kind === 'local_cli'
              ? `${execConfig.name} · CLI(${execConfig.command})`
              : `${execConfig.name} · Webhook`;

        return {
          slotId: slot.slotId,
          providerLabel,
        };
      })
    );

    for (let i = 0; i < apiSlots.length; i++) {
      const slot = apiSlots[i];
      const settled = results[i];
      if (settled.status === 'fulfilled') {
        slot.status = 'completed';
        slot.providerLabel = settled.value.providerLabel;
        slot.updatedAt = new Date().toISOString();
        slot.errorMessage = undefined;
      } else {
        slot.status = 'error';
        slot.errorMessage =
          settled.reason instanceof Error ? settled.reason.message : String(settled.reason);
      }
    }

    const allDone = meta.slots.every((s) => s.status === 'completed');
    meta.status = allDone ? 'completed' : 'dispatched';
    saveTaskMeta(id, meta);

    const detail = syncTaskFromDisk(id);
    return NextResponse.json({
      mode: 'byok',
      apiSlotCount: apiSlots.length,
      bridgeSlotCount: bridgeSlots.length,
      dispatchCommand: buildAgentsDispatchCommand(taskDir, bridgeSlots.length > 0 ? bridgeSlots : targetSlots, true),
      task: detail,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '派工执行失败' },
      { status: 500 }
    );
  }
}
