import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { getAgentTwin } from '@/lib/agent-twins';
import { summarizeSubtask } from '@/lib/coordinator-engine';
import { markDownstreamStale, tickOrchestration } from '@/lib/dag-scheduler';
import {
  ensureTaskMeta,
  getSubtaskDir,
  readOrchestrationPlan,
  readSubtaskFeedback,
  readSubtaskTextFile,
  saveOrchestrationPlan,
  withPlanLock,
  writeSubtaskFeedback,
  writeSubtaskTextFile,
} from '@/lib/fs-store';
import { formatHandoffWithPreservedClaims } from '@/lib/referee-engine';

export const dynamic = 'force-dynamic';

type SubtaskAction = 'run' | 'approve' | 'revise' | 'fire' | 'rerun_stale' | 'assign_twin';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string; subtaskId: string }> }
) {
  try {
    const { id, subtaskId } = await context.params;
    ensureTaskMeta(id);

    const body = (await req.json().catch(() => ({}))) as {
      action?: SubtaskAction;
      comment?: string;
      reason?: string;
      preservedClaims?: string[];
      providerId?: string;
      suggestedMbti?: string;
      skillId?: string;
      twinId?: string;
    };

    const action = body.action;
    if (!action) {
      return NextResponse.json({ error: '缺少必填参数 action' }, { status: 400 });
    }

    if (action === 'assign_twin') {
      const updatedPlan = await withPlanLock(id, async () => {
        const plan = readOrchestrationPlan(id);
        if (!plan) throw new Error('尚未生成 plan.json');
        const node = plan.subtasks.find((s) => s.id === subtaskId);
        if (!node) throw new Error(`未找到子任务：${subtaskId}`);

        const nextTwinId = (body.twinId ?? '').trim();
        if (!nextTwinId) {
          node.twinId = undefined;
          node.twinName = undefined;
        } else {
          const twin = getAgentTwin(nextTwinId, { sanitizePublic: true });
          if (!twin) throw new Error(`未找到分身：${nextTwinId}`);
          node.twinId = twin.id;
          node.twinName = twin.name;
          if (twin.currentMbti) node.suggestedMbti = twin.currentMbti;
        }
        node.updatedAt = new Date().toISOString();
        await saveOrchestrationPlan(id, plan);
        return plan;
      });

      return NextResponse.json({
        action,
        plan: updatedPlan,
      });
    }

    if (action === 'run') {
      await withPlanLock(id, async () => {
        const plan = readOrchestrationPlan(id);
        if (!plan) throw new Error('尚未生成 plan.json');
        const node = plan.subtasks.find((s) => s.id === subtaskId);
        if (!node) throw new Error(`未找到子任务：${subtaskId}`);
        if (body.providerId !== undefined) node.providerId = body.providerId || undefined;
        if (body.twinId !== undefined) {
          const tid = body.twinId.trim();
          if (!tid) {
            node.twinId = undefined;
            node.twinName = undefined;
          } else {
            const twin = getAgentTwin(tid, { sanitizePublic: true });
            if (!twin) throw new Error(`未找到分身：${tid}`);
            node.twinId = twin.id;
            node.twinName = twin.name;
          }
        }
        if (node.status === 'failed') {
          node.status = 'queued';
          node.lastError = undefined;
          await saveOrchestrationPlan(id, plan);
        } else if (body.providerId !== undefined || body.twinId !== undefined) {
          await saveOrchestrationPlan(id, plan);
        }
      });

      const tickResult = await tickOrchestration(id, { onlySubtaskId: subtaskId });
      return NextResponse.json({
        action,
        ...tickResult,
        output: readSubtaskTextFile(id, subtaskId, 'output.md'),
      });
    }

    if (action === 'approve') {
      const output = readSubtaskTextFile(id, subtaskId, 'output.md') ?? '';
      let summary = '';

      const updatedPlan = await withPlanLock(id, async () => {
        const plan = readOrchestrationPlan(id);
        if (!plan) throw new Error('尚未生成 plan.json');
        const node = plan.subtasks.find((s) => s.id === subtaskId);
        if (!node) throw new Error(`未找到子任务：${subtaskId}`);

        summary = await summarizeSubtask(node, output);
        await writeSubtaskTextFile(id, subtaskId, 'summary.md', `${summary}\n`);

        const fb = readSubtaskFeedback(id, subtaskId).map((item) => ({
          ...item,
          resolved: true,
        }));
        if (fb.length > 0) {
          await writeSubtaskFeedback(id, subtaskId, fb);
        }

        node.status = 'done';
        node.lastError = undefined;
        node.updatedAt = new Date().toISOString();
        await saveOrchestrationPlan(id, plan);
        return plan;
      });

      return NextResponse.json({
        action,
        plan: updatedPlan,
        summary,
      });
    }

    if (action === 'revise') {
      const comment = (body.comment ?? '').trim();
      if (!comment) {
        return NextResponse.json({ error: '请填写修订意见 comment' }, { status: 400 });
      }

      let staleMarked: string[] = [];
      const updatedPlan = await withPlanLock(id, async () => {
        const plan = readOrchestrationPlan(id);
        if (!plan) throw new Error('尚未生成 plan.json');
        const node = plan.subtasks.find((s) => s.id === subtaskId);
        if (!node) throw new Error(`未找到子任务：${subtaskId}`);

        const wasDone = node.status === 'done';
        const history = readSubtaskFeedback(id, subtaskId);
        history.push({
          id: `fb_${crypto.randomBytes(3).toString('hex')}`,
          comment,
          createdAt: new Date().toISOString(),
          resolved: false,
        });
        await writeSubtaskFeedback(id, subtaskId, history);

        node.revisionCount = (node.revisionCount || 0) + 1;
        node.status = 'revise_requested';
        node.updatedAt = new Date().toISOString();

        if (wasDone) {
          staleMarked = markDownstreamStale(plan, subtaskId);
        }
        await saveOrchestrationPlan(id, plan);
        return plan;
      });

      return NextResponse.json({
        action,
        plan: updatedPlan,
        staleMarked,
      });
    }

    if (action === 'fire') {
      const reason = (body.reason ?? '').trim() || '未通过子任务验收红线，裁员重派。';
      let staleMarked: string[] = [];
      let handoffText = '';

      const updatedPlan = await withPlanLock(id, async () => {
        const plan = readOrchestrationPlan(id);
        if (!plan) throw new Error('尚未生成 plan.json');
        const node = plan.subtasks.find((s) => s.id === subtaskId);
        if (!node) throw new Error(`未找到子任务：${subtaskId}`);

        const wasDone = node.status === 'done';
        const priorOutput = readSubtaskTextFile(id, subtaskId, 'output.md');
        if (priorOutput) {
          const archivePath = path.join(
            getSubtaskDir(id, subtaskId),
            `archive_attempt_${node.attempt}.md`
          );
          await fsp.mkdir(path.dirname(archivePath), { recursive: true });
          await fsp.writeFile(archivePath, priorOutput, 'utf-8');
          const outputPath = path.join(getSubtaskDir(id, subtaskId), 'output.md');
          if (fs.existsSync(outputPath)) {
            await fsp.rm(outputPath, { force: true });
          }
        }

        const preserved = Array.isArray(body.preservedClaims)
          ? body.preservedClaims.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
          : [];
        const pitfalls = `1. 第 ${node.attempt} 任代理在子任务 ${node.id}（${node.title}）上翻车。\n2. 裁员原因：${reason}\n3. 继任者须规避上述问题并逐条核对子任务 Rubric。`;
        handoffText = formatHandoffWithPreservedClaims(pitfalls, preserved);
        await writeSubtaskTextFile(id, subtaskId, 'handoff.md', `${handoffText}\n`);

        // Clear stale feedback context on fire
        await writeSubtaskFeedback(id, subtaskId, []);

        node.attempt = (node.attempt || 1) + 1;
        node.revisionCount = 0;
        node.status = 'queued';
        node.lastError = undefined;
        if (body.providerId !== undefined) node.providerId = body.providerId || undefined;
        if (body.suggestedMbti) node.suggestedMbti = body.suggestedMbti.trim();
        if (body.skillId !== undefined) node.skillId = body.skillId || undefined;
        if (body.twinId !== undefined) {
          const tid = body.twinId.trim();
          if (!tid) {
            node.twinId = undefined;
            node.twinName = undefined;
          } else {
            const twin = getAgentTwin(tid, { sanitizePublic: true });
            if (!twin) throw new Error(`未找到分身：${tid}`);
            node.twinId = twin.id;
            node.twinName = twin.name;
          }
        }
        node.updatedAt = new Date().toISOString();

        if (wasDone) {
          staleMarked = markDownstreamStale(plan, subtaskId);
        }
        await saveOrchestrationPlan(id, plan);
        return plan;
      });

      return NextResponse.json({
        action,
        plan: updatedPlan,
        handoff: handoffText,
        staleMarked,
      });
    }

    if (action === 'rerun_stale') {
      const updatedPlan = await withPlanLock(id, async () => {
        const plan = readOrchestrationPlan(id);
        if (!plan) throw new Error('尚未生成 plan.json');
        const node = plan.subtasks.find((s) => s.id === subtaskId);
        if (!node) throw new Error(`未找到子任务：${subtaskId}`);
        node.status = 'queued';
        node.lastError = undefined;
        node.updatedAt = new Date().toISOString();
        await saveOrchestrationPlan(id, plan);
        return plan;
      });

      return NextResponse.json({
        action,
        plan: updatedPlan,
      });
    }

    return NextResponse.json({ error: `不支持的 action：${String(action)}` }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '子任务操作失败' },
      { status: 400 }
    );
  }
}
