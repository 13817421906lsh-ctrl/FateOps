import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { assembleBundlePrompt, BUNDLES_DIR } from './agent-bundle';
import { loadCommunityTwins } from './community-twins';
import { DEMO_TWINS } from './demo-twins';
import {
  AGE_STAGES,
  CAPABILITY_TIERS,
  getBloodLabel,
  getIndustryLabel,
  getProfessionLabel,
  getZodiacLabel,
} from './i18n';
import type {
  AgentTwinFilter,
  AgentTwinProfile,
  AgentTwinReview,
  AgentTwinStats,
  FatePackageCoreIntegrity,
  FatePackageManifestPreview,
  Locale,
  PublicAgentTwinSummary,
  TwinAgeStage,
  TwinArenaVerification,
  TwinBloodType,
  TwinCapabilityLevel,
  TwinSourceKind,
  TwinUpstreamProtocol,
} from './types';
import { DATA_ROOT } from './data-root';

export const TWINS_DIR = path.join(DATA_ROOT, 'roster', 'twins');
const SAFE_TWIN_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/;

export const GOLD_MIN_EMPLOYER_REVIEWS = 3;
export const GOLD_MIN_EMPLOYER_AVG = 4.5;

export function assertSafeTwinId(raw: string): string {
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed.includes('..') ||
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    !SAFE_TWIN_ID_RE.test(trimmed)
  ) {
    throw new Error(`非法的分身 ID：${raw}`);
  }
  return trimmed;
}

export function deriveZodiacFromBirthday(birthday: string): string | undefined {
  const match = birthday.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return undefined;
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return undefined;

  if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) return 'aries';
  if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) return 'taurus';
  if ((month === 5 && day >= 21) || (month === 6 && day <= 21)) return 'gemini';
  if ((month === 6 && day >= 22) || (month === 7 && day <= 22)) return 'cancer';
  if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) return 'leo';
  if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) return 'virgo';
  if ((month === 9 && day >= 23) || (month === 10 && day <= 23)) return 'libra';
  if ((month === 10 && day >= 24) || (month === 11 && day <= 22)) return 'scorpio';
  if ((month === 11 && day >= 23) || (month === 12 && day <= 21)) return 'sagittarius';
  if ((month === 12 && day >= 22) || (month === 1 && day <= 19)) return 'capricorn';
  if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) return 'aquarius';
  return 'pisces';
}

export function deriveAgeFromBirthday(birthday: string, referenceDate = new Date()): number | undefined {
  const match = birthday.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1920 || year > referenceDate.getUTCFullYear()) return undefined;

  let age = referenceDate.getUTCFullYear() - year;
  const refMonth = referenceDate.getUTCMonth() + 1;
  const refDay = referenceDate.getUTCDate();
  if (refMonth < month || (refMonth === month && refDay < day)) {
    age -= 1;
  }
  return age >= 16 && age <= 100 ? age : undefined;
}

export function deriveAgeStageFromAge(age?: number): TwinAgeStage | undefined {
  if (typeof age !== 'number' || !Number.isFinite(age)) return undefined;
  if (age < 30) return 'early_career';
  if (age <= 42) return 'mid_career';
  return 'veteran';
}

export function computeTwinStats(reviews: AgentTwinReview[]): AgentTwinStats {
  const selfReviews = reviews.filter((r) => r.reviewerType === 'creator_self');
  const employerReviews = reviews.filter((r) => r.reviewerType === 'employer');

  const selfRatingAvg =
    selfReviews.length > 0
      ? Math.round((selfReviews.reduce((s, r) => s + r.stars, 0) / selfReviews.length) * 100) / 100
      : null;
  const employerRatingAvg =
    employerReviews.length > 0
      ? Math.round((employerReviews.reduce((s, r) => s + r.stars, 0) / employerReviews.length) * 100) / 100
      : null;

  const isGoldEmployee =
    employerReviews.length >= GOLD_MIN_EMPLOYER_REVIEWS &&
    employerRatingAvg !== null &&
    employerRatingAvg >= GOLD_MIN_EMPLOYER_AVG;

  const basisAvg = employerRatingAvg ?? selfRatingAvg ?? 3;
  const clamped = Math.max(1, Math.min(5, Math.round(basisAvg))) as 1 | 2 | 3 | 4 | 5;

  return {
    selfRatingAvg,
    selfReviewCount: selfReviews.length,
    employerRatingAvg,
    employerReviewCount: employerReviews.length,
    completedJobs: reviews.length,
    starTier: clamped,
    isGoldEmployee,
  };
}

