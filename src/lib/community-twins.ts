import fs from 'node:fs';
import path from 'node:path';
import { DATA_ROOT } from './data-root';
import type {
  AgentTwinProfile,
  TwinAgeStage,
  TwinBloodType,
  TwinCapabilityLevel,
  TwinCommunityMeta,
  TwinSourceKind,
} from './types';

export const COMMUNITY_TWINS_DIR = path.join(DATA_ROOT, 'community-twins');
const SAFE_TWIN_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/;
const VALID_LEVELS = new Set<TwinCapabilityLevel>(['L1', 'L2', 'L3', 'L4', 'L5']);
const VALID_AGE_STAGES = new Set<TwinAgeStage>(['early_career', 'mid_career', 'veteran']);
const VALID_BLOOD_TYPES = new Set<TwinBloodType>(['A', 'B', 'AB', 'O', 'Unknown']);
const VALID_SOURCE_KINDS = new Set<TwinSourceKind>([
  'in_app',
  'distilled_bundle',
  'distilled_skill_md',
  'external_endpoint',
]);

export const FORBIDDEN_COMMUNITY_KEYS = new Set<string>([
  'systemInstructions',
  'systemPrompt',
  'providerId',
  'bundleId',
  'upstreamEndpointUrl',
  'upstreamProtocol',
  'upstreamModel',
  'upstreamAuthHeaderName',
  'upstreamAuthToken',
  'encryptedCore',
  'ciphertextBase64',
  'saltBase64',
  'ivBase64',
  'authTagBase64',
  'apiKey',
  'authToken',
  'secret',
  'hmacSecret',
  'keyHash',
]);

const SECRET_VALUE_PATTERNS: Array<{ name: string; regex: RegExp }> = [
  { name: 'OpenAI-style API key', regex: /\bsk-[a-zA-Z0-9_-]{12,}\b/ },
  { name: 'FateOps Lease API key', regex: /\bfo_lease_[a-zA-Z0-9_-]{8,}\b/ },
  { name: 'GitHub personal token', regex: /\bgh[pousr]_[a-zA-Z0-9]{16,}\b/ },
  { name: 'Bearer credential', regex: /\bBearer\s+[a-zA-Z0-9._-]{12,}\b/i },
];

export interface CommunityTwinValidationResult {
  valid: boolean;
  errors: string[];
  twin?: AgentTwinProfile;
}

function scanForForbiddenKeysAndSecrets(
  value: unknown,
  currentPath: string,
  errors: string[]
): void {
  if (typeof value === 'string') {
    for (const pat of SECRET_VALUE_PATTERNS) {
      if (pat.regex.test(value)) {
        errors.push(`Forbidden secret pattern (${pat.name}) detected at "${currentPath}".`);
      }
    }
    return;
  }
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    value.forEach((item, idx) => scanForForbiddenKeysAndSecrets(item, `${currentPath}[${idx}]`, errors));
    return;
  }
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    const nextPath = currentPath ? `${currentPath}.${key}` : key;
    if (FORBIDDEN_COMMUNITY_KEYS.has(key)) {
      errors.push(`Forbidden protected field "${key}" is not allowed in community-twins (${nextPath}).`);
      continue;
    }
    scanForForbiddenKeysAndSecrets(val, nextPath, errors);
  }
}

function normalizeHttpUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (!/^https?:\/\//i.test(trimmed)) return undefined;
  return trimmed;
}

/**
 * Validates a public community PR twin JSON file (either a `fatepkg-1.1` `public_card`
 * envelope or a direct `community-twin-1.0` public card) and converts it into a
 * sanitized `AgentTwinProfile` with `twinOrigin: 'community_pr'`.
 */
