import { NextResponse } from 'next/server';
import { getEngineStatus } from '@/lib/llm-client';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json(getEngineStatus());
}