export function computeTwinCoreChecksum(
  twin: Pick<
    AgentTwinProfile,
    |
      'systemInstructions'
    | 'bundleId'
    | 'providerId'
    | 'upstreamEndpointUrl'
    | 'upstreamProtocol'
    | 'upstreamModel'
    | 'upstreamAuthHeaderName'
    | 'upstreamAuthToken'
  >
): string {
  const payload = JSON.stringify({
    systemInstructions: (twin.systemInstructions ?? '').trim(),
    bundleId: twin.bundleId ?? null,
    providerId: twin.providerId ?? null,
    upstreamEndpointUrl: twin.upstreamEndpointUrl ?? null,
    upstreamProtocol: twin.upstreamProtocol ?? null,
    upstreamModel: twin.upstreamModel ?? null,
    upstreamAuthHeaderName: twin.upstreamAuthHeaderName ?? null,
    upstreamAuthToken: twin.upstreamAuthToken ?? null,
  });
  return crypto.createHash('sha256').update(payload, 'utf-8').digest('hex');
}

export function sanitizeTwinForPublic(twin: AgentTwinProfile): AgentTwinProfile {
  const copy: AgentTwinProfile = {
    ...twin,
    reviews: [...(twin.reviews ?? [])],
    stats: computeTwinStats(twin.reviews ?? []),
  };
  if (copy.maskBirthDate) {
    delete copy.birthday;
  }
  return copy;
}

/**
 * v1.0.1 & v1.0.2 — Strictly separates Public Manifest from Protected Core & Upstream.
 * Employer-facing API responses MUST use this helper so raw `systemInstructions`,
 * `providerId`, `bundleId`, upstream endpoint/auth credentials, and masked `birthday` never leave the server.
 */
export function toPublicTwinSummary(twin: AgentTwinProfile): PublicAgentTwinSummary {
  const stats = computeTwinStats(twin.reviews ?? []);
  const coreChecksumSha256 = twin.coreChecksumSha256 || computeTwinCoreChecksum(twin);
  const resolvedOrigin = twin.twinOrigin ?? (twin.isDemo ? 'sample_template' : 'local_user');
  const summary: PublicAgentTwinSummary = {
    id: twin.id,
    name: twin.name,
    tagline: twin.tagline,
    visibility: twin.visibility,
    isDemo: twin.isDemo,
    twinOrigin: resolvedOrigin,
    communityMeta: twin.communityMeta ? { ...twin.communityMeta } : undefined,
    sourceKind:
      twin.sourceKind ??
      (twin.upstreamEndpointUrl
        ? 'external_endpoint'
        : twin.bundleId
          ? 'distilled_bundle'
          : 'in_app'),
    coreChecksumSha256,
    createdAt: twin.createdAt,
    updatedAt: twin.updatedAt,
    industryId: twin.industryId,
    professionId: twin.professionId,
    capabilityLevel: twin.capabilityLevel,
    specialties: [...(twin.specialties ?? [])],
    maskBirthDate: twin.maskBirthDate,
    zodiac: twin.zodiac,
    bloodType: twin.bloodType,
    bazi: twin.bazi,
    age: twin.age,
    ageStage: twin.ageStage,
    currentMbti: twin.currentMbti,
    personaEvolutionLog: twin.personaEvolutionLog ? [...twin.personaEvolutionLog] : undefined,
    reviews: [...(twin.reviews ?? [])],
    stats,
    arenaVerification: twin.arenaVerification ?? null,
    hasProtectedCore: Boolean(
      twin.systemInstructions?.trim() || twin.bundleId || twin.upstreamEndpointUrl
    ),
    hasBundleAttached: Boolean(twin.bundleId),
    hasExternalUpstream: Boolean(twin.upstreamEndpointUrl),
  };
  if (!twin.maskBirthDate && twin.birthday) {
    summary.birthday = twin.birthday;
  }
  return summary;
}

/**
 * `.fatepkg` Manifest Seam: exports public metadata + core SHA-256 fingerprint
 * without exposing raw system instructions or backend provider bindings.
 */
