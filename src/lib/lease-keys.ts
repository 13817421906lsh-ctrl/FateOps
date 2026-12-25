import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type {
  PublicTwinLeaseSummary,
  TwinLeaseKeyRecord,
  TwinLeaseLifecycleStatus,
  TwinLeaseMode,
} from './types';
import { DATA_ROOT } from './data-root';

export const LEASES_FILE_PATH = path.join(DATA_ROOT, 'roster', 'twins', '.leases.local.json');
export const LEASE_KEY_PREFIX = 'fo_lease_';

interface LeaseStoreFile {
  schemaVersion: '1.0';
  leases: TwinLeaseKeyRecord[];
}

function hashLeaseKey(plainKey: string): string {
  return crypto.createHash('sha256').update(plainKey.trim(), 'utf-8').digest('hex');
}

export function maskLeaseKey(plainKey: string): string {
  const trimmed = plainKey.trim();
  if (trimmed.length <= 14) {
    return `${trimmed.slice(0, 6)}...`;
  }
  return `${trimmed.slice(0, 13)}...${trimmed.slice(-4)}`;
}

export function isLeaseExpired(
  lease: Pick<PublicTwinLeaseSummary, 'expiresAt'>,
  now = new Date()
): boolean {
  if (!lease.expiresAt) return false;
  const expiresMs = Date.parse(lease.expiresAt);
  if (!Number.isFinite(expiresMs)) return true;
  return expiresMs <= now.getTime();
}

export function resolveLeaseLifecycleStatus(
  lease: Pick<PublicTwinLeaseSummary, 'revoked' | 'expiresAt' | 'usedCalls' | 'maxCalls'>,
  now = new Date()
): TwinLeaseLifecycleStatus {
  if (lease.revoked) return 'revoked';
  if (isLeaseExpired(lease, now)) return 'expired';
  if (typeof lease.maxCalls === 'number' && lease.maxCalls > 0 && lease.usedCalls >= lease.maxCalls) {
    return 'exhausted';
  }
  return 'active';
}

export function toPublicLeaseSummary(record: TwinLeaseKeyRecord): PublicTwinLeaseSummary {
  const { keyHash: _keyHash, ...pub } = record;
  return { ...pub };
}

function readLeaseStore(filePath = LEASES_FILE_PATH): LeaseStoreFile {
  if (!fs.existsSync(filePath)) {
    return { schemaVersion: '1.0', leases: [] };
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf-8').replace(/^\uFEFF/, '');
    const parsed = JSON.parse(raw) as Partial<LeaseStoreFile>;
    return {
      schemaVersion: '1.0',
      leases: Array.isArray(parsed.leases) ? parsed.leases : [],
    };
  } catch {
    return { schemaVersion: '1.0', leases: [] };
  }
}

async function writeLeaseStore(store: LeaseStoreFile, filePath = LEASES_FILE_PATH): Promise<void> {
  const dir = path.dirname(path.resolve(filePath));
  await fsp.mkdir(dir, { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await fsp.writeFile(tmp, `${JSON.stringify(store, null, 2)}\n`, 'utf-8');
  await fsp.rename(tmp, filePath);
}

export interface IssueTwinLeaseInput {
  twinId: string;
  label?: string;
  mode?: TwinLeaseMode;
  maxCalls?: number;
  expiresAt?: string;
}

export async function issueTwinLeaseKey(
  input: IssueTwinLeaseInput,
  options: { leasesFilePath?: string } = {}
): Promise<{ lease: PublicTwinLeaseSummary; plainKey: string }> {
  const filePath = options.leasesFilePath ?? LEASES_FILE_PATH;
  const twinId = input.twinId.trim();
  if (!twinId) {
    throw new Error('twinId is required to issue a lease key.');
  }

  if (input.expiresAt !== undefined && input.expiresAt.trim() !== '') {
    const parsed = Date.parse(input.expiresAt);
    if (!Number.isFinite(parsed)) {
      throw new Error(`Invalid expiresAt timestamp: ${input.expiresAt}`);
    }
  }

  let maxCalls: number | undefined;
  if (input.maxCalls !== undefined && input.maxCalls !== null) {
    const n = Number(input.maxCalls);
    if (!Number.isFinite(n) || n < 1) {
      throw new Error('maxCalls must be a positive integer.');
    }
    maxCalls = Math.floor(n);
  }

  const plainKey = `${LEASE_KEY_PREFIX}${crypto.randomBytes(18).toString('hex')}`;
  const now = new Date().toISOString();
  const record: TwinLeaseKeyRecord = {
    id: `lease_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    twinId,
    label: input.label?.trim() || 'Default Agent Lease',
    keyHash: hashLeaseKey(plainKey),
    keyMasked: maskLeaseKey(plainKey),
    mode: input.mode ?? 'per_task',
    maxCalls,
    usedCalls: 0,
    expiresAt: input.expiresAt?.trim() || undefined,
    revoked: false,
    createdAt: now,
  };

  const store = readLeaseStore(filePath);
  store.leases.unshift(record);
  await writeLeaseStore(store, filePath);

  return {
    lease: toPublicLeaseSummary(record),
    plainKey,
  };
}

export function listTwinLeaseKeys(
  twinId: string,
  options: { leasesFilePath?: string } = {}
): PublicTwinLeaseSummary[] {
  const filePath = options.leasesFilePath ?? LEASES_FILE_PATH;
  const store = readLeaseStore(filePath);
  return store.leases
    .filter((item) => item.twinId === twinId)
    .map(toPublicLeaseSummary);
}

export async function revokeTwinLeaseKey(
  twinId: string,
  leaseId: string,
  options: { leasesFilePath?: string } = {}
): Promise<PublicTwinLeaseSummary> {
  const filePath = options.leasesFilePath ?? LEASES_FILE_PATH;
  const store = readLeaseStore(filePath);
  const target = store.leases.find((item) => item.twinId === twinId && item.id === leaseId);
  if (!target) {
    throw new Error(`Lease key not found: ${leaseId}`);
  }
  target.revoked = true;
  await writeLeaseStore(store, filePath);
  return toPublicLeaseSummary(target);
}

export function findLeaseRecordByBearer(
  rawBearerKey: string,
  options: { leasesFilePath?: string } = {}
): TwinLeaseKeyRecord | null {
  const trimmed = rawBearerKey.trim();
  if (!trimmed.startsWith(LEASE_KEY_PREFIX)) return null;
  const filePath = options.leasesFilePath ?? LEASES_FILE_PATH;
  const targetHash = hashLeaseKey(trimmed);
  const store = readLeaseStore(filePath);
  return store.leases.find((item) => item.keyHash === targetHash) ?? null;
}

export async function recordLeaseKeyUsage(
  leaseId: string,
  options: { leasesFilePath?: string } = {}
): Promise<PublicTwinLeaseSummary | null> {
  const filePath = options.leasesFilePath ?? LEASES_FILE_PATH;
  const store = readLeaseStore(filePath);
  const target = store.leases.find((item) => item.id === leaseId);
  if (!target) return null;
  target.usedCalls = (target.usedCalls ?? 0) + 1;
  target.lastUsedAt = new Date().toISOString();
  await writeLeaseStore(store, filePath);
  return toPublicLeaseSummary(target);
}
