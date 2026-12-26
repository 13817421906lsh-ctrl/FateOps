import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

interface JsonRpcResponse {
  jsonrpc: string;
  id: string | number | null;
  result?: Record<string, unknown>;
  error?: { code: number; message: string };
}

interface McpHandler {
  baseUrl: string;
  handleMessage: (msg: unknown) => Promise<JsonRpcResponse | null>;
  handleRawLine: (line: string) => Promise<JsonRpcResponse | null>;
}

interface McpModule {
  PROTOCOL_VERSION: string;
  SERVER_INFO: { name: string; version: string };
  MCP_TOOLS: Array<{ name: string; inputSchema: Record<string, unknown> }>;
  normalizeBaseUrl: (raw?: string) => string;
  redactSecret: (text: string, secrets?: string[]) => string;
  createMcpHandler: (options?: {
    baseUrl?: string;
    leaseKey?: string;
    fetchImpl?: typeof fetch;
    env?: Record<string, string | undefined>;
  }) => McpHandler;
}

async function loadMcpModule(): Promise<McpModule> {
  const mcpUrl = pathToFileURL(path.resolve(process.cwd(), 'mcp', 'fateops-mcp.mjs')).href;
  const dynamicImport = new Function('u', 'return import(u)') as (u: string) => Promise<unknown>;
  return (await dynamicImport(mcpUrl)) as McpModule;
}

