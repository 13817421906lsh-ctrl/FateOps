import { NextResponse } from 'next/server';
import { readTraitsDb } from '@/lib/fs-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const traits = readTraitsDb();
    return NextResponse.json(traits);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '读取 traits_db.json 失败' },
      { status: 500 }
    );
  }
}
