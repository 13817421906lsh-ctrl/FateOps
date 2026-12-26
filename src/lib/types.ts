export type PlanetKey = 'sun' | 'moon' | 'rising' | 'mercury' | 'mars';

export type Rarity = 'R' | 'SR' | 'SSR';

export interface MbtiTrait {
  name: string;
  group: string;
  dominantFunctions: string;
  baseTemperature: number;
  cognitiveWorkflow: string;
  informationFocus: string;
  blindSpot: string;
  checklist: string[];
  antiPatterns: string[];
  bestFor: string[];
}

export interface PlanetRole {
  name: string;
  dimension: string;
  weight: number;
}

export interface ZodiacSignTrait {
  name: string;
  element: string;
  modality: string;
  tempOffset: number;
  placements: Record<PlanetKey, string>;
}

export interface AstrologyDB {
  planetRoles: Record<PlanetKey, PlanetRole>;
  signs: Record<string, ZodiacSignTrait>;
}

export type NatalChart = Record<PlanetKey, string>;

export interface BaziStem {
  name: string;
  element: string;
  polarity: string;
  perkName: string;
  tempOffset: number;
  modifier: string;
}

export interface BaziBranch {
  name: string;
  group: string;
  hiddenStems: string[];
  perkName: string;
  modifier: string;
}

export interface BaziTenGod {
  name: string;
  category: string;
  perkName: string;
  tempOffset: number;
  modifier: string;
}

export interface BaziStrength {
  name: string;
  perkName: string;
  modifier: string;
}

export interface BaziDB {
  stems: Record<string, BaziStem>;
  branches: Record<string, BaziBranch>;
  tenGods: Record<string, BaziTenGod>;
  strength: Record<string, BaziStrength>;
}

export interface BaziProfile {
  stem: string;
  branch: string;
  tenGod: string;
  strength: string;
}

export interface BloodTypeTrait {
  name: string;
  perkName: string;
  tempOffset: number;
  normalMode: string;
  stressMode: string;
  debateMode: string;
}

export interface SynergyDef {
  id: string;
  title: string;
  rarity: 'SR' | 'SSR';
  matchCondition: {
    mbti: string[];
    baziTenGods: string[];
    zodiac: string[];
  };
  bonusPrompt: string;
}

export interface MatchedSynergy {
  id: string;
  title: string;
  rarity: 'SR' | 'SSR';
  bonusPrompt: string;
}

export interface TaskPreset {
  id: string;
  name: string;
  recommendedMbti: string[];
  rationale: string;
}

export interface TraitsDB {
  schemaVersion: string;
  edition?: string;
  description: string;
  mbti: Record<string, MbtiTrait>;
  astrology: AstrologyDB;
  bazi: BaziDB;
  bloodType: Record<string, BloodTypeTrait>;
  conflictRules: string[];
  synergies: SynergyDef[];
  taskPresets: TaskPreset[];
}

export interface RubricItem {
  id: string;
  criterion: string;
  weight: 'hard' | 'soft';
}

export type SlotStatus = 'pending' | 'dispatched' | 'running' | 'completed' | 'error';

export type TaskMode = 'race' | 'orchestrate';

export type TaskStatus = 'created' | 'recruited' | 'dispatched' | 'running' | 'completed' | 'judged' | 'promoted';

export interface TokenUsage {
  prompt: number;
  completion: number;
}

export interface AgentSlot {
  slotId: string;
  employeeId: string;
  codename: string;
  mbti: string;
  astrology: NatalChart;
  bloodType: string;
  bazi: BaziProfile;
  rarity: Rarity;
  synergy: MatchedSynergy | null;
  stars: number;
  isFromRoster: boolean;
  status: SlotStatus;
  effectiveTemperature: number;
  dispatchFile: string;
  outputFile: string;
  executionMode?: 'bridge' | 'provider';
  providerId?: string;
  providerLabel?: string;
  updatedAt?: string;
  errorMessage?: string;
  tokenUsage?: TokenUsage;
  skillId?: string;
  skillAlias?: string;
  skillDisplayName?: string;
  twinId?: string;
  twinName?: string;
}

export interface SkillEmployeeBundle {
  id: string;
  displayName: string;
  anonymousAlias: string;
  skillDir: string;
  hasCasebook: boolean;
  hasVoice: boolean;
  hasFidelity: boolean;
  skillCharCount: number;
}

