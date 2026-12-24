import { NextRequest, NextResponse } from 'next/server';
import { resolveCliExecutable } from '@/lib/agent-adapters/local-cli';
import { getEngineStatus } from '@/lib/llm-client';
import {
  deleteLocalProvider,
  listPublicProviders,
  resolveProviderConfig,
  upsertLocalProvider,
} from '@/lib/providers-store';
import type { AgentAdapterKind } from '@/lib/types';

export const dynamic = 'force-dynamic';

async function probeProvider(params: {
  id?: string;
  kind?: AgentAdapterKind;
  baseUrl?: string;
  apiKey?: string;
  command?: string;
  url?: string;
  authHeader?: string;
}): Promise<{ ok: boolean; kind: AgentAdapterKind; message: string; resolvedPath?: string; statusCode?: number }> {
  let kind: AgentAdapterKind = params.kind ?? 'openai_compatible';
  let baseUrl = params.baseUrl?.trim() ?? '';
  let apiKey = params.apiKey?.trim() ?? '';
  let command = params.command?.trim() ?? '';
  let url = params.url?.trim() ?? '';
  let authHeader = params.authHeader?.trim() ?? '';

  if (params.id) {
    const resolved = resolveProviderConfig(params.id, false);
    if (!resolved) {
      return { ok: false, kind, message: `未找到 Provider：${params.id}` };
    }
    kind = resolved.kind;
    if (resolved.config.kind === 'local_cli') {
      command = command || resolved.config.command;
    } else if (resolved.config.kind === 'webhook') {
      url = url || resolved.config.url;
      authHeader = authHeader || resolved.config.authHeader || '';
    } else {
      baseUrl = baseUrl || resolved.config.baseUrl;
      apiKey = apiKey || resolved.config.apiKey;
    }
  }

  if (kind === 'local_cli') {
    if (!command) {
      return { ok: false, kind, message: '缺少可执行命令 command' };
    }
    const resolvedPath = resolveCliExecutable(command);
    if (!resolvedPath) {
      return { ok: false, kind, message: `未在 PATH 中找到可执行文件：${command}` };
    }
    return { ok: true, kind, message: `可执行文件可用：${resolvedPath}`, resolvedPath };
  }

  if (kind === 'webhook') {
    if (!url || !/^https?:\/\//i.test(url)) {
      return { ok: false, kind, message: 'Webhook URL 必须以 http:// 或 https:// 开头' };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5_000);
    timer.unref?.();
    try {
      const headers: Record<string, string> = {};
      if (authHeader) headers.Authorization = authHeader;
      const res = await fetch(url, { method: 'HEAD', headers, signal: controller.signal });
      const reachable = res.status < 500;
      return {
        ok: reachable,
        kind,
        statusCode: res.status,
        message: reachable
          ? `Webhook 端点可达（HTTP ${res.status}）`
          : `Webhook 端点返回服务端错误（HTTP ${res.status}）`,
      };
    } catch (err) {
      return {
        ok: false,
        kind,
        message: `Webhook 连接失败：${err instanceof Error ? err.message : String(err)}`,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  if (!baseUrl || !/^https?:\/\//i.test(baseUrl)) {
    return { ok: false, kind, message: 'Base URL 必须以 http:// 或 https:// 开头' };
  }
  const probeUrl = `${baseUrl.replace(/\/+$/, '')}/models`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  timer.unref?.();
  try {
    const headers: Record<string, string> = {};
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    const res = await fetch(probeUrl, { method: 'GET', headers, signal: controller.signal });
    const reachable = res.status < 500;
    return {
      ok: reachable,
      kind,
      statusCode: res.status,
      message: reachable
        ? `API 端点可达（HTTP ${res.status}）`
        : `API 端点返回服务端错误（HTTP ${res.status}）`,
    };
  } catch (err) {
    return {
      ok: false,
      kind,
      message: `API 连接失败：${err instanceof Error ? err.message : String(err)}`,
    };
  } finally {
    clearTimeout(timer);
  }
}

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
      action?: 'probe';
      id?: string;
      kind?: AgentAdapterKind;
      name?: string;
      enabled?: boolean;
      timeoutMs?: number;
      baseUrl?: string;
      apiKey?: string;
      model?: string;
      temperature?: number;
      isReferee?: boolean;
      command?: string;
      args?: string[];
      inputMode?: 'stdin' | 'file';
      cwd?: string;
      envAllowlist?: string[];
      url?: string;
      authHeader?: string;
      hmacSecret?: string;
      responsePath?: string;
    };

    if (body.action === 'probe') {
      const probe = await probeProvider(body);
      return NextResponse.json(probe, { status: probe.ok ? 200 : 400 });
    }

    const saved = upsertLocalProvider({
      id: body.id,
      kind: body.kind,
      name: body.name ?? '',
      enabled: body.enabled,
      timeoutMs: body.timeoutMs,
      baseUrl: body.baseUrl,
      apiKey: body.apiKey,
      model: body.model,
      temperature: body.temperature,
      isReferee: body.isReferee,
      command: body.command,
      args: body.args,
      inputMode: body.inputMode,
      cwd: body.cwd,
      envAllowlist: body.envAllowlist,
      url: body.url,
      authHeader: body.authHeader,
      hmacSecret: body.hmacSecret,
      responsePath: body.responsePath,
    });

    return NextResponse.json({
      id: saved.id,
      kind: saved.kind,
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

export async function PUT(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      id?: string;
      kind?: AgentAdapterKind;
      baseUrl?: string;
      apiKey?: string;
      command?: string;
      url?: string;
      authHeader?: string;
    };
    const probe = await probeProvider(body);
    return NextResponse.json(probe, { status: probe.ok ? 200 : 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : '连通性探测失败' },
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