export function exportManifestPreview(twin: AgentTwinProfile): FatePackageManifestPreview {
  const stats = computeTwinStats(twin.reviews ?? []);
  return {
    formatVersion: 'fatepkg-manifest-1.0',
    twinId: twin.id,
    name: twin.name,
    tagline: twin.tagline,
    visibility: twin.visibility,
    sourceKind: twin.sourceKind ?? (twin.bundleId ? 'distilled_bundle' : 'in_app'),
    industryId: twin.industryId,
    professionId: twin.professionId,
    capabilityLevel: twin.capabilityLevel,
    specialties: [...(twin.specialties ?? [])],
    persona: {
      age: twin.age,
      ageStage: twin.ageStage,
      currentMbti: twin.currentMbti,
      zodiac: twin.zodiac,
      bloodType: twin.bloodType,
      bazi: twin.bazi,
    },
    stats,
    arenaVerification: twin.arenaVerification ?? null,
    coreChecksumSha256: twin.coreChecksumSha256 || computeTwinCoreChecksum(twin),
    encryptionReady: true,
    exportedAt: new Date().toISOString(),
  };
}

/**
 * `.fatepkg` Core Integrity Seam: verifies the protected core payload matches
 * its recorded SHA-256 checksum (foundation for future AES-256-GCM sealing).
 */
export function verifyCoreIntegrity(twin: AgentTwinProfile): FatePackageCoreIntegrity {
  const computedChecksumSha256 = computeTwinCoreChecksum(twin);
  const recordedChecksumSha256 = twin.coreChecksumSha256 ?? null;
  return {
    twinId: twin.id,
    computedChecksumSha256,
    recordedChecksumSha256,
    valid: recordedChecksumSha256 === null || recordedChecksumSha256 === computedChecksumSha256,
  };
}

function readLocalTwins(twinsRootDir = TWINS_DIR): AgentTwinProfile[] {
  if (!fs.existsSync(twinsRootDir)) return [];
  const entries = fs.readdirSync(twinsRootDir, { withFileTypes: true });
  const results: AgentTwinProfile[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
    const filePath = path.join(twinsRootDir, entry.name, 'twin.json');
    if (!fs.existsSync(filePath)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8').replace(/^\uFEFF/, '')) as AgentTwinProfile;
      parsed.reviews = Array.isArray(parsed.reviews) ? parsed.reviews : [];
      parsed.stats = computeTwinStats(parsed.reviews);
      results.push(parsed);
    } catch {
      // skip invalid json
    }
  }
  return results;
}