export interface FiredRecord {
  slotId: string;
  employeeId: string;
  codename: string;
  mbti: string;
  reason: string;
  handoffFile: string;
  handoffDispatchFile: string;
  handoffReady: boolean;
  firedAt: string;
}

export interface GateResult {
  command: string;
  exitCode: number;
  passed: boolean;
  outputSnippet: string;
  checkedAt: string;
}

export interface TaskMeta {
  id: string;
  title: string;
  mode?: TaskMode;
  status: TaskStatus;
  createdAt: string;
  updatedAt?: string;
  slotCount: number;
  presetId?: string;
  presetName?: string;
  recommendedMbti?: string[];
  rubric: RubricItem[];
  slots: AgentSlot[];
  firedHistory: FiredRecord[];
  promotedSlotId?: string;
  promotedEmployeeId?: string;
  promotedAt?: string;
  rubricDispatchFile?: string;
  judgeDispatchFile?: string;
  promoteDispatchFile?: string;
  skillIds?: string[];
  anonymizeForReferee?: boolean;
  gateCommand?: string;
  regressionGuard?: string;
  gateResult?: GateResult;
}

export interface RefereeCheck {
  rubricId: string;
  pass: boolean;
  note: string;
}

export type RefereeVerdict = 'RECOMMEND_PROMOTE' | 'BORDERLINE' | 'RECOMMEND_FIRE';

export interface RefereeEvaluation {
  slotId: string;
  passedCount: number;
  totalCount: number;
  verdict: RefereeVerdict;
  checks: RefereeCheck[];
  fatalFlaws: string[];
  standoutInsight: string;
}

export interface DivergenceItem {
  dimension: string;
  positions: Record<string, string>;
  refereeNote: string;
}

export type RecommendedAction = 'synthesize_directly' | 'fire_and_retry';

export interface RefereeReport {
  recommendedAction?: RecommendedAction;
  preservedClaims?: string[];
  gateResult?: GateResult;
  generatedAt: string;
  evaluations: RefereeEvaluation[];
  consensusPoints: string[];
  divergenceMatrix: DivergenceItem[];
}

export interface EmployeeMemory {
  taskTitle: string;
  lesson: string;
  earnedAt: string;
  sourceTaskId?: string;
  pendingRefine?: boolean;
}

export interface VerifiedArenaMeta {
  benchmarkVersion: string;
  winRate: number;
  fireRate: number;
  sampleSize: number;
  verifiedAt: string;
}

export interface RosterEmployee {
  cardVersion?: string;
  id: string;
  codename: string;
  mbti: string;
  astrology: NatalChart;
  bloodType: string;
  bazi: BaziProfile;
  rarity: Rarity;
  synergy: MatchedSynergy | null;
  stars: number;
  wins: number;
  tasksCompleted: number;
  modelTier: 'default' | 'strong';
  domain?: string;
  author?: string;
  license?: string;
  memories: EmployeeMemory[];
  verifiedArena?: VerifiedArenaMeta | null;
  createdAt: string;
}

export interface RosterFile {
  schemaVersion: string;
  description?: string;
  employees: RosterEmployee[];
}

export type AgentAdapterKind = 'openai_compatible' | 'local_cli' | 'webhook';

interface BaseAgentConfig {
  id: string;
  name: string;
  kind: AgentAdapterKind;
  enabled: boolean;
  timeoutMs?: number; // default 180_000
}

export interface OpenAICompatibleAgentConfig extends BaseAgentConfig {
  kind: 'openai_compatible';
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature?: number;
  isReferee?: boolean;
  createdAt?: string;
}

export interface LocalCliAgentConfig extends BaseAgentConfig {
  kind: 'local_cli';
  command: string;             // e.g. "claude" | "codex" | "python"
  args: string[];              // e.g. ["-p", "--output-format", "text"]
  inputMode: 'stdin' | 'file'; // default "stdin"; "file" replaces {{prompt_file}} in args
  cwd?: string;
  envAllowlist?: string[];     // only pass allowlisted env vars
  isReferee?: boolean;
  createdAt?: string;
}

export interface WebhookAgentConfig extends BaseAgentConfig {
  kind: 'webhook';
  url: string;
  authHeader?: string;         // e.g. "Bearer sk-xxx"
  hmacSecret?: string;         // if set, attaches X-FateOps-Signature (sha256=<hex>)
  responsePath?: string;       // dot-path into JSON response, default "content"
  isReferee?: boolean;
  createdAt?: string;
}

