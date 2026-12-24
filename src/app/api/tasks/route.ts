import { NextRequest, NextResponse } from 'next/server';
import { createTaskWorkspace, ensureTaskMeta, listTasks, readTraitsDb, saveTaskMeta, scanSkillRoster, syncTaskFromDisk } from '@/lib/fs-store';
import { generateRubric } from '@/lib/referee-engine';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const tasks = listTasks();
    return NextResponse.json({ tasks });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '获取任务列表失败' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      title?: string;
      briefText?: string;
      mode?: 'race' | 'orchestrate';
      slotCount?: number;
      presetId?: string;
      customRubric?: string[] | string;
      skillIds?: string[];
      anonymizeForReferee?: boolean;
      gateCommand?: string;
      regressionGuard?: string;
    };

    const title = (body.title ?? '').trim();
    const briefText = (body.briefText ?? '').trim();

    if (!title || !briefText) {
      return NextResponse.json({ error: '任务标题和任务正文不能为空' }, { status: 400 });
    }

    let presetId: string | undefined;
    let presetName: string | undefined;
    let recommendedMbti: string[] | undefined;
    let slotCount = Number(body.slotCount ?? 3);

    if (body.presetId) {
      const traits = readTraitsDb();
      const preset = traits.taskPresets.find((p) => p.id === body.presetId);
      if (preset) {
        presetId = preset.id;
        presetName = preset.name;
        recommendedMbti = preset.recommendedMbti;
        slotCount = preset.recommendedMbti.length;
      }
    }

    const customRubricLines = Array.isArray(body.customRubric)
      ? body.customRubric
      : typeof body.customRubric === 'string'
        ? body.customRubric.split(/\r?\n/)
        : [];

    const { rubric, source } = await generateRubric(title, briefText, customRubricLines);
    const meta = createTaskWorkspace({
      title,
      briefText,
      mode: body.mode === 'orchestrate' ? 'orchestrate' : 'race',
      slotCount,
      rubric,
      presetId,
      presetName,
      recommendedMbti,
      gateCommand: typeof body.gateCommand === 'string' ? body.gateCommand.trim() : undefined,
      regressionGuard: typeof body.regressionGuard === 'string' ? body.regressionGuard.trim() : undefined,
    });

    const known = new Set(scanSkillRoster().map((b) => b.id));
    const skillIds = Array.isArray(body.skillIds) ? body.skillIds.filter((s) => known.has(s)) : [];
    if (skillIds.length > 0 || body.anonymizeForReferee) {
      const m = ensureTaskMeta(meta.id);
      if (skillIds.length > 0) m.skillIds = skillIds;
      if (body.anonymizeForReferee) m.anonymizeForReferee = true;
      saveTaskMeta(meta.id, m);
    }

    const detail = syncTaskFromDisk(meta.id);
    return NextResponse.json({
      task: detail,
      rubricSource: source,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '创建任务失败' },
      { status: 500 }
    );
  }
}