describe('v2.0.0 zero-dependency MCP server (mcp/fateops-mcp.mjs)', () => {
  it('handles initialize, notifications/initialized, ping, tools/list, and JSON-RPC errors', async () => {
    const mcp = await loadMcpModule();
    const handler = mcp.createMcpHandler({
      baseUrl: 'https://fate-ops.vercel.app///',
      fetchImpl: async () => new Response('{}', { status: 200 }),
    });

    assert.equal(handler.baseUrl, 'https://fate-ops.vercel.app');
    assert.equal(mcp.SERVER_INFO.version, '2.0.0');

    const initRes = await handler.handleMessage({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } },
    });
    assert.ok(initRes);
    assert.equal(initRes.id, 1);
    assert.equal(initRes.result?.protocolVersion, mcp.PROTOCOL_VERSION);
    assert.deepEqual(initRes.result?.serverInfo, mcp.SERVER_INFO);

    assert.equal(await handler.handleMessage({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
    assert.deepEqual((await handler.handleMessage({ jsonrpc: '2.0', id: 2, method: 'ping' }))?.result, {});

    const listRes = await handler.handleMessage({ jsonrpc: '2.0', id: 3, method: 'tools/list' });
    const tools = (listRes?.result?.tools ?? []) as Array<{ name: string }>;
    assert.deepEqual(
      tools.map((t) => t.name),
      ['list_twins', 'hire_twin', 'list_topics']
    );

    assert.equal((await handler.handleMessage({ jsonrpc: '2.0', id: 4, method: 'resources/list' }))?.error?.code, -32601);
    assert.equal(
      (
        await handler.handleMessage({
          jsonrpc: '2.0',
          id: 5,
          method: 'tools/call',
          params: { name: 'list_arena_cases', arguments: {} },
        })
      )?.error?.code,
      -32602
    );
    assert.equal((await handler.handleRawLine('{not-valid-json'))?.error?.code, -32700);
    assert.throws(() => mcp.normalizeBaseUrl('ftp://example.com'), /protocol/i);
  });

  it('list_twins forwards filters and returns twinOrigin + publicUrl', async () => {
    const mcp = await loadMcpModule();
    let seenUrl = '';
    const mockFetch: typeof fetch = async (input) => {
      seenUrl = String(input);
      return new Response(
        JSON.stringify({
          twins: [
            {
              id: 'sample_craft_product',
              name: 'Kuro Craft',
              tagline: 'Focus means saying no',
              twinOrigin: 'sample_template',
              industryId: 'product_design',
              professionId: 'product_architect',
              capabilityLevel: 'L5',
              currentMbti: 'ENTJ',
              specialties: ['Product Craft'],
              stats: { isGoldEmployee: true, employerRatingAvg: 4.67, employerReviewCount: 3 },
              hasExternalUpstream: false,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const handler = mcp.createMcpHandler({
      env: { FATEOPS_BASE_URL: 'https://fate-ops.vercel.app/' },
      fetchImpl: mockFetch,
    });

    const res = await handler.handleMessage({
      jsonrpc: '2.0',
      id: 10,
      method: 'tools/call',
      params: {
        name: 'list_twins',
        arguments: { industry: 'product_design', level: 'L5', mbti: 'ENTJ', goldOnly: true, q: 'craft' },
      },
    });

    const parsedUrl = new URL(seenUrl);
    assert.equal(parsedUrl.searchParams.get('industry'), 'product_design');
    assert.equal(parsedUrl.searchParams.get('level'), 'L5');
    assert.equal(parsedUrl.searchParams.get('mbti'), 'ENTJ');
    assert.equal(parsedUrl.searchParams.get('goldOnly'), 'true');
    assert.equal(parsedUrl.searchParams.get('q'), 'craft');

    const result = res?.result as { isError: boolean; content: Array<{ text: string }> };
    assert.equal(result.isError, false);
    const payload = JSON.parse(result.content[0].text) as {
      count: number;
      twins: Array<{ id: string; twinOrigin: string; publicUrl: string }>;
    };
    assert.equal(payload.count, 1);
    assert.equal(payload.twins[0].twinOrigin, 'sample_template');
    assert.equal(payload.twins[0].publicUrl, 'https://fate-ops.vercel.app/twins/sample_craft_product');
  });

  it('hire_twin sends OpenAI-compatible request, supports leaseKey override, and never leaks plaintext keys', async () => {
    const mcp = await loadMcpModule();
    const envSecret = 'fo_lease_env_super_secret_1111';
    const overrideSecret = 'fo_lease_override_secret_2222';
    const captured: Array<{ url: string; auth: string | null; body: Record<string, unknown> }> = [];

    const mockFetch: typeof fetch = async (input, init) => {
      const headers = new Headers(init?.headers);
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      captured.push({ url: String(input), auth: headers.get('Authorization'), body });

      if (headers.get('Authorization') === `Bearer ${envSecret}`) {
        return new Response(
          JSON.stringify({
            choices: [{ message: { role: 'assistant', content: 'Delete 80% of features first.' } }],
          }),
          { status: 200 }
        );
      }
      if (headers.get('Authorization') === `Bearer ${overrideSecret}`) {
        return new Response(
          JSON.stringify({
            error: {
              code: 'lease_denied',
              message: `Lease revoked for key ${overrideSecret} (Bearer ${overrideSecret})`,
            },
          }),
          { status: 403 }
        );
      }
      throw new Error(`Network failure exposing ${envSecret}`);
    };

    const handler = mcp.createMcpHandler({
      env: { FATEOPS_BASE_URL: 'https://fate-ops.vercel.app/', FATEOPS_LEASE_KEY: envSecret },
      fetchImpl: mockFetch,
    });

    const okRes = await handler.handleMessage({
      jsonrpc: '2.0',
      id: 20,
      method: 'tools/call',
      params: { name: 'hire_twin', arguments: { twinId: 'fateops/sample_craft_product', prompt: 'Review homepage.' } },
    });
    assert.equal((okRes?.result as { isError: boolean }).isError, false);
    assert.equal(captured[0].body.model, 'fateops/sample_craft_product');
    assert.equal(captured[0].body.stream, false);

    const denyRes = await handler.handleMessage({
      jsonrpc: '2.0',
      id: 21,
      method: 'tools/call',
      params: {
        name: 'hire_twin',
        arguments: { twinId: 'sample_craft_product', prompt: 'Override check', leaseKey: overrideSecret },
      },
    });
    const denyText = (denyRes?.result as { content: Array<{ text: string }> }).content[0].text;
    assert.ok(denyText.includes('HTTP 403'));
    assert.equal(denyText.includes(overrideSecret), false);
    assert.ok(denyText.includes('[REDACTED]'));
  });

  it('list_topics fetches /api/topics and filters by topicId', async () => {
    const mcp = await loadMcpModule();
    let seenUrl = '';
    const mockFetch: typeof fetch = async (input) => {
      seenUrl = String(input);
      return new Response(
        JSON.stringify({
          topics: [
            { id: 'topic_product_focus', title: { en: 'Cut 80%?' }, suggestedTwinIds: ['sample_craft_product'] },
            { id: 'topic_ai_security', title: { en: 'RAG Trust' }, suggestedTwinIds: ['sample_first_principles_eng'] },
          ],
        }),
        { status: 200 }
      );
    };

    const handler = mcp.createMcpHandler({
      baseUrl: 'https://fate-ops.vercel.app',
      fetchImpl: mockFetch,
    });

    const res = await handler.handleMessage({
      jsonrpc: '2.0',
      id: 30,
      method: 'tools/call',
      params: { name: 'list_topics', arguments: { topicId: 'topic_product_focus' } },
    });

    assert.equal(seenUrl, 'https://fate-ops.vercel.app/api/topics');
    const result = res?.result as { isError: boolean; content: Array<{ text: string }> };
    assert.equal(result.isError, false);
    const payload = JSON.parse(result.content[0].text) as { count: number; topics: Array<{ id: string }> };
    assert.equal(payload.count, 1);
    assert.equal(payload.topics[0].id, 'topic_product_focus');
  });
});