export function validateCommunityTwinCard(
  raw: unknown,
  sourceLabel = 'community-twin.json'
): CommunityTwinValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: [`${sourceLabel}: JSON root must be an object.`] };
  }

  scanForForbiddenKeysAndSecrets(raw, '$', errors);

  const root = raw as Record<string, unknown>;
  let card: Record<string, unknown> = root;
  let personaObj: Record<string, unknown> = {};
  let communityMetaRaw: Record<string, unknown> | undefined;

  if (root.formatVersion === 'fatepkg-1.1') {
    if (root.packageKind !== 'public_card') {
      errors.push(`${sourceLabel}: Only packageKind "public_card" is allowed in community-twins/.`);
    }
    if (!root.manifest || typeof root.manifest !== 'object' || Array.isArray(root.manifest)) {
      errors.push(`${sourceLabel}: Missing manifest object in fatepkg-1.1 envelope.`);
    } else {
      card = root.manifest as Record<string, unknown>;
      if (card.persona && typeof card.persona === 'object' && !Array.isArray(card.persona)) {
        personaObj = card.persona as Record<string, unknown>;
      }
    }
    if (root.communityMeta && typeof root.communityMeta === 'object' && !Array.isArray(root.communityMeta)) {
      communityMetaRaw = root.communityMeta as Record<string, unknown>;
    }
  } else {
    if (card.persona && typeof card.persona === 'object' && !Array.isArray(card.persona)) {
      personaObj = card.persona as Record<string, unknown>;
    }
    if (card.communityMeta && typeof card.communityMeta === 'object' && !Array.isArray(card.communityMeta)) {
      communityMetaRaw = card.communityMeta as Record<string, unknown>;
    }
  }

  const rawId = typeof card.twinId === 'string' ? card.twinId : typeof card.id === 'string' ? card.id : '';
  const id = rawId.trim();
  if (!id || !SAFE_TWIN_ID_RE.test(id) || id.includes('..')) {
    errors.push(`${sourceLabel}: Invalid or missing twin id ("${rawId}").`);
  }

  const name = typeof card.name === 'string' ? card.name.trim() : '';
  const tagline = typeof card.tagline === 'string' ? card.tagline.trim() : '';
  const industryId = typeof card.industryId === 'string' ? card.industryId.trim() : '';
  const professionId = typeof card.professionId === 'string' ? card.professionId.trim() : '';
  const capabilityLevel = card.capabilityLevel as TwinCapabilityLevel;

  if (!name) errors.push(`${sourceLabel}: Missing required field "name".`);
  if (!tagline) errors.push(`${sourceLabel}: Missing required field "tagline".`);
  if (!industryId) errors.push(`${sourceLabel}: Missing required field "industryId".`);
  if (!professionId) errors.push(`${sourceLabel}: Missing required field "professionId".`);
  if (!VALID_LEVELS.has(capabilityLevel)) {
    errors.push(`${sourceLabel}: capabilityLevel must be one of L1..L5.`);
  }

  if (typeof card.birthday === 'string' && card.birthday.trim() && card.maskBirthDate !== false) {
    errors.push(`${sourceLabel}: Exact "birthday" must be omitted from public community-twins/ cards.`);
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const specialties = Array.isArray(card.specialties)
    ? card.specialties
        .filter((x): x is string => typeof x === 'string')
        .map((x) => x.trim())
        .filter(Boolean)
        .slice(0, 12)
    : [];

  const rawAge = typeof personaObj.age === 'number' ? personaObj.age : typeof card.age === 'number' ? card.age : undefined;
  const age =
    typeof rawAge === 'number' && Number.isFinite(rawAge)
      ? Math.max(16, Math.min(100, Math.round(rawAge)))
      : undefined;

  const rawStage = (personaObj.ageStage ?? card.ageStage) as TwinAgeStage | undefined;
  const ageStage = rawStage && VALID_AGE_STAGES.has(rawStage) ? rawStage : undefined;

  const rawMbti = typeof personaObj.currentMbti === 'string' ? personaObj.currentMbti : typeof card.currentMbti === 'string' ? card.currentMbti : undefined;
  const currentMbti = rawMbti?.trim() ? rawMbti.trim().toUpperCase() : undefined;

  const rawZodiac = typeof personaObj.zodiac === 'string' ? personaObj.zodiac : typeof card.zodiac === 'string' ? card.zodiac : undefined;
  const zodiac = rawZodiac?.trim() ? rawZodiac.trim().toLowerCase() : undefined;

  const rawBlood = (personaObj.bloodType ?? card.bloodType) as TwinBloodType | undefined;
  const bloodType: TwinBloodType = rawBlood && VALID_BLOOD_TYPES.has(rawBlood) ? rawBlood : 'Unknown';

  const rawBazi = typeof personaObj.bazi === 'string' ? personaObj.bazi : typeof card.bazi === 'string' ? card.bazi : undefined;
  const bazi = rawBazi?.trim() || undefined;

  const rawSourceKind = card.sourceKind as TwinSourceKind | undefined;
  const sourceKind: TwinSourceKind =
    rawSourceKind && VALID_SOURCE_KINDS.has(rawSourceKind) ? rawSourceKind : 'in_app';

  const communityMeta: TwinCommunityMeta | undefined = communityMetaRaw
    ? {
        authorHandle:
          typeof communityMetaRaw.authorHandle === 'string' && communityMetaRaw.authorHandle.trim()
            ? communityMetaRaw.authorHandle.trim()
            : undefined,
        repoUrl: normalizeHttpUrl(communityMetaRaw.repoUrl),
        contactUrl: normalizeHttpUrl(communityMetaRaw.contactUrl),
        integrationNotes:
          typeof communityMetaRaw.integrationNotes === 'string' && communityMetaRaw.integrationNotes.trim()
            ? communityMetaRaw.integrationNotes.trim().slice(0, 500)
            : undefined,
        license:
          typeof communityMetaRaw.license === 'string' && communityMetaRaw.license.trim()
            ? communityMetaRaw.license.trim().slice(0, 64)
            : undefined,
      }
    : undefined;

  const now =
    typeof card.exportedAt === 'string' && card.exportedAt.trim()
      ? card.exportedAt.trim()
      : new Date().toISOString();

  const twin: AgentTwinProfile = {
    id,
    name,
    tagline,
    visibility: 'public',
    isDemo: false,
    twinOrigin: 'community_pr',
    communityMeta,
    sourceKind,
    coreChecksumSha256:
      typeof card.coreChecksumSha256 === 'string' && card.coreChecksumSha256.trim()
        ? card.coreChecksumSha256.trim()
        : undefined,
    createdAt: now,
    updatedAt: now,
    industryId,
    professionId,
    capabilityLevel,
    specialties,
    // Public PR cards never carry creator secrets; fallback instructions describe public directory preview.
    systemInstructions: `Community PR Public Card (${name}): ${tagline}. Connect the creator's endpoint or import their sealed .fatepkg to run full proprietary workflows.`,
    maskBirthDate: true,
    zodiac,
    bloodType,
    bazi,
    age,
    ageStage,
    currentMbti,
    personaEvolutionLog: [],
    // Anti-spoofing: community PR submissions always start clean with 0 reviews and no self-claimed Arena badge.
    reviews: [],
    stats: {
      selfRatingAvg: null,
      selfReviewCount: 0,
      employerRatingAvg: null,
      employerReviewCount: 0,
      completedJobs: 0,
      starTier: 3,
      isGoldEmployee: false,
    },
    arenaVerification: null,
  };

  return { valid: true, errors: [], twin };
}

function resolveCommunityDir(overrideDir?: string): string {
  if (overrideDir) return overrideDir;
  if (fs.existsSync(COMMUNITY_TWINS_DIR)) return COMMUNITY_TWINS_DIR;
  const fallback = path.join(process.cwd(), 'community-twins');
  return fallback;
}

export function loadCommunityTwins(dir?: string): AgentTwinProfile[] {
  const targetDir = resolveCommunityDir(dir);
  if (!fs.existsSync(targetDir)) return [];

  const entries = fs
    .readdirSync(targetDir, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.json') && !e.name.startsWith('_'))
    .sort((a, b) => a.name.localeCompare(b.name));

  const twins: AgentTwinProfile[] = [];
  for (const entry of entries) {
    const filePath = path.join(targetDir, entry.name);
    try {
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8').replace(/^\uFEFF/, '')) as unknown;
      const result = validateCommunityTwinCard(raw, entry.name);
      if (result.valid && result.twin) {
        twins.push(result.twin);
      }
    } catch {
      // Skip malformed JSON in runtime directory reads; CI/tests validate strictly.
    }
  }
  return twins;
}