export type AgentProviderConfig =
  | OpenAICompatibleAgentConfig
  | LocalCliAgentConfig
  | WebhookAgentConfig;

export interface AgentInvocation {
  taskId: string;
  slotId: string;
  systemPrompt: string;
  userPrompt: string;
  timeoutMs?: number;
}

export interface AgentRunResult {
  content: string;
  adapterKind: AgentAdapterKind;
  durationMs: number;
  exitCode?: number;
  stderrSnippet?: string;
}

export type LocalProviderConfig = AgentProviderConfig;

export interface PublicProviderSummary {
  id: string;
  name: string;
  kind: AgentAdapterKind;
  enabled: boolean;
  timeoutMs?: number;
  baseUrl: string;
  model: string;
  hasApiKey: boolean;
  maskedApiKey: string;
  source: 'local' | 'env';
  isReferee?: boolean;
  command?: string;
  args?: string[];
  inputMode?: 'stdin' | 'file';
  cwd?: string;
  envAllowlist?: string[];
  url?: string;
  hasAuthHeader?: boolean;
  maskedAuthHeader?: string;
  hasHmacSecret?: boolean;
  responsePath?: string;
}

export interface EngineStatus {
  mode: 'bridge' | 'byok';
  hasByok: boolean;
  defaultModel: string | null;
  strongModel: string | null;
  refereeModel: string | null;
  providerCount: number;
  workspaceRoot: string;
}

export interface HandoffFileInfo {
  filename: string;
  relativePath: string;
  content: string;
  updatedAt: string;
}

export interface DispatchFileInfo {
  filename: string;
  relativePath: string;
  absolutePath: string;
  category: 'slot' | 'master' | 'referee' | 'handoff' | 'promote' | 'rubric' | 'other';
  content: string;
  updatedAt: string;
}