export function filterAgentTwins(twins: AgentTwinProfile[], filter: AgentTwinFilter = {}): AgentTwinProfile[] {
  return twins.filter((t) => {
    if (filter.includePrivate === false && t.visibility !== 'public') return false;
    if (filter.industry && t.industryId !== filter.industry) return false;
    if (filter.profession && t.professionId !== filter.profession) return false;
    if (filter.level && t.capabilityLevel !== filter.level) return false;
    if (filter.mbti && (t.currentMbti ?? '').toUpperCase() !== filter.mbti.toUpperCase()) return false;
    if (filter.zodiac && (t.zodiac ?? '').toLowerCase() !== filter.zodiac.toLowerCase()) return false;
    if (filter.bloodType && (t.bloodType ?? '') !== filter.bloodType) return false;
    if (typeof filter.minAge === 'number' && Number.isFinite(filter.minAge)) {
      if (typeof t.age !== 'number' || t.age < filter.minAge) return false;
    }
    if (typeof filter.maxAge === 'number' && Number.isFinite(filter.maxAge)) {
      if (typeof t.age !== 'number' || t.age > filter.maxAge) return false;
    }
    if (filter.goldOnly && !t.stats.isGoldEmployee) return false;
    if (filter.arenaVerifiedOnly && !t.arenaVerification) return false;
    if (filter.q && filter.q.trim()) {
      const q = filter.q.trim().toLowerCase();
      const hay = [
        t.name,
        t.tagline,
        t.industryId,
        t.professionId,
        t.currentMbti ?? '',
        t.zodiac ?? '',
        ...(t.specialties ?? []),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function listAgentTwins(
  filter: AgentTwinFilter = {},
  options: {
    twinsRootDir?: string;
    communityTwinsDir?: string;
    includeDemo?: boolean;
    includeCommunity?: boolean;
    sanitizePublic?: boolean;
  } = {}
): AgentTwinProfile[] {
  const localTwins = readLocalTwins(options.twinsRootDir ?? TWINS_DIR);
  const byId = new Map<string, AgentTwinProfile>();

  if (options.includeDemo !== false) {
    for (const demo of DEMO_TWINS) {
      byId.set(demo.id, {
        ...demo,
        twinOrigin: demo.twinOrigin ?? 'sample_template',
        reviews: [...demo.reviews],
        stats: computeTwinStats(demo.reviews),
      });
    }
  }
  if (options.includeCommunity !== false) {
    const communityTwins = loadCommunityTwins(options.communityTwinsDir);
    for (const comm of communityTwins) {
      byId.set(comm.id, comm);
    }
  }
  for (const local of localTwins) {
    byId.set(local.id, {
      ...local,
      twinOrigin: local.twinOrigin ?? (local.isDemo ? 'sample_template' : 'local_user'),
    });
  }

  const all = Array.from(byId.values()).sort((a, b) => {
    if (a.stats.isGoldEmployee !== b.stats.isGoldEmployee) {
      return a.stats.isGoldEmployee ? -1 : 1;
    }
    const aAvg = a.stats.employerRatingAvg ?? 0;
    const bAvg = b.stats.employerRatingAvg ?? 0;
    if (bAvg !== aAvg) return bAvg - aAvg;
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  const filtered = filterAgentTwins(all, filter);
  return options.sanitizePublic !== false ? filtered.map(sanitizeTwinForPublic) : filtered;
}

export function getAgentTwin(
  twinId: string,
  options: { twinsRootDir?: string; communityTwinsDir?: string; sanitizePublic?: boolean } = {}
): AgentTwinProfile | null {
  const safeId = assertSafeTwinId(twinId);
  const root = options.twinsRootDir ?? TWINS_DIR;
  const localPath = path.join(root, safeId, 'twin.json');
  let found: AgentTwinProfile | null = null;

  if (fs.existsSync(localPath)) {
    const parsed = JSON.parse(fs.readFileSync(localPath, 'utf-8').replace(/^\uFEFF/, '')) as AgentTwinProfile;
    parsed.reviews = Array.isArray(parsed.reviews) ? parsed.reviews : [];
    parsed.stats = computeTwinStats(parsed.reviews);
    parsed.twinOrigin = parsed.twinOrigin ?? (parsed.isDemo ? 'sample_template' : 'local_user');
    found = parsed;
  } else {
    const comm = loadCommunityTwins(options.communityTwinsDir).find((c) => c.id === safeId);
    if (comm) {
      found = comm;
    } else {
      const demo = DEMO_TWINS.find((d) => d.id === safeId);
      if (demo) {
        found = {
          ...demo,
          twinOrigin: demo.twinOrigin ?? 'sample_template',
          reviews: [...demo.reviews],
          stats: computeTwinStats(demo.reviews),
        };
      }
    }
  }

  if (!found) return null;
  return options.sanitizePublic ? sanitizeTwinForPublic(found) : found;
}

export interface UpsertTwinInput {
  id?: string;
  name: string;
  tagline: string;
  visibility?: 'private' | 'public';
  sourceKind?: TwinSourceKind;
  industryId: string;
  professionId: string;
  capabilityLevel: TwinCapabilityLevel;
  specialties?: string[];
  systemInstructions?: string;
  distilledSkillMd?: string;
  providerId?: string;
  bundleId?: string;
  upstreamEndpointUrl?: string;
  upstreamProtocol?: TwinUpstreamProtocol;
  upstreamModel?: string;
  upstreamAuthHeaderName?: string;
  upstreamAuthToken?: string;
  birthday?: string;
  maskBirthDate?: boolean;
  zodiac?: string;
  bloodType?: TwinBloodType;
  bazi?: string;
  age?: number;
  ageStage?: TwinAgeStage;
  currentMbti?: string;
  evolutionNote?: string;
}

async function saveTwinRecord(twin: AgentTwinProfile, twinsRootDir = TWINS_DIR): Promise<void> {
  const safeId = assertSafeTwinId(twin.id);
  const dir = path.join(path.resolve(twinsRootDir), safeId);
  await fsp.mkdir(dir, { recursive: true });
  const target = path.join(dir, 'twin.json');
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
  await fsp.writeFile(tmp, `${JSON.stringify(twin, null, 2)}\n`, 'utf-8');
  await fsp.rename(tmp, target);
}

export async function upsertAgentTwin(
  input: UpsertTwinInput,
  options: { twinsRootDir?: string; bundlesRootDir?: string; referenceDate?: Date } = {}
): Promise<AgentTwinProfile> {
  const root = options.twinsRootDir ?? TWINS_DIR;
  const bundlesRoot = options.bundlesRootDir ?? BUNDLES_DIR;
  const now = new Date().toISOString();
  const id = input.id?.trim()
    ? assertSafeTwinId(input.id)
    : `twin_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;

  const existing = getAgentTwin(id, { twinsRootDir: root, sanitizePublic: false });
  const birthday = input.birthday?.trim() || existing?.birthday;
  const derivedZodiac = birthday ? deriveZodiacFromBirthday(birthday) : undefined;
  const derivedAge = birthday ? deriveAgeFromBirthday(birthday, options.referenceDate) : undefined;

  const age =
    typeof input.age === 'number' && Number.isFinite(input.age)
      ? Math.max(16, Math.min(100, Math.round(input.age)))
      : derivedAge ?? existing?.age;
  const ageStage = input.ageStage ?? deriveAgeStageFromAge(age) ?? existing?.ageStage;
  const zodiac = (input.zodiac?.trim() || derivedZodiac || existing?.zodiac)?.toLowerCase();
  const currentMbti = (input.currentMbti?.trim() || existing?.currentMbti)?.toUpperCase();

  const evolutionLog = [...(existing?.personaEvolutionLog ?? [])];
  const ageChanged = existing ? existing.age !== age : age !== undefined;
  const mbtiChanged = existing ? existing.currentMbti !== currentMbti : Boolean(currentMbti);
  if (ageChanged || mbtiChanged || input.evolutionNote?.trim()) {
    evolutionLog.push({
      updatedAt: now,
      age,
      mbti: currentMbti,
      note: input.evolutionNote?.trim() || (existing ? 'Persona updated' : 'Initial profile created'),
    });
  }

  const normalizedBundleId = input.bundleId?.trim() || undefined;
  const rawDistilledMd = input.distilledSkillMd?.trim() || '';
  const upstreamEndpointUrl = input.upstreamEndpointUrl?.trim() || existing?.upstreamEndpointUrl;
  const upstreamProtocol: TwinUpstreamProtocol | undefined =
    input.upstreamProtocol ?? existing?.upstreamProtocol ?? (upstreamEndpointUrl ? 'openai_compatible' : undefined);
  const upstreamModel = input.upstreamModel?.trim() || existing?.upstreamModel;
  const upstreamAuthHeaderName =
    input.upstreamAuthHeaderName?.trim() || existing?.upstreamAuthHeaderName;
  const upstreamAuthToken = input.upstreamAuthToken?.trim() || existing?.upstreamAuthToken;

  let resolvedInstructions = (input.systemInstructions ?? '').trim();
  const resolvedSourceKind: TwinSourceKind =
    input.sourceKind ??
    (upstreamEndpointUrl
      ? 'external_endpoint'
      : rawDistilledMd
        ? 'distilled_skill_md'
        : normalizedBundleId && !resolvedInstructions
          ? 'distilled_bundle'
          : existing?.sourceKind ?? 'in_app');

  if (resolvedSourceKind === 'external_endpoint') {
    if (!upstreamEndpointUrl || !/^https?:\/\//i.test(upstreamEndpointUrl)) {
      throw new Error('接入外部 Agent 必须提供有效的 http(s):// 上游 Endpoint URL。');
    }
    if (!resolvedInstructions) {
      resolvedInstructions = `External Agent Twin routed via FateOps protected upstream (${upstreamProtocol ?? 'openai_compatible'}).`;
    }
  } else if (resolvedSourceKind === 'distilled_skill_md' && rawDistilledMd) {
    resolvedInstructions = resolvedInstructions
      ? `${resolvedInstructions}\n\n---\n\n${rawDistilledMd}`
      : rawDistilledMd;
  } else if (resolvedSourceKind === 'distilled_bundle') {
    if (!normalizedBundleId) {
      throw new Error('导入蒸馏分身时必须指定有效的 bundleId。');
    }
    const assembled = assembleBundlePrompt(normalizedBundleId, undefined, {
      bundlesRootDir: bundlesRoot,
    });
    const bundleCoreNote = `[Distilled Bundle Core Bound: ${assembled.bundleId} · sha256=${assembled.checksumSha256.slice(0, 12)}]`;
    resolvedInstructions = resolvedInstructions
      ? `${bundleCoreNote}\n\n${resolvedInstructions}`
      : `${bundleCoreNote}\n\n${assembled.systemPrompt}`;
  }

  if (!resolvedInstructions && existing?.systemInstructions) {
    resolvedInstructions = existing.systemInstructions;
  }

  const reviews = existing?.reviews ?? [];
  const nextTwin: AgentTwinProfile = {
    id,
    name: input.name.trim(),
    tagline: input.tagline.trim(),
    visibility: input.visibility === 'public' ? 'public' : 'private',
    isDemo: existing?.isDemo ? false : undefined,
    twinOrigin: existing?.twinOrigin === 'community_pr' ? 'community_pr' : 'local_user',
    communityMeta: existing?.communityMeta,
    sourceKind: resolvedSourceKind,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    industryId: input.industryId.trim(),
    professionId: input.professionId.trim(),
    capabilityLevel: input.capabilityLevel,
    specialties: Array.isArray(input.specialties)
      ? input.specialties.map((s) => s.trim()).filter(Boolean)
      : existing?.specialties ?? [],
    systemInstructions: resolvedInstructions,
    providerId: input.providerId?.trim() || undefined,
    bundleId: normalizedBundleId,
    upstreamEndpointUrl: resolvedSourceKind === 'external_endpoint' ? upstreamEndpointUrl : undefined,
    upstreamProtocol: resolvedSourceKind === 'external_endpoint' ? upstreamProtocol : undefined,
    upstreamModel: resolvedSourceKind === 'external_endpoint' ? upstreamModel : undefined,
    upstreamAuthHeaderName: resolvedSourceKind === 'external_endpoint' ? upstreamAuthHeaderName : undefined,
    upstreamAuthToken: resolvedSourceKind === 'external_endpoint' ? upstreamAuthToken : undefined,
    birthday,
    maskBirthDate: input.maskBirthDate !== undefined ? Boolean(input.maskBirthDate) : existing?.maskBirthDate ?? true,
    zodiac,
    bloodType: input.bloodType ?? existing?.bloodType ?? 'Unknown',
    bazi: input.bazi?.trim() || existing?.bazi,
    age,
    ageStage,
    currentMbti,
    personaEvolutionLog: evolutionLog,
    reviews,
    stats: computeTwinStats(reviews),
    arenaVerification: existing?.arenaVerification ?? null,
  };

  if (!nextTwin.name || !nextTwin.tagline || !nextTwin.systemInstructions) {
    throw new Error('分身名称、一句话定位与核心工作方法论不能为空。');
  }

  nextTwin.coreChecksumSha256 = computeTwinCoreChecksum(nextTwin);
  await saveTwinRecord(nextTwin, root);
  return nextTwin;
}

export async function addAgentTwinReview(
  twinId: string,
  reviewInput: {
    reviewerType: 'creator_self' | 'employer';
    stars: 1 | 2 | 3 | 4 | 5;
    dimensions?: string[];
    comment: string;
    taskSummary?: string;
  },
  options: { twinsRootDir?: string } = {}
): Promise<{ twin: AgentTwinProfile; review: AgentTwinReview }> {
  const root = options.twinsRootDir ?? TWINS_DIR;
  const existing = getAgentTwin(twinId, { twinsRootDir: root, sanitizePublic: false });
  if (!existing) {
    throw new Error(`未找到分身：${twinId}`);
  }
  const comment = reviewInput.comment.trim();
  if (!comment) {
    throw new Error('评价内容不能为空。');
  }
  const stars = Math.max(1, Math.min(5, Math.round(reviewInput.stars))) as 1 | 2 | 3 | 4 | 5;
  const review: AgentTwinReview = {
    id: `rev_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    reviewerType: reviewInput.reviewerType === 'creator_self' ? 'creator_self' : 'employer',
    stars,
    dimensions: Array.isArray(reviewInput.dimensions)
      ? reviewInput.dimensions.map((d) => d.trim()).filter(Boolean)
      : [],
    comment,
    taskSummary: reviewInput.taskSummary?.trim() || undefined,
    createdAt: new Date().toISOString(),
  };

  const reviews = [...existing.reviews, review];
  const updated: AgentTwinProfile = {
    ...existing,
    reviews,
    stats: computeTwinStats(reviews),
    updatedAt: review.createdAt,
  };
  await saveTwinRecord(updated, root);
  return { twin: updated, review };
}

export async function saveTwinArenaVerification(
  twinId: string,
  verification: TwinArenaVerification,
  options: { twinsRootDir?: string } = {}
): Promise<AgentTwinProfile> {
  const root = options.twinsRootDir ?? TWINS_DIR;
  const existing = getAgentTwin(twinId, { twinsRootDir: root, sanitizePublic: false });
  if (!existing) {
    throw new Error(`未找到分身：${twinId}`);
  }
  const updated: AgentTwinProfile = {
    ...existing,
    arenaVerification: verification,
    updatedAt: new Date().toISOString(),
  };
  await saveTwinRecord(updated, root);
  return updated;
}

export function assembleTwinSystemPrompt(twin: AgentTwinProfile, locale: Locale = 'zh'): string {
  const industry = getIndustryLabel(twin.industryId, locale);
  const profession = getProfessionLabel(twin.industryId, twin.professionId, locale);
  const tier = CAPABILITY_TIERS[twin.capabilityLevel]?.[locale] ?? twin.capabilityLevel;
  const stageDef = twin.ageStage ? AGE_STAGES[twin.ageStage] : undefined;
  const zodiacLabel = getZodiacLabel(twin.zodiac, locale);
  const bloodLabel = getBloodLabel(twin.bloodType, locale);

  if (locale === 'en') {
    const lines = [
      `You are ${twin.name}, an independent Agent Digital Twin.`,
      `Industry & Role: ${industry} / ${profession} (${tier}).`,
      `Positioning: ${twin.tagline}`,
      twin.specialties.length > 0 ? `Specialties: ${twin.specialties.join(', ')}` : '',
      '',
      '## Dynamic Persona & Life-Stage Mental Model',
      twin.age !== undefined ? `- Configured Age: ${twin.age}` : '',
      stageDef ? `- Career Stage: ${stageDef.label.en} — ${stageDef.mentalModel.en}` : '',
      twin.currentMbti ? `- Current MBTI Cognitive Style: ${twin.currentMbti}` : '',
      zodiacLabel ? `- Innate Zodiac Temperament: ${zodiacLabel}` : '',
      bloodLabel ? `- Blood Type Style: ${bloodLabel}` : '',
      twin.bazi ? `- Traditional BaZi Note: ${twin.bazi}` : '',
      '',
      '## Core Methodology & Working Rules',
      twin.systemInstructions,
      '',
      'Deliver a concrete, structured response grounded in your profession tier and persona without sycophancy.',
    ];
    return lines.filter((l, idx) => l !== '' || lines[idx - 1] !== '').join('\n').trim();
  }

  const lines = [
    `你是「${twin.name}」，一名独立 Agent 分身员工。`,
    `所属行业与岗位：${industry} / ${profession}（${tier}）。`,
    `一句话定位：${twin.tagline}`,
    twin.specialties.length > 0 ? `核心专长：${twin.specialties.join('、')}` : '',
    '',
    '## 动态年龄阶段与人设心智模型',
    twin.age !== undefined ? `- 当前设定年龄：${twin.age}岁` : '',
    stageDef ? `- 职业阶段心智：${stageDef.label.zh}——${stageDef.mentalModel.zh}` : '',
    twin.currentMbti ? `- 当前动态 MBTI 认知风格：${twin.currentMbti}` : '',
    zodiacLabel ? `- 先天星座特质：${zodiacLabel}` : '',
    bloodLabel ? `- 血型行为偏好：${bloodLabel}` : '',
    twin.bazi ? `- 命理八字参考：${twin.bazi}` : '',
    '',
    '## 核心专业方法论与工作纪律',
    twin.systemInstructions,
    '',
    '请严格立足你的专业职级、年龄阶段心智与人设风格，给出直接、可执行、无空话的高质量交付物。',
  ];
  return lines.filter((l, idx) => l !== '' || lines[idx - 1] !== '').join('\n').trim();
}
