import { NextResponse } from 'next/server';
import { listRoundtableTopics } from '@/lib/roundtable-topics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ topics: listRoundtableTopics() });
}