export interface TaskSummary {
  id: string;
  title: string;
  mode?: TaskMode;
  status: TaskStatus;
  slotCount: number;
  activeSlots: number;
  completedSlots: number;
  presetName?: string;
  hasReport: boolean;
  hasFinalMerged: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface DispatchCommands {
  allSlots: string;
  pendingSlots: string;
  bySlot: Record<string, string>;
  judge: string | null;
  rubric: string | null;
  handoffByFile: Record<string, string>;
  promote: string | null;
}

export interface TaskDetailResponse {
  meta: TaskMeta;
  briefContent: string;
  slotOutputs: Record<string, string>;
  handoffs: HandoffFileInfo[];
  dispatchFiles: DispatchFileInfo[];
  report: RefereeReport | null;
  reportError: string | null;
  finalMerged: string | null;
  dispatchCommands: DispatchCommands;
  taskDir: string;
  syncedAt: string;
}

export type SubtaskStatus =
  | 'queued'
  | 'working'
  | 'review'
  | 'revise_requested'
  | 'done'
  | 'stale'
  | 'failed';

export interface SubtaskFeedback {
  id: string;
  comment: string;
  createdAt: string;
  resolved?: boolean;
}

export interface WorktreeSandboxInfo {
  taskId: string;
  slotId: string;
  worktreeDir: string;
  branchOrCommit: string;
  createdAt: string;
}

export interface SubtaskNode {
  id: string;
  title: string;
  objective: string;
  dependsOn: string[];
  rubric: RubricItem[];
  suggestedMbti?: string;
  providerId?: string;
  skillId?: string;
  twinId?: string;
  twinName?: string;
  status: SubtaskStatus;
  attempt: number;
  revisionCount: number;
  maxRevisions: number;
  lastError?: string;
  updatedAt?: string;
  worktree?: WorktreeSandboxInfo;
}

export interface OrchestrationPlan {
  taskId: string;
  schemaVersion: string;
  maxConcurrency: number;
  generatedAt: string;
  updatedAt: string;
  coordinatorNotes?: string;
  subtasks: SubtaskNode[];
  finalOutputReady?: boolean;
}

// v0.4.0 — Portable Agent Bundle Spec (Blueprint vs. Company Memory Separation)
export interface AgentBundleManifest {
  schemaVersion: '1.0';
  id: string;
  version: string;
  authorAlias: string;
  license: string;
  cognitiveTags: string[];
  entrypointSkill: string;
  checksumSha256: string;
  displayName?: string;
  description?: string;
  updatedAt?: string;
}

export interface AgentBundleSummary {
  manifest: AgentBundleManifest;
  bundleDir: string;
  computedChecksumSha256: string;
  checksumValid: boolean;
  clientScopes: string[];
  referenceCount: number;
  valid: boolean;
  error?: string;
}

// v0.4.0 — Public Benchmark Arena Foundation
export interface ArenaRubricCheck {
  id: string;
  criterion: string;
  checkType: 'binary' | 'red_herring';
  weight?: number;
  module?: string;
}

export interface ArenaBenchmarkCase {
  id: string;
  version: string;
  title: string;
  domain: string;
  difficulty: 'medium' | 'hard' | 'expert';
  briefText: string;
  recommendedMbti?: string[];
  baselinePassRate: number;
  rubricChecks: ArenaRubricCheck[];
  redHerringIds: string[];
  tags?: string[];
}

export interface ArenaRubricResultInput {
  id: string;
  passed: boolean;
  note?: string;
}

export interface ArenaRunRecord {
  runId: string;
  caseId: string;
  caseVersion: string;
  agentAlias: string;
  twinId?: string;
  taskId?: string;
  modelLabel?: string;
  passedCount: number;
  totalChecks: number;
  falsePositiveCount: number;
  passRate: number;
  netGainVsBaseline: number;
  blindMode: boolean;
  resultHash: string;
  recordedAt: string;
}

// v1.0-pivot — Bilingual (ZH/EN) Agent Digital Twin Directory & User-Rating Promotion
export type Locale = 'zh' | 'en';

export type TwinCapabilityLevel = 'L1' | 'L2' | 'L3' | 'L4' | 'L5';

export type TwinAgeStage = 'early_career' | 'mid_career' | 'veteran';

export type TwinBloodType = 'A' | 'B' | 'AB' | 'O' | 'Unknown';

export type TwinVisibility = 'private' | 'public';

export interface PersonaEvolutionEntry {
  updatedAt: string;
  age?: number;
  mbti?: string;
  note?: string;
}

export interface AgentTwinReview {
  id: string;
  reviewerType: 'creator_self' | 'employer';
  stars: 1 | 2 | 3 | 4 | 5;
  dimensions: string[];
  comment: string;
  taskSummary?: string;
  createdAt: string;
}

export interface AgentTwinStats {
  selfRatingAvg: number | null;
  selfReviewCount: number;
  employerRatingAvg: number | null;
  employerReviewCount: number;
  completedJobs: number;
  starTier: 1 | 2 | 3 | 4 | 5;
  isGoldEmployee: boolean;
}

export type TwinSourceKind =
  | 'in_app'
  | 'distilled_bundle'
  | 'distilled_skill_md'
  | 'external_endpoint';

export type TwinUpstreamProtocol = 'openai_compatible' | 'webhook';

export type TwinOrigin = 'sample_template' | 'community_pr' | 'local_user';

export interface TwinCommunityMeta {
  authorHandle?: string;
  repoUrl?: string;
  contactUrl?: string;
  integrationNotes?: string;
  license?: string;
}

export interface AgentTwinProfile {
  id: string;
  name: string;
  tagline: string;
  visibility: TwinVisibility;
  isDemo?: boolean;
  twinOrigin?: TwinOrigin;
  communityMeta?: TwinCommunityMeta;
  sourceKind?: TwinSourceKind;
  coreChecksumSha256?: string;
  createdAt: string;
  updatedAt: string;

  // Professional Layer
  industryId: string;
  professionId: string;
  capabilityLevel: TwinCapabilityLevel;
  specialties: string[];
  systemInstructions: string;

  // Protected Backend & External Upstream Binding (Creator-only, never exposed publicly)
  providerId?: string;
  bundleId?: string;
  upstreamEndpointUrl?: string;
  upstreamProtocol?: TwinUpstreamProtocol;
  upstreamModel?: string;
  upstreamAuthHeaderName?: string;
  upstreamAuthToken?: string;

  // Innate & Dynamic Persona Layer
  birthday?: string; // YYYY-MM-DD (masked when public & maskBirthDate=true)
  maskBirthDate: boolean;
  zodiac?: string;
  bloodType?: TwinBloodType;
  bazi?: string;
  age?: number;
  ageStage?: TwinAgeStage;
  currentMbti?: string;
  personaEvolutionLog?: PersonaEvolutionEntry[];

  // User-Rating & Gold Promotion Layer
  reviews: AgentTwinReview[];
  stats: AgentTwinStats;

