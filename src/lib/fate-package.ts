import crypto from 'node:crypto';
import {
  exportManifestPreview,
  upsertAgentTwin,
} from './agent-twins';
import type {
  AgentTwinProfile,
  FatePackageEnvelope,
  FatePackageKind,
  FateSealedCorePayload,
  TwinSourceKind,
  TwinUpstreamProtocol,
} from './types';

const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };
const KEY_LEN = 32;
const SALT_LEN = 16;
const IV_LEN = 12;
const MIN_PASSPHRASE_LEN = 8;

interface SealedPlaintextCore {
  systemInstructions: string;
  sourceKind: TwinSourceKind;
  upstreamEndpointUrl?: string;
  upstreamProtocol?: TwinUpstreamProtocol;
  upstreamModel?: string;
  upstreamAuthHeaderName?: string;
  upstreamAuthToken?: string;
}

export interface ExportFatePackageOptions {
  packageKind: FatePackageKind;
  passphrase?: string;
  includeUpstream?: boolean;
}

function sha256Hex(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf-8').digest('hex');
}

export function exportFatePackage(
  twin: AgentTwinProfile,
  options: ExportFatePackageOptions
): FatePackageEnvelope {
  const manifest = exportManifestPreview(twin);

  if (options.packageKind === 'public_card') {
    return {
      formatVersion: 'fatepkg-1.1',
      packageKind: 'public_card',
      manifest,
    };
  }

  const passphrase = (options.passphrase ?? '').trim();
  if (passphrase.length < MIN_PASSPHRASE_LEN) {
    throw new Error(`加密口令至少需要 ${MIN_PASSPHRASE_LEN} 个字符 / Passphrase must be at least ${MIN_PASSPHRASE_LEN} characters.`);
  }

  const includesUpstream = Boolean(options.includeUpstream && twin.upstreamEndpointUrl);
  const rawSourceKind: TwinSourceKind =
    twin.sourceKind ??
    (twin.upstreamEndpointUrl
      ? 'external_endpoint'
      : twin.bundleId
        ? 'distilled_bundle'
        : 'in_app');

  // If upstream creds are excluded, fall back sourceKind to in_app so imports succeed standalone
  const safeSourceKind: TwinSourceKind =
    includesUpstream || rawSourceKind !== 'external_endpoint'
      ? rawSourceKind === 'distilled_bundle'
        ? 'in_app'
        : rawSourceKind
      : 'in_app';

  const plaintextPayload: SealedPlaintextCore = {
    systemInstructions: twin.systemInstructions || '',
    sourceKind: safeSourceKind,
    ...(includesUpstream
      ? {
          upstreamEndpointUrl: twin.upstreamEndpointUrl,
          upstreamProtocol: twin.upstreamProtocol,
          upstreamModel: twin.upstreamModel,
          upstreamAuthHeaderName: twin.upstreamAuthHeaderName,
          upstreamAuthToken: twin.upstreamAuthToken,
        }
      : {}),
  };

  const plaintextJson = JSON.stringify(plaintextPayload);
  const sealedChecksumSha256 = sha256Hex(plaintextJson);

  const salt = crypto.randomBytes(SALT_LEN);
  const iv = crypto.randomBytes(IV_LEN);
  const key = crypto.scryptSync(passphrase, salt, KEY_LEN, SCRYPT_PARAMS);

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintextJson, 'utf-8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const encryptedCore: FateSealedCorePayload = {
    kdf: 'scrypt',
    cipher: 'aes-256-gcm',
    saltBase64: salt.toString('base64'),
    ivBase64: iv.toString('base64'),
    authTagBase64: authTag.toString('base64'),
    ciphertextBase64: encrypted.toString('base64'),
    sealedChecksumSha256,
    includesUpstream,
  };

  return {
    formatVersion: 'fatepkg-1.1',
    packageKind: 'sealed_core',
    manifest,
    encryptedCore,
  };
}

function assertValidEnvelope(raw: unknown): FatePackageEnvelope {
  if (!raw || typeof raw !== 'object') {
    throw new Error('无效的 .fatepkg 数据结构 / Invalid .fatepkg JSON object.');
  }
  const env = raw as Partial<FatePackageEnvelope>;
  if (env.formatVersion !== 'fatepkg-1.1') {
    throw new Error('不支持的 .fatepkg 版本（需为 fatepkg-1.1）/ Unsupported .fatepkg formatVersion.');
  }
  if (env.packageKind !== 'public_card' && env.packageKind !== 'sealed_core') {
    throw new Error('无效的 packageKind / Invalid packageKind.');
  }
  const m = env.manifest;
  if (!m || !m.name?.trim() || !m.tagline?.trim() || !m.industryId?.trim() || !m.professionId?.trim() || !m.capabilityLevel) {
    throw new Error('manifest 缺少必要字段 / Manifest is missing required fields.');
  }
  if (env.packageKind === 'sealed_core' && !env.encryptedCore) {
    throw new Error('sealed_core 缺少 encryptedCore 密文块 / Missing encryptedCore payload.');
  }
  return env as FatePackageEnvelope;
}

