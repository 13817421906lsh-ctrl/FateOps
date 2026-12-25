import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { LEASE_KEY_PREFIX, maskLeaseKey } from './lease-keys';
import type {
  GatewayAuditChannel,
  GatewayAuditEntry,
  GatewayAuditSummary,
} from './types';
import { DATA_ROOT } from './data-root';

export const GATEWAY_AUDIT_FILE_PATH = path.join(
  DATA_ROOT,
  'roster',
  'twins',
  '.gateway-audit.local.json'
);
export const MAX_GATEWAY_AUDIT_ENTRIES = 200;

interface GatewayAuditStoreFile {
  schemaVersion: '1.0';
  entries: GatewayAuditEntry[];
}

export interface AppendGatewayAuditInput {
  twinId: string;
  channel: GatewayAuditChannel;
  leaseId?: string;
  keyMasked?: string;
  adapterKind: string;
  status: number;
  durationMs: number;
  promptTokensEst?: number;
  completionTokensEst?: number;
  leakBlocked: boolean;
  errorCode?: string;
  timestamp?: string;
}

let writeQueue: Promise<unknown> = Promise.resolve();

function sanitizeMaskedKey(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith(LEASE_KEY_PREFIX) && !trimmed.includes('...')) {
    return maskLeaseKey(trimmed);
  }
  return trimmed.slice(0, 32);
}

function readAuditStore(filePath = GATEWAY_AUDIT_FILE_PATH): GatewayAuditStoreFile {
  if (!fs.existsSync(filePath)) {
    return { schemaVersion: '1.0', entries: [] };
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf-8').replace(/^\uFEFF/, '');
    const parsed = JSON.parse(raw) as Partial<GatewayAuditStoreFile>;
    return {
      schemaVersion: '1.0',
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
    };
  } catch {
    return { schemaVersion: '1.0', entries: [] };
  }
}

async function writeAuditStore(
  store: GatewayAuditStoreFile,
  filePath = GATEWAY_AUDIT_FILE_PATH
): Promise<void> {
  const dir = path.dirname(path.resolve(filePath));
  await fsp.mkdir(dir, { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.${crypto.randomBytes(2).toString('hex')}.tmp`;
  await fsp.writeFile(tmp, `${JSON.stringify(store, null, 2)}\n`, 'utf-8');
  await fsp.rename(tmp, filePath);
}

function withAuditLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => undefined);
  return next;
}

export function appendGatewayAuditEntry(
  input: AppendGatewayAuditInput,
  options: { auditFilePath?: string; maxEntries?: number } = {}
): Promise<GatewayAuditEntry> {
  const filePath = options.auditFilePath ?? GATEWAY_AUDIT_FILE_PATH;
  const maxEntries = Math.max(1, Math.floor(options.maxEntries ?? MAX_GATEWAY_AUDIT_ENTRIES));

  const entry: GatewayAuditEntry = {
    id: `aud_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    timestamp: input.timestamp || new Date().toISOString(),
    twinId: String(input.twinId).trim(),
    channel: input.channel,
    leaseId: input.leaseId ? String(input.leaseId).trim() : undefined,
    keyMasked: sanitizeMaskedKey(input.keyMasked),
    adapterKind: String(input.adapterKind || 'unknown').slice(0, 64),
    status: Number(input.status) || 0,
    durationMs: Math.max(0, Math.round(Number(input.durationMs) || 0)),
    promptTokensEst:
      typeof input.promptTokensEst === 'number' && Number.isFinite(input.promptTokensEst)
        ? Math.max(0, Math.round(input.promptTokensEst))
        : undefined,
    completionTokensEst:
      typeof input.completionTokensEst === 'number' && Number.isFinite(input.completionTokensEst)
        ? Math.max(0, Math.round(input.completionTokensEst))
        : undefined,
    leakBlocked: Boolean(input.leakBlocked),
    errorCode: input.errorCode ? String(input.errorCode).slice(0, 64) : undefined,
  };

  return withAuditLock(async () => {
    const store = readAuditStore(filePath);
    store.entries.unshift(entry);
    if (store.entries.length > maxEntries) {
      store.entries = store.entries.slice(0, maxEntries);
    }
    await writeAuditStore(store, filePath);
    return entry;
  });
}

export function listGatewayAuditEntries(
  filter: { twinId?: string; limit?: number } = {},
  options: { auditFilePath?: string } = {}
): GatewayAuditEntry[] {
  const filePath = options.auditFilePath ?? GATEWAY_AUDIT_FILE_PATH;
  const store = readAuditStore(filePath);
  const filtered = filter.twinId
    ? store.entries.filter((e) => e.twinId === filter.twinId)
    : store.entries;
  const limit =
    typeof filter.limit === 'number' && Number.isFinite(filter.limit) && filter.limit > 0
      ? Math.min(200, Math.floor(filter.limit))
      : 50;
  return filtered.slice(0, limit);
}

export function summarizeGatewayAudit(
  twinId: string,
  options: { auditFilePath?: string } = {}
): GatewayAuditSummary {
  const filePath = options.auditFilePath ?? GATEWAY_AUDIT_FILE_PATH;
  const store = readAuditStore(filePath);
  const items = store.entries.filter((e) => e.twinId === twinId);
  return {
    totalCalls: items.length,
    leakBlockedCount: items.filter((e) => e.leakBlocked).length,
    deniedCount: items.filter((e) => e.status === 403).length,
    errorCount: items.filter((e) => e.status >= 500).length,
  };
}

export function clearGatewayAuditEntries(
  twinId?: string,
  options: { auditFilePath?: string } = {}
): Promise<number> {
  const filePath = options.auditFilePath ?? GATEWAY_AUDIT_FILE_PATH;
  return withAuditLock(async () => {
    const store = readAuditStore(filePath);
    const before = store.entries.length;
    store.entries = twinId ? store.entries.filter((e) => e.twinId !== twinId) : [];
    const removed = before - store.entries.length;
    await writeAuditStore(store, filePath);
    return removed;
  });
}