  // v1.2.0 — Public Objective Arena Verification Badge
  arenaVerification?: TwinArenaVerification | null;
}

export interface TwinArenaVerification {
  caseId: string;
  caseVersion: string;
  caseTitle: string;
  passedCount: number;
  totalChecks: number;
  falsePositiveCount: number;
  passRate: number;
  netGainVsBaseline: number;
  resultHash: string;
  adapterKind: string;
  verifiedAt: string;
}

// v1.0.1 & v1.0.2 — Public Manifest vs. Protected Core & Upstream Isolation
export type PublicAgentTwinSummary = Omit<
  AgentTwinProfile,
  | 'systemInstructions'
  | 'providerId'
  | 'bundleId'
  | 'upstreamEndpointUrl'
  | 'upstreamProtocol'
  | 'upstreamModel'
  | 'upstreamAuthHeaderName'
  | 'upstreamAuthToken'
> & {
  hasProtectedCore: boolean;
  hasBundleAttached: boolean;
  hasExternalUpstream: boolean;
};

// v1.0.2 — Demand-Side Lease API Key Records
export interface TwinLeaseKeyRecord {
  id: string;
  twinId: string;
  label: string;
  keyHash: string;
  keyMasked: string;
  mode: TwinLeaseMode;
  maxCalls?: number;
  usedCalls: number;
  expiresAt?: string;
  revoked: boolean;
  createdAt: string;
  lastUsedAt?: string;
}

export type PublicTwinLeaseSummary = Omit<TwinLeaseKeyRecord, 'keyHash'>;

// v1.1.0 — Time-Bounded Lease Lifecycle, Gateway Audit Log & .fatepkg Exchange
export type TwinLeaseLifecycleStatus = 'active' | 'expired' | 'exhausted' | 'revoked';

export type GatewayAuditChannel = 'openai_proxy' | 'web_hire';

export interface GatewayAuditEntry {
  id: string;
  timestamp: string;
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
}

export interface GatewayAuditSummary {
  totalCalls: number;
  leakBlockedCount: number;
  deniedCount: number;
  errorCount: number;
}

export type FatePackageKind = 'public_card' | 'sealed_core';

export interface FateSealedCorePayload {
  kdf: 'scrypt';
  cipher: 'aes-256-gcm';
  saltBase64: string;
  ivBase64: string;
  authTagBase64: string;
  ciphertextBase64: string;
  sealedChecksumSha256: string;
  includesUpstream: boolean;
}

export interface FatePackageEnvelope {
  formatVersion: 'fatepkg-1.1';
  packageKind: FatePackageKind;
  manifest: FatePackageManifestPreview;
  encryptedCore?: FateSealedCorePayload;
}

export interface FatePackageManifestPreview {
  formatVersion: 'fatepkg-manifest-1.0';
  twinId: string;
  name: string;
  tagline: string;
  visibility: TwinVisibility;
  sourceKind: TwinSourceKind;
  industryId: string;
  professionId: string;
  capabilityLevel: TwinCapabilityLevel;
  specialties: string[];
  persona: {
    age?: number;
    ageStage?: TwinAgeStage;
    currentMbti?: string;
    zodiac?: string;
    bloodType?: TwinBloodType;
    bazi?: string;
  };
  stats: AgentTwinStats;
  arenaVerification?: TwinArenaVerification | null;
  coreChecksumSha256: string;
  encryptionReady: true;
  exportedAt: string;
}

export interface FatePackageCoreIntegrity {
  twinId: string;
  computedChecksumSha256: string;
  recordedChecksumSha256: string | null;
  valid: boolean;
}

// v1.0.1 — Lease-Ready Hire Gateway
export type TwinLeaseMode = 'local_free' | 'per_task' | 'monthly_lease';

export interface TwinLeaseOverride {
  mode?: TwinLeaseMode;
  expiresAt?: string;
  revoked?: boolean;
  remainingRuns?: number;
}

export interface TwinHireLeaseContext {
  employerId?: string;
  now?: Date;
  leaseOverride?: TwinLeaseOverride;
}

export interface TwinLeaseCheckResult {
  allowed: boolean;
  mode: TwinLeaseMode;
  expiresAt?: string;
  reason?: string;
}

export interface AgentTwinFilter {
  industry?: string;
  profession?: string;
  level?: TwinCapabilityLevel | '';
  mbti?: string;
  zodiac?: string;
  bloodType?: TwinBloodType | '';
  minAge?: number;
  maxAge?: number;
  goldOnly?: boolean;
  arenaVerifiedOnly?: boolean;
  q?: string;
  includePrivate?: boolean;
}
