import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  appendArenaRecord,
  listArenaCases,
  listArenaLeaderboard,
  loadArenaCase,
  scoreArenaSubmission,
} from '@/lib/arena-engine';
import type { ArenaRubricResultInput, ArenaRunRecord } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const caseId = searchParams.get('caseId') ?? undefined;
    const cases = listArenaCases();
    const leaderboard = listArenaLeaderboard(undefined, caseId || undefined);
    return NextResponse.json({ cases, leaderboard });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '读取 Arena 数据失败' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const caseId = typeof body.caseId === 'string' ? body.caseId.trim() : '';
    const agentAlias =
      typeof body.agentAlias === 'string' && body.agentAlias.trim()
        ? body.agentAlias.trim()
        : 'Anonymous Agent';
    const taskId = typeof body.taskId === 'string' ? body.taskId.trim() : undefined;
    const modelLabel = typeof body.modelLabel === 'string' ? body.modelLabel.trim() : undefined;
    const blindMode = body.blindMode !== false;
    const rubricResults = Array.isArray(body.rubricResults)
      ? (body.rubricResults as ArenaRubricResultInput[])
      : [];

    if (!caseId) {
      return NextResponse.json({ error: '缺少 caseId 参数' }, { status: 400 });
    }

    const caseDef = loadArenaCase(caseId);
    const score = scoreArenaSubmission(caseDef, rubricResults);

    const record: ArenaRunRecord = {
      runId: `arena_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      caseId: caseDef.id,
      caseVersion: caseDef.version,
      agentAlias,
      taskId,
      modelLabel,
      passedCount: score.passedCount,
      totalChecks: score.totalChecks,
      falsePositiveCount: score.falsePositiveCount,
      passRate: score.passRate,
      netGainVsBaseline: score.netGainVsBaseline,
      blindMode,
      resultHash: score.resultHash,
      recordedAt: new Date().toISOString(),
    };

    const { leaderboard, rank } = await appendArenaRecord(record);
    return NextResponse.json({ ok: true, record, rank, leaderboard }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '提交 Arena 盲测结果失败' },
      { status: 400 }
    );
  }
}
