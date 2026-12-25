import { NextResponse } from 'next/server';
import { syncTaskFromDisk } from '@/lib/fs-store';
import { launchMultiTwinTeamRace } from '@/lib/twin-team-race';
import type { Locale } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      title?: string;
      briefText?: string;
      twinIds?: string[];
      mode?: 'race' | 'orchestrate';
      autoExecute?: boolean;
      locale?: Locale;
    };

    const result = await launchMultiTwinTeamRace({
      title: String(body.title ?? ''),
      briefText: String(body.briefText ?? ''),
      twinIds: Array.isArray(body.twinIds) ? body.twinIds : [],
      mode: body.mode === 'orchestrate' ? 'orchestrate' : 'race',
      autoExecute: body.autoExecute !== false,
      locale: body.locale === 'en' ? 'en' : 'zh',
    });

    const task = syncTaskFromDisk(result.taskId);
    return NextResponse.json(
      {
        ok: true,
        taskId: result.taskId,
        mode: result.mode,
        executedCount: result.executedCount,
        task,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to launch multi-twin team race' },
      { status: 400 }
    );
  }
}