export async function importFatePackage(
  rawEnvelope: unknown,
  options: {
    passphrase?: string;
    visibility?: 'private' | 'public';
    twinsRootDir?: string;
  } = {}
): Promise<AgentTwinProfile> {
  const envelope = assertValidEnvelope(rawEnvelope);
  const m = envelope.manifest;
  const visibility = options.visibility === 'public' ? 'public' : 'private';
  const freshTwinId = `twin_pkg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

  if (envelope.packageKind === 'public_card') {
    const placeholderInstructions = [
      `Imported public template card: ${m.name} (${m.industryId} / ${m.professionId}, ${m.capabilityLevel}).`,
      'Replace these placeholder instructions with your own domain methodology or bind an external Agent upstream.',
    ].join('\n');

    return upsertAgentTwin(
      {
        id: freshTwinId,
        name: m.name,
        tagline: m.tagline,
        visibility,
        sourceKind: 'in_app',
        industryId: m.industryId,
        professionId: m.professionId,
        capabilityLevel: m.capabilityLevel,
        specialties: m.specialties ?? [],
        systemInstructions: placeholderInstructions,
        age: m.persona?.age,
        ageStage: m.persona?.ageStage,
        currentMbti: m.persona?.currentMbti,
        zodiac: m.persona?.zodiac,
        bloodType: m.persona?.bloodType,
        bazi: m.persona?.bazi,
        maskBirthDate: true,
        evolutionNote: `Imported public card (.fatepkg-1.1, ref=${m.coreChecksumSha256?.slice(0, 12) || 'none'})`,
      },
      { twinsRootDir: options.twinsRootDir }
    );
  }

  const passphrase = (options.passphrase ?? '').trim();
  if (!passphrase) {
    throw new Error('导入加密迁移包需要提供解密口令 / Passphrase is required to unlock sealed_core.');
  }

  const core = envelope.encryptedCore!;
  if (core.kdf !== 'scrypt' || core.cipher !== 'aes-256-gcm') {
    throw new Error('不支持的加密参数 / Unsupported KDF or cipher.');
  }

  let plaintextJson: string;
  try {
    const salt = Buffer.from(core.saltBase64, 'base64');
    const iv = Buffer.from(core.ivBase64, 'base64');
    const authTag = Buffer.from(core.authTagBase64, 'base64');
    const ciphertext = Buffer.from(core.ciphertextBase64, 'base64');
    const key = crypto.scryptSync(passphrase, salt, KEY_LEN, SCRYPT_PARAMS);

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    plaintextJson = decrypted.toString('utf-8');
  } catch {
    throw new Error('口令错误或 .fatepkg 加密包已被篡改 / Invalid passphrase or tampered .fatepkg archive.');
  }

  const computedHash = sha256Hex(plaintextJson);
  if (core.sealedChecksumSha256 && computedHash !== core.sealedChecksumSha256) {
    throw new Error('口令错误或 .fatepkg 加密包已被篡改 / Invalid passphrase or tampered .fatepkg archive.');
  }

  let payload: SealedPlaintextCore;
  try {
    payload = JSON.parse(plaintextJson) as SealedPlaintextCore;
  } catch {
    throw new Error('解密后的内核格式异常 / Decrypted core payload is invalid JSON.');
  }

  const hasUpstream = Boolean(payload.upstreamEndpointUrl && /^https?:\/\//i.test(payload.upstreamEndpointUrl));

  return upsertAgentTwin(
    {
      id: freshTwinId,
      name: m.name,
      tagline: m.tagline,
      visibility,
      sourceKind: hasUpstream ? 'external_endpoint' : payload.sourceKind === 'distilled_skill_md' ? 'distilled_skill_md' : 'in_app',
      industryId: m.industryId,
      professionId: m.professionId,
      capabilityLevel: m.capabilityLevel,
      specialties: m.specialties ?? [],
      systemInstructions: payload.systemInstructions,
      ...(hasUpstream
        ? {
            upstreamEndpointUrl: payload.upstreamEndpointUrl,
            upstreamProtocol: payload.upstreamProtocol ?? 'openai_compatible',
            upstreamModel: payload.upstreamModel,
            upstreamAuthHeaderName: payload.upstreamAuthHeaderName,
            upstreamAuthToken: payload.upstreamAuthToken,
          }
        : {}),
      age: m.persona?.age,
      ageStage: m.persona?.ageStage,
      currentMbti: m.persona?.currentMbti,
      zodiac: m.persona?.zodiac,
      bloodType: m.persona?.bloodType,
      bazi: m.persona?.bazi,
      maskBirthDate: true,
      evolutionNote: 'Imported from AES-256-GCM sealed .fatepkg-1.1 (reviews reset for anti-spoofing)',
    },
    { twinsRootDir: options.twinsRootDir }
  );
}
