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

describe('v1.6.0 zero-dependency MCP server (mcp/fateops-mcp.mjs)', () => {
  it('handles initialize, notifications/initialized, ping, tools/list, and JSON-RPC errors', async () => {
    const mcp = await loadMcpModule();
    const handler = mcp.createMcpHandler({
      baseUrl: 'https://fate-ops.vercel.app///',
      fetchImpl: async () => new Response('{}', { status: 200 }),
    });

    assert.equal(handler.baseUrl, 'https://fate-ops.vercel.app');

    // initialize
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

    // notification produces no response
    const notifRes = await handler.handleMessage({
      jsonrpc: '2.0',
      method: 'notifications/initialized',
    });
    assert.equal(notifRes, null);

    // ping
    const pingRes = await handler.handleMessage({ jsonrpc: '2.0', id: 2, method: 'ping' });
    assert.deepEqual(pingRes?.result, {});

    // tools/list
    const listRes = await handler.handleMessage({ jsonrpc: '2.0', id: 3, method: 'tools/list' });
    const tools = (listRes?.result?.tools ?? []) as Array<{ name: string }>;
    assert.deepEqual(
      tools.map((t) => t.name),
      ['list_twins', 'hire_twin', 'list_arena_cases']
    );

    // unknown method -> -32601
    const unknownMethod = await handler.handleMessage({ jsonrpc: '2.0', id: 4, method: 'resources/list' });
    assert.equal(unknownMethod?.error?.code, -32601);

    // unknown tool -> -32602
    const unknownTool = await handler.handleMessage({
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: { name: 'nonexistent_tool', arguments: {} },
    });
    assert.equal(unknownTool?.error?.code, -32602);

    // malformed JSON -> -32700
    const badJson = await handler.handleRawLine('{not-valid-json');
    assert.equal(badJson?.error?.code, -32700);

    // invalid scheme rejected
    assert.throws(() => mcp.normalizeBaseUrl('ftp://example.com'), /protocol/i);
  });

  it('list_twins forwards filters, applies arenaVerifiedOnly defensively, and returns twinOrigin + publicUrl', async () => {
    const mcp = await loadMcpModule();
    let seenUrl = '';
    const mockFetch: typeof fetch = async (input) => {
      seenUrl = String(input);
      return new Response(
        JSON.stringify({
          twins: [
            {
              id: 'demo_cloud_sec_arch',
              name: 'Cloud Sec Architect',
              tagline: 'Zero-trust reviewer',
              twinOrigin: 'sample_template',
              industryId: 'software_security',
              professionId: 'cloud_ai_sec',
              capabilityLevel: 'L5',
              currentMbti: 'INTJ',
              specialties: ['IAM', 'RAG'],
              stats: { isGoldEmployee: false, employerRatingAvg: null, employerReviewCount: 0 },
              arenaVerification: { caseId: 'cloud_ai_sec_01', passRate: 1 },
              hasExternalUpstream: false,
            },
            {
              id: 'demo_unverified',
              name: 'Unverified Twin',
              tagline: 'Draft twin',
              twinOrigin: 'community_pr',
              industryId: 'software_security',
              professionId: 'cloud_ai_sec',
              capabilityLevel: 'L5',
              arenaVerification: null,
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
        arguments: {
          industry: 'software_security',
          level: 'L5',
          mbti: 'INTJ',
          goldOnly: true,
          arenaVerifiedOnly: true,
          q: 'zero-trust',
        },
      },
    });

    assert.ok(seenUrl.startsWith('https://fate-ops.vercel.app/api/twins?'));
    const parsedUrl = new URL(seenUrl);
    assert.equal(parsedUrl.searchParams.get('industry'), 'software_security');
    assert.equal(parsedUrl.searchParams.get('level'), 'L5');
    assert.equal(parsedUrl.searchParams.get('mbti'), 'INTJ');
    assert.equal(parsedUrl.searchParams.get('goldOnly'), 'true');
    assert.equal(parsedUrl.searchParams.get('arenaVerifiedOnly'), 'true');
    assert.equal(parsedUrl.searchParams.get('q'), 'zero-trust');

    const result = res?.result as { isError: boolean; content: Array<{ type: string; text: string }> };
    assert.equal(result.isError, false);
    const payload = JSON.parse(result.content[0].text) as {
      count: number;
      twins: Array<{ id: string; twinOrigin: string; publicUrl: string }>;
    };
    assert.equal(payload.count, 1);
    assert.equal(payload.twins[0].id, 'demo_cloud_sec_arch');
    assert.equal(payload.twins[0].twinOrigin, 'sample_template');
    assert.equal(payload.twins[0].publicUrl, 'https://fate-ops.vercel.app/twins/demo_cloud_sec_arch');
  });

  it('hire_twin sends OpenAI-compatible request, supports leaseKey override, and never leaks plaintext keys', async () => {
    const mcp = await loadMcpModule();
    const envSecret = 'fo_lease_env_super_secret_1111';
    const overrideSecret = 'fo_lease_override_secret_2222';
    const captured: Array<{ url: string; auth: string | null; body: Record<string, unknown> }> = [];

    const mockFetch: typeof fetch = async (input, init) => {
      const headers = new Headers(init?.headers);
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      captured.push({
        url: String(input),
        auth: headers.get('Authorization'),
        body,
      });

      if (headers.get('Authorization') === `Bearer ${envSecret}`) {
        return new Response(
          JSON.stringify({
            choices: [{ message: { role: 'assistant', content: 'Review passed: restrict IAM role.' } }],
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

    // Happy path with env key + fateops/ prefix normalization
    const okRes = await handler.handleMessage({
      jsonrpc: '2.0',
      id: 20,
      method: 'tools/call',
      params: {
        name: 'hire_twin',
        arguments: {
          twinId: 'fateops/demo_mep_principal',
          prompt: 'Audit this BOQ.',
        },
      },
    });
    const okResult = okRes?.result as { isError: boolean; content: Array<{ text: string }> };
    assert.equal(okResult.isError, false);
    assert.equal(okResult.content[0].text, 'Review passed: restrict IAM role.');
    assert.equal(captured[0].url, 'https://fate-ops.vercel.app/api/v1/chat/completions');
    assert.equal(captured[0].auth, `Bearer ${envSecret}`);
    assert.equal(captured[0].body.model, 'fateops/demo_mep_principal');
    assert.equal(captured[0].body.stream, false);

    // Override leaseKey returns 403 without echoing plaintext secret
    const denyRes = await handler.handleMessage({
      jsonrpc: '2.0',
      id: 21,
      method: 'tools/call',
      params: {
        name: 'hire_twin',
        arguments: {
          twinId: 'demo_mep_principal',
          prompt: 'Try override key.',
          leaseKey: overrideSecret,
        },
      },
    });
    const denyResult = denyRes?.result as { isError: boolean; content: Array<{ text: string }> };
    assert.equal(denyResult.isError, true);
    assert.ok(denyResult.content[0].text.includes('HTTP 403'));
    assert.ok(denyResult.content[0].text.includes('lease_denied'));
    assert.equal(denyResult.content[0].text.includes(overrideSecret), false);
    assert.ok(denyResult.content[0].text.includes('[REDACTED]'));

    // Thrown fetch error also redacts plaintext key
    const netHandler = mcp.createMcpHandler({
      env: { FATEOPS_BASE_URL: 'https://fate-ops.vercel.app/', FATEOPS_LEASE_KEY: envSecret },
      fetchImpl: async () => {
        throw new Error(`Socket failed with header Authorization: Bearer ${envSecret}`);
      },
    });
    const netRes = await netHandler.handleMessage({
      jsonrpc: '2.0',
      id: 22,
      method: 'tools/call',
      params: {
        name: 'hire_twin',
        arguments: { twinId: 'demo_mep_principal', prompt: 'Trigger network error.' },
      },
    });
    const netResult = netRes?.result as { isError: boolean; content: Array<{ text: string }> };
    assert.equal(netResult.isError, true);
    assert.equal(netResult.content[0].text.includes(envSecret), false);
    assert.ok(netResult.content[0].text.includes('[REDACTED]'));

    // Missing params & missing key
    const noKeyHandler = mcp.createMcpHandler({
      env: { FATEOPS_BASE_URL: 'https://fate-ops.vercel.app' },
      fetchImpl: mockFetch,
    });
    const missingKeyRes = await noKeyHandler.handleMessage({
      jsonrpc: '2.0',
      id: 23,
      method: 'tools/call',
      params: { name: 'hire_twin', arguments: { twinId: 'demo_mep_principal', prompt: 'Hi' } },
    });
    assert.equal((missingKeyRes?.result as { isError: boolean }).isError, true);

    const missingPromptRes = await noKeyHandler.handleMessage({
      jsonrpc: '2.0',
      id: 24,
      method: 'tools/call',
      params: { name: 'hire_twin', arguments: { twinId: 'demo_mep_principal' } },
    });
    assert.equal((missingPromptRes?.result as { isError: boolean }).isError, true);

    const missingTwinRes = await noKeyHandler.handleMessage({
      jsonrpc: '2.0',
      id: 25,
      method: 'tools/call',
      params: { name: 'hire_twin', arguments: { prompt: 'Hi' } },
    });
    assert.equal((missingTwinRes?.result as { isError: boolean }).isError, true);
  });

  it('list_arena_cases returns benchmark overviews with check counts, leaderboard counts, and publicUrl', async () => {
    const mcp = await loadMcpModule();
    let seenUrl = '';
    const mockFetch: typeof fetch = async (input) => {
      seenUrl = String(input);
      return new Response(
        JSON.stringify({
          cases: [
            {
              id: 'cloud_ai_sec_01',
              version: '1.0.0',
              title: 'Cloud & AI Security',
              domain: 'cloud-ai-security',
              difficulty: 'expert',
              baselinePassRate: 0.5,
              recommendedMbti: ['INTJ'],
              tags: ['iam'],
              rubricChecks: [
                { id: 'c1', checkType: 'binary' },
                { id: 'c2', checkType: 'binary' },
                { id: 'rh1', checkType: 'red_herring' },
              ],
              redHerringIds: ['rh1'],
            },
            {
              id: 'mep_tender_boq_01',
              version: '1.0.0',
              title: 'MEP Tender BOQ',
              domain: 'mep-construction',
              difficulty: 'expert',
              baselinePassRate: 0.5,
              rubricChecks: [{ id: 'm1', checkType: 'binary' }],
              redHerringIds: [],
            },
          ],
          leaderboard: [
            { caseId: 'cloud_ai_sec_01', runId: 'r1' },
            { caseId: 'cloud_ai_sec_01', runId: 'r2' },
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
      params: { name: 'list_arena_cases', arguments: {} },
    });

    assert.equal(seenUrl, 'https://fate-ops.vercel.app/api/arena');
    const result = res?.result as { isError: boolean; content: Array<{ text: string }> };
    assert.equal(result.isError, false);
    const payload = JSON.parse(result.content[0].text) as {
      count: number;
      cases: Array<{
        id: string;
        binaryChecksCount: number;
        redHerringsCount: number;
        leaderboardCount: number;
        publicUrl: string;
      }>;
    };
    assert.equal(payload.count, 2);
    assert.equal(payload.cases[0].binaryChecksCount, 2);
    assert.equal(payload.cases[0].redHerringsCount, 1);
    assert.equal(payload.cases[0].leaderboardCount, 2);
    assert.equal(payload.cases[0].publicUrl, 'https://fate-ops.vercel.app/arena/cloud_ai_sec_01');
  });
});
