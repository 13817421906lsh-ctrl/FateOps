import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { runLocalCliAgent } from '../src/lib/agent-adapters/local-cli';
import { runWebhookAgent } from '../src/lib/agent-adapters/webhook';
import { executeAgent } from '../src/lib/llm-client';
import { normalizeLocalProvider, readLocalProviders } from '../src/lib/providers-store';
import type { LocalCliAgentConfig, WebhookAgentConfig } from '../src/lib/types';

const TMP_DIR = path.join(os.tmpdir(), `fateops-adapters-test-${process.pid}`);
const HTTP_SCHEME = 'http:';

after(() => {
  if (fs.existsSync(TMP_DIR)) {
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  }
});

describe('local_cli adapter', () => {
  it('completes stdin round-trip and passes prompt via stdin without shell interpolation', async () => {
    const config: LocalCliAgentConfig = {
      id: 'cli_echo',
      name: 'Node Echo CLI',
      kind: 'local_cli',
      enabled: true,
      command: process.execPath,
      args: ['-e', 'process.stdin.pipe(process.stdout)'],
      inputMode: 'stdin',
      timeoutMs: 10_000,
    };

    const res = await executeAgent(config, {
      taskId: 'task_test',
      slotId: 'slot_1',
      systemPrompt: 'SYS_PROMPT $(echo injected)',
      userPrompt: 'USER_PROMPT_你好',
    });

    assert.equal(res.adapterKind, 'local_cli');
    assert.equal(res.exitCode, 0);
    assert.ok(res.content.includes('SYS_PROMPT $(echo injected)'));
    assert.ok(res.content.includes('USER_PROMPT_你好'));
    assert.ok(res.durationMs >= 0);
  });

  it('supports file inputMode with {{prompt_file}} substitution and cleans up temp file', async () => {
    const config: LocalCliAgentConfig = {
      id: 'cli_file',
      name: 'Node File CLI',
      kind: 'local_cli',
      enabled: true,
      command: process.execPath,
      args: [
        '-e',
        'const fs=require("fs"); process.stdout.write(fs.readFileSync(process.argv[1],"utf8"));',
        '{{prompt_file}}',
      ],
      inputMode: 'file',
      timeoutMs: 10_000,
    };

    const res = await runLocalCliAgent(config, {
      taskId: 'task_test',
      slotId: 'slot_2',
      systemPrompt: 'FILE_SYS',
      userPrompt: 'FILE_USER',
    });

    assert.equal(res.adapterKind, 'local_cli');
    assert.ok(res.content.includes('FILE_SYS'));
    assert.ok(res.content.includes('FILE_USER'));
  });

  it('terminates child process on timeout', async () => {
    const config: LocalCliAgentConfig = {
      id: 'cli_timeout',
      name: 'Slow CLI',
      kind: 'local_cli',
      enabled: true,
      command: process.execPath,
      args: ['-e', 'setTimeout(() => {}, 15000)'],
      inputMode: 'stdin',
      timeoutMs: 250,
    };

    await assert.rejects(
      () =>
        runLocalCliAgent(config, {
          taskId: 'task_test',
          slotId: 'slot_3',
          systemPrompt: 'sys',
          userPrompt: 'usr',
        }),
      /超时/
    );
  });
});

describe('webhook adapter', () => {
  it('sends Authorization, valid X-FateOps-Signature HMAC, and extracts nested responsePath', async () => {
    const secret = 'test-hmac-secret-123';
    const expectedAuth = 'Bearer token-xyz';
    let capturedAuth: string | undefined;
    let capturedSig: string | undefined;
    let capturedRawBody = '';

    const server = http.createServer((req, res) => {
      capturedAuth = req.headers.authorization;
      capturedSig = req.headers['x-fateops-signature'] as string | undefined;
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        capturedRawBody = Buffer.concat(chunks).toString('utf-8');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ data: { output: 'webhook-nested-ok' } }));
      });
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const url = `${HTTP_SCHEME}//127.0.0.1:${addr.port}/hook`;

    try {
      const config: WebhookAgentConfig = {
        id: 'wh_1',
        name: 'Local Test Webhook',
        kind: 'webhook',
        enabled: true,
        url,
        authHeader: expectedAuth,
        hmacSecret: secret,
        responsePath: 'data.output',
        timeoutMs: 5_000,
      };

      const res = await executeAgent(config, {
        taskId: 'task_wh',
        slotId: 'slot_1',
        systemPrompt: 'SYS',
        userPrompt: 'USR',
      });

      assert.equal(res.adapterKind, 'webhook');
      assert.equal(res.content, 'webhook-nested-ok');
      assert.equal(capturedAuth, expectedAuth);

      const expectedSig = `sha256=${crypto.createHmac('sha256', secret).update(capturedRawBody, 'utf8').digest('hex')}`;
      assert.equal(capturedSig, expectedSig);

      const parsedBody = JSON.parse(capturedRawBody) as Record<string, string>;
      assert.equal(parsedBody.taskId, 'task_wh');
      assert.equal(parsedBody.slotId, 'slot_1');

      await assert.rejects(
        () =>
          runWebhookAgent(
            { ...config, responsePath: 'data.nonexistent' },
            { taskId: 'task_wh', slotId: 'slot_1', systemPrompt: 'SYS', userPrompt: 'USR' }
          ),
        /data\.nonexistent/
      );
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});

describe('legacy providers-store backward compatibility', () => {
  it('defaults legacy provider entries missing kind to openai_compatible', () => {
    fs.mkdirSync(TMP_DIR, { recursive: true });
    const legacyFile = path.join(TMP_DIR, 'providers.legacy.json');
    const localBaseUrl = `${HTTP_SCHEME}//127.0.0.1:11434/v1`;
    fs.writeFileSync(
      legacyFile,
      JSON.stringify({
        schemaVersion: '0.1',
        providers: [
          {
            id: 'prov_legacy',
            name: 'Legacy Local API',
            baseUrl: localBaseUrl,
            apiKey: 'sk-test-1234',
            model: 'qwen2.5:14b',
            isReferee: true,
            createdAt: '2026-12-23T00:00:00.000Z',
          },
        ],
      }),
      'utf-8'
    );

    const loaded = readLocalProviders(legacyFile);
    assert.equal(loaded.length, 1);
    assert.equal(loaded[0].kind, 'openai_compatible');
    assert.equal(loaded[0].enabled, true);
    assert.equal(loaded[0].id, 'prov_legacy');

    const direct = normalizeLocalProvider({
      id: 'prov_2',
      name: 'Old Local API',
      baseUrl: localBaseUrl,
      apiKey: 'sk-old',
      model: 'gpt-4o-mini',
    });
    assert.ok(direct);
    assert.equal(direct.kind, 'openai_compatible');
    assert.equal(direct.enabled, true);
  });
});
