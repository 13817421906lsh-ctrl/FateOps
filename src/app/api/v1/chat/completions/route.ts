import { NextResponse } from 'next/server';
import {
  routeOpenAiChatCompletion,
  type OpenAiChatCompletionRequest,
} from '@/lib/marketplace-router';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as OpenAiChatCompletionRequest;
    const result = await routeOpenAiChatCompletion({
      authorizationHeader: request.headers.get('authorization'),
      payload,
    });
    return NextResponse.json(result.body, { status: result.status });
  } catch (err) {
    return NextResponse.json(
      {
        error: {
          message: err instanceof Error ? err.message : 'Failed to route chat completion',
          type: 'server_error',
          code: 'routing_failed',
        },
      },
      { status: 500 }
    );
  }
}
