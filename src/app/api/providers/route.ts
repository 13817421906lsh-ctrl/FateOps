import { NextRequest, NextResponse } from 'next/server';
import { getEngineStatus } from '@/lib/llm-client';
import {
  deleteLocalProvider,
  listPublicProviders,
  upsertLocalProvider,
} from '@/lib/providers-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return NextResponse.json({
      providers: listPublicProviders(),
      status: getEngineStatus(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '读取 Provider 配置失败' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      id?: string;
      name?: string;
      baseUrl?: string;
      apiKey?: string;
      model?: string;
      isReferee?: boolean;
    };

    const saved = upsertLocalProvider({
      id: body.id,
      name: body.name ?? '',
      baseUrl: body.baseUrl ?? '',
      apiKey: body.apiKey,
      model: body.model ?? '',
      isReferee: body.isReferee,
    });

    return NextResponse.json({
      id: saved.id,
      providers: listPublicProviders(),
      status: getEngineStatus(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '保存 Provider 配置失败' },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get('id')?.trim();
    if (!id) {
      return NextResponse.json({ error: '缺少参数 id' }, { status: 400 });
    }
    if (id === 'env_default') {
      return NextResponse.json(
        { error: 'ENV Provider 来自 .env.local，请在环境变量文件中修改。' },
        { status: 400 }
      );
    }
    const deleted = deleteLocalProvider(id);
    if (!deleted) {
      return NextResponse.json({ error: '未找到指定 Provider' }, { status: 404 });
    }
    return NextResponse.json({
      deletedId: id,
      providers: listPublicProviders(),
      status: getEngineStatus(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '删除 Provider 失败' },
      { status: 500 }
    );
  }
}
