import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { writeRefereeJudgeDispatch } from '@/lib/bridge-engine';
import { ensureTaskMeta, getTaskDir, saveTaskMeta, scanSkillRoster, anonymizeSkillText, syncTaskFromDisk } from '@/lib/fs-store';
import { isByokConfigured } from '@/lib/llm-client';
import { runBlindJudgeByok } from '@/lib/referee-engine';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json().catch(() => ({}))) as { mode?: 'bridge' | 'byok' };

    const taskDir = getTaskDir(id);
    const meta = ensureTaskMeta(id);
    const currentDetail = syncTaskFromDisk(id);

    const completedCount = Object.keys(currentDetail.slotOutputs).length;
    if (completedCount === 0) {
      return NextResponse.json(
        { error: '当前尚无任何已落盘的工位方案（agents/*.md），请先完成派工。' },
        { status: 400 }
      );
    }

    let judgedOutputs = currentDetail.slotOutputs;
    if (meta.anonymizeForReferee) {
      const boundSkillIds = new Set<string>([
        ...(meta.skillIds ?? []),
        ...meta.slots.map((s) => s.skillId).filter((s): s is string => Boolean(s)),
      ]);
      const bundles = scanSkillRoster().filter((b) => boundSkillIds.has(b.id));
      if (bundles.length > 0) {
        judgedOutputs = {};
        for (const [sid, text] of Object.entries(currentDetail.slotOutputs)) {
          judgedOutputs[sid] = bundles.reduce((acc, b) => anonymizeSkillText(acc, b), text);
        }
      }
    }

    // Always write dispatch/referee_judge_prompt.md so App-Bridge stays in sync
    const { dispatchFile, dispatchCommand } = writeRefereeJudgeDispatch(
      taskDir,
      id,
      currentDetail.briefContent,
      judgedOutputs
    );

    meta.judgeDispatchFile = dispatchFile;
    saveTaskMeta(id, meta);

    const useByok = body.mode !== 'bridge' && isByokConfigured();

    if (!useByok) {
      const detail = syncTaskFromDisk(id);
      return NextResponse.json({
        mode: 'bridge',
        dispatchFile,
        dispatchCommand,
        task: detail,
      });
    }

    const report = await runBlindJudgeByok(currentDetail.briefContent, judgedOutputs, meta.rubric);
    fs.writeFileSync(
      path.join(taskDir, 'referee_report.json'),
      `${JSON.stringify(report, null, 2)}\n`,
      'utf-8'
    );

    meta.status = 'judged';
    saveTaskMeta(id, meta);

    const detail = syncTaskFromDisk(id);
    return NextResponse.json({
      mode: 'byok',
      report,
      dispatchFile,
      dispatchCommand,
      task: detail,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '客观裁判打分失败' },
      { status: 500 }
    );
  }
}
