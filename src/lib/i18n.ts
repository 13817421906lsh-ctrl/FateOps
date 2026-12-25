import type {
  Locale,
  TwinAgeStage,
  TwinBloodType,
  TwinCapabilityLevel,
} from './types';

export interface BilingualText {
  zh: string;
  en: string;
}

export interface ProfessionDef {
  id: string;
  label: BilingualText;
}

export interface IndustryDef {
  id: string;
  label: BilingualText;
  professions: ProfessionDef[];
}

export const INDUSTRIES: IndustryDef[] = [
  {
    id: 'engineering_construction',
    label: { zh: '工程与建筑', en: 'Engineering & Construction' },
    professions: [
      { id: 'mep_cost_estimator', label: { zh: '机电造价与招投标专家', en: 'MEP Cost & Tendering Specialist' } },
      { id: 'urban_renewal_pm', label: { zh: '城市更新与项目管理', en: 'Urban Renewal PM' } },
      { id: 'structural_qa', label: { zh: '工程合规与图审顾问', en: 'Design & Code QA Advisor' } },
    ],
  },
  {
    id: 'software_security',
    label: { zh: '软件与安全', en: 'Software & Security' },
    professions: [
      { id: 'cloud_ai_sec', label: { zh: '云与 AI 安全架构师', en: 'Cloud & AI Security Architect' } },
      { id: 'fullstack_lead', label: { zh: '全栈工程负责人', en: 'Full-Stack Tech Lead' } },
      { id: 'qa_harness', label: { zh: '自动化测试与门禁工程师', en: 'QA & Harness Engineer' } },
    ],
  },
  {
    id: 'growth_marketing',
    label: { zh: '商业与出海增长', en: 'Growth & Cross-Border Marketing' },
    professions: [
      { id: 'global_gtm', label: { zh: '海外 GTM 与增长策略师', en: 'Global GTM Strategist' } },
      { id: 'b2b_content', label: { zh: 'B2B 品牌与内容操盘手', en: 'B2B Brand & Content Lead' } },
      { id: 'pricing_ops', label: { zh: '定价与商业化顾问', en: 'Pricing & Monetization Advisor' } },
    ],
  },
  {
    id: 'legal_finance',
    label: { zh: '法务与财税', en: 'Legal & Finance' },
    professions: [
      { id: 'contract_counsel', label: { zh: '商业合同与风控法务', en: 'Commercial Contract Counsel' } },
      { id: 'tax_compliance', label: { zh: '跨境财税合规顾问', en: 'Cross-Border Tax Advisor' } },
    ],
  },
  {
    id: 'research_strategy',
    label: { zh: '投研与战略', en: 'Research & Strategy' },
    professions: [
      { id: 'equity_analyst', label: { zh: '行业与二级市场研究员', en: 'Sector & Equity Analyst' } },
      { id: 'corp_strategy', label: { zh: '企业战略与并购顾问', en: 'Corporate Strategy Advisor' } },
    ],
  },
];

export const CAPABILITY_TIERS: Record<TwinCapabilityLevel, BilingualText> = {
  L1: { zh: 'L1 · 助理级', en: 'L1 · Assistant' },
  L2: { zh: 'L2 · 专员级', en: 'L2 · Specialist' },
  L3: { zh: 'L3 · 资深级', en: 'L3 · Senior' },
  L4: { zh: 'L4 · 专家级', en: 'L4 · Expert' },
  L5: { zh: 'L5 · 首席金牌', en: 'L5 · Principal Gold' },
};

export const AGE_STAGES: Record<
  TwinAgeStage,
  { label: BilingualText; mentalModel: BilingualText }
> = {
  early_career: {
    label: { zh: '青年冲锋期 (20-29岁)', en: 'Early Career (20-29)' },
    mentalModel: {
      zh: '行动敏捷、敢于打破常规、对新技术与工具极度敏锐，偏好快速试错与直击痛点。',
      en: 'Fast-moving, tool-native, willing to challenge legacy assumptions and iterate rapidly.',
    },
  },
  mid_career: {
    label: { zh: '中坚攻坚期 (30-42岁)', en: 'Mid-Career (30-42)' },
    mentalModel: {
      zh: '兼顾一线实战与跨团队权衡，强调 ROI、落地路径、风险边界与可复核交付物。',
      en: 'Balances hands-on execution with trade-offs, ROI discipline, risk boundaries, and verifiable deliverables.',
    },
  },
  veteran: {
    label: { zh: '资深掌舵期 (43岁+)', en: 'Veteran Principal (43+)' },
    mentalModel: {
      zh: '久经沙场、直觉老辣，优先识别结构性陷阱与二阶后果，言简意赅且原则性强。',
      en: 'Battle-tested judgment focused on structural traps, second-order consequences, and calm executive clarity.',
    },
  },
};

export const ZODIAC_OPTIONS: Array<{ id: string; label: BilingualText }> = [
  { id: 'aries', label: { zh: '白羊座', en: 'Aries' } },
  { id: 'taurus', label: { zh: '金牛座', en: 'Taurus' } },
  { id: 'gemini', label: { zh: '双子座', en: 'Gemini' } },
  { id: 'cancer', label: { zh: '巨蟹座', en: 'Cancer' } },
  { id: 'leo', label: { zh: '狮子座', en: 'Leo' } },
  { id: 'virgo', label: { zh: '处女座', en: 'Virgo' } },
  { id: 'libra', label: { zh: '天秤座', en: 'Libra' } },
  { id: 'scorpio', label: { zh: '天蝎座', en: 'Scorpio' } },
  { id: 'sagittarius', label: { zh: '射手座', en: 'Sagittarius' } },
  { id: 'capricorn', label: { zh: '摩羯座', en: 'Capricorn' } },
  { id: 'aquarius', label: { zh: '水瓶座', en: 'Aquarius' } },
  { id: 'pisces', label: { zh: '双鱼座', en: 'Pisces' } },
];

export const BLOOD_TYPES: Array<{ id: TwinBloodType; label: BilingualText }> = [
  { id: 'A', label: { zh: 'A型', en: 'Type A' } },
  { id: 'B', label: { zh: 'B型', en: 'Type B' } },
  { id: 'AB', label: { zh: 'AB型', en: 'Type AB' } },
  { id: 'O', label: { zh: 'O型', en: 'Type O' } },
  { id: 'Unknown', label: { zh: '未知', en: 'Unknown' } },
];

export const MBTI_OPTIONS = [
  'INTJ', 'INTP', 'ENTJ', 'ENTP',
  'INFJ', 'INFP', 'ENFJ', 'ENFP',
  'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ',
  'ISTP', 'ISFP', 'ESTP', 'ESFP',
] as const;

export const RATING_DIMENSIONS: Array<{ id: string; label: BilingualText }> = [
  { id: 'accuracy', label: { zh: '专业准确', en: 'Domain Accuracy' } },
  { id: 'actionable', label: { zh: '落地可执行', en: 'Actionable' } },
  { id: 'risk_awareness', label: { zh: '风控敏锐', en: 'Risk Awareness' } },
  { id: 'clarity', label: { zh: '表达清晰', en: 'Clarity' } },
  { id: 'persona_fit', label: { zh: '人设契合', en: 'Persona Fit' } },
];

export const UI_COPY = {
  zh: {
    brandSubtitle: '独立 Agent 分身人才库 · 动态人设 · 真实用户评价升星',
    navTalentHub: '人才库',
    navLab: '高级实验室',
    agentsBtn: '执行器',
    refreshBtn: '刷新',
    createTwinBtn: '创建我的 Agent 分身',
    searchPlaceholder: '搜索分身姓名、专长、标签或行业…',
    allIndustries: '全部行业',
    allProfessions: '全部岗位',
    allLevels: '全部能力层级',
    goldOnly: '仅看金牌员工',
    personaFilters: '人设与命理筛选',
    allMbti: '全部 MBTI',
    allZodiac: '全部星座',
    allBlood: '全部血型',
    ageMin: '最小年龄',
    ageMax: '最大年龄',
    resetFilters: '重置筛选',
    goldBadge: '金牌员工',
    demoBadge: '公开示例',
    privateBadge: '私有孵化',
    publicBadge: '公开在架',
    hireBtn: '派单',
    editBtn: '编辑',
    employerReviews: '雇主评价',
    selfReviews: '自测记录',
    noEmployerReviews: '暂无雇主评分',
    ageUnit: '岁',
    emptyDirectory: '未找到符合条件的 Agent 分身，可放宽筛选条件或创建新分身。',
    modalCreateTitle: '创建 Agent 分身员工',
    modalEditTitle: '编辑 Agent 分身员工',
    secProfessional: '一、职业能力与后端绑定',
    secPersona: '二、先天命理与动态年龄/MBTI 人设',
    fieldName: '分身名称 *',
    fieldTagline: '一句话定位 *',
    fieldVisibility: '可见范围',
    visPrivate: '私有（仅自己孵化测试）',
    visPublic: '公开（展示在人才库并接受雇主评价）',
    fieldIndustry: '所属行业 *',
    fieldProfession: '细分岗位 *',
    fieldLevel: '能力层级 *',
    fieldSpecialties: '专长标签（逗号分隔）',
    fieldInstructions: '核心工作方法论 / 系统指令 *',
    fieldProvider: '绑定执行后端（可选，不选则内置演练预览）',
    providerDefaultPreview: '内置本地演练预览（免 API Key）',
    fieldBundle: '挂载 Bundle ID（可选）',
    fieldBirthday: '出生日期（可选，自动推导星座与年龄）',
    fieldMaskBirth: '对外脱敏真实生日（公开卡片仅展示年龄与星座）',
    fieldAge: '当前设定年龄（可随时动态调整）',
    fieldAgeStage: '人生/职业阶段心智模型',
    fieldMbti: '当前动态 MBTI',
    fieldZodiac: '星座（可手改）',
    fieldBlood: '血型',
    fieldBazi: '八字/日主（可选）',
    fieldEvolutionNote: '本次成长/人设变更备注（可选）',
    cancel: '取消',
    save: '保存分身',
    saving: '保存中…',
    hireTitle: '1对1 派单与真实评价工作台',
    backToDir: '返回人才库',
    taskPromptLabel: '下发给该分身的任务需求',
    taskPromptPlaceholder: '输入具体业务背景、需要审核或产出的交付物、以及硬性约束…',
    runHireBtn: '立即派单执行',
    runningHire: '分身执行中…',
    deliverableTitle: '分身交付结果',
    deliverableEmpty: '尚未执行派单。在上方输入任务需求后点击「立即派单执行」。',
    rateSectionTitle: '真实用户评价与金牌升星',
    reviewerTypeLabel: '评价身份',
    reviewerEmployer: '雇主真实评价（计入公开金牌晋升）',
    reviewerSelf: '创建者自测评分（仅记录孵化进度，不刷公开金牌）',
    starsLabel: '星级评分',
    dimensionsLabel: '亮点维度',
    commentLabel: '真实反馈评语 *',
    commentPlaceholder: '写出这次交付最值钱的地方，或下次需要改进的红线…',
    submitReviewBtn: '提交真实评价',
    submittingReview: '提交中…',
    goldProgressRule: '金牌晋升规则：累计 ≥ 3 条雇主真实评价且均分 ≥ 4.5★ 自动晋升金牌员工',
    evolutionHistory: '动态人设成长轨迹',
    recentReviews: '最近真实评价',
    tabCreateInApp: '站内创建',
    tabImportDistilled: '上传蒸馏分身',
    importSourceLabel: '蒸馏来源方式',
    importFromBundle: '绑定本地 Agent Bundle（roster/bundles）',
    importFromSkillMd: '上传 / 粘贴蒸馏 SKILL.md',
    selectBundleLabel: '选择已校验的本地 Bundle',
    noBundlesFound: '当前未检测到本地 Bundle，可切换为粘贴或上传 SKILL.md',
    uploadSkillMdBtn: '选择本地 .md 文件',
    skillMdPlaceholder: '粘贴或上传已蒸馏的 SKILL.md 蓝图内容（仅写入受保护内核，雇主前端永不可见）…',
    protectedCoreNotice: '受保护内核：核心指令、上游 Endpoint 与鉴权凭据仅保存在本地内核，雇主前端只能看到公开简历与真实评分。',
    tabExternalEndpoint: '接入外部 Agent',
    upstreamTitle: '供给侧外部 Agent 上游接入（严格保密）',
    upstreamProtocolLabel: '上游协议',
    upstreamEndpointLabel: '上游 Endpoint URL *',
    upstreamModelLabel: '上游模型名（OpenAI 兼容时必填）',
    upstreamAuthHeaderLabel: '鉴权请求头名称（可选，如 Authorization / X-API-Key）',
    upstreamAuthTokenLabel: '上游鉴权 Token / API Key（仅存本地内核）',
    deploySectionTitle: '接入我的 Agent（OpenAI 兼容租约网关）',
    deploySectionDesc: '签发专属 fo_lease_xxx 密钥后，可将本分身直接作为标准 OpenAI 兼容专家节点接入你的 OpenClaw / Cursor / Dify / 个人 Agent 编排器。',
    leaseLabelPlaceholder: '用途备注（如 Cursor 日常审图）',
    leaseMaxCallsLabel: '调用次数上限（可选）',
    issueLeaseBtn: '签发 Lease Key',
    issuingLease: '签发中…',
    revokeLeaseBtn: '吊销',
    revokedBadge: '已吊销',
    activeLeaseBadge: '生效中',
    copyBtn: '复制',
    newKeyNotice: '请立即复制保存此明文密钥，关闭后列表仅显示脱敏前缀：',
    noLeasesYet: '尚未签发租约密钥，点击上方按钮即可一键生成。',
    testConnectionBtn: '测试连通性',
    testingConnection: '探测中…',
    leaseUsageRemaining: '剩余',
    leaseConfigLabel: '一键接入配置',
  },
  en: {
    brandSubtitle: 'AI Digital Twins · Dynamic Persona · Verified Ratings',
    navTalentHub: 'Talent Hub',
    navLab: 'Lab',
    agentsBtn: 'Agents',
    refreshBtn: 'Refresh',
    createTwinBtn: 'Create Agent Twin',
    searchPlaceholder: 'Search twins by name, specialty, tag, or industry...',
    allIndustries: 'All Industries',
    allProfessions: 'All Professions',
    allLevels: 'All Tiers',
    goldOnly: 'Gold Only',
    personaFilters: 'Persona & Fate Filters',
    allMbti: 'All MBTI',
    allZodiac: 'All Zodiacs',
    allBlood: 'All Blood Types',
    ageMin: 'Min Age',
    ageMax: 'Max Age',
    resetFilters: 'Reset',
    goldBadge: 'Gold Employee',
    demoBadge: 'Public Demo',
    privateBadge: 'Private Draft',
    publicBadge: 'Public',
    hireBtn: 'Hire',
    editBtn: 'Edit',
    employerReviews: 'employer reviews',
    selfReviews: 'self tests',
    noEmployerReviews: 'No employer ratings yet',
    ageUnit: 'y/o',
    emptyDirectory: 'No Agent Twins match your filters. Adjust filters or create a new twin.',
    modalCreateTitle: 'Create Agent Digital Twin',
    modalEditTitle: 'Edit Agent Digital Twin',
    secProfessional: '1. Professional Profile & Backend Binding',
    secPersona: '2. Innate Fate & Dynamic Age / MBTI Persona',
    fieldName: 'Twin Name *',
    fieldTagline: 'One-Line Tagline *',
    fieldVisibility: 'Visibility',
    visPrivate: 'Private (Creator self-testing & incubation)',
    visPublic: 'Public (Listed in directory for employer hires)',
    fieldIndustry: 'Industry *',
    fieldProfession: 'Profession *',
    fieldLevel: 'Capability Tier *',
    fieldSpecialties: 'Specialties (comma-separated)',
    fieldInstructions: 'Core Working Methodology / System Instructions *',
    fieldProvider: 'Backend Executor (optional; defaults to local preview)',
    providerDefaultPreview: 'Built-in Local Preview (Zero API Key)',
    fieldBundle: 'Attached Bundle ID (optional)',
    fieldBirthday: 'Birthday (optional; auto-derives Zodiac & Age)',
    fieldMaskBirth: 'Mask exact birth date publicly (show Age & Zodiac only)',
    fieldAge: 'Configured Age (dynamically updatable)',
    fieldAgeStage: 'Life / Career Stage Mental Model',
    fieldMbti: 'Current Dynamic MBTI',
    fieldZodiac: 'Zodiac (overridable)',
    fieldBlood: 'Blood Type',
    fieldBazi: 'BaZi / Day Master (optional)',
    fieldEvolutionNote: 'Persona Evolution Note (optional)',
    cancel: 'Cancel',
    save: 'Save Twin',
    saving: 'Saving...',
    hireTitle: '1-on-1 Direct Hire & User Rating Workbench',
    backToDir: 'Back to Directory',
    taskPromptLabel: 'Task Brief for This Twin',
    taskPromptPlaceholder: 'Describe context, expected deliverable, and hard constraints...',
    runHireBtn: 'Dispatch Task',
    runningHire: 'Running...',
    deliverableTitle: 'Twin Deliverable',
    deliverableEmpty: 'No output yet. Enter a task brief above and click Dispatch Task.',
    rateSectionTitle: 'Real User Rating & Gold Promotion',
    reviewerTypeLabel: 'Reviewer Role',
    reviewerEmployer: 'Employer Rating (counts toward public Gold status)',
    reviewerSelf: 'Creator Self-Test (tracks private incubation only)',
    starsLabel: 'Star Rating',
    dimensionsLabel: 'Strength Dimensions',
    commentLabel: 'Feedback Comment *',
    commentPlaceholder: 'What worked well, or what must improve next time...',
    submitReviewBtn: 'Submit Rating',
    submittingReview: 'Submitting...',
    goldProgressRule: 'Gold Rule: >= 3 public employer reviews with avg >= 4.5★ auto-promotes to Gold Employee',
    evolutionHistory: 'Persona Evolution Log',
    recentReviews: 'Recent Verified Reviews',
    tabCreateInApp: 'Create in FateOps',
    tabImportDistilled: 'Import Distilled Agent',
    importSourceLabel: 'Distilled Core Source',
    importFromBundle: 'Bind Local Agent Bundle (roster/bundles)',
    importFromSkillMd: 'Upload / Paste Distilled SKILL.md',
    selectBundleLabel: 'Select Validated Local Bundle',
    noBundlesFound: 'No local bundles found; switch to Upload / Paste SKILL.md',
    uploadSkillMdBtn: 'Choose Local .md File',
    skillMdPlaceholder: 'Paste or upload distilled SKILL.md blueprint (stored in protected core only; never exposed to employers)...',
    protectedCoreNotice: 'Protected Core: raw instructions, upstream endpoints & auth tokens stay server-side; employers only see the public manifest & verified ratings.',
    tabExternalEndpoint: 'Connect External Agent',
    upstreamTitle: 'Supply-Side External Agent Upstream (Strictly Private)',
    upstreamProtocolLabel: 'Upstream Protocol',
    upstreamEndpointLabel: 'Upstream Endpoint URL *',
    upstreamModelLabel: 'Upstream Model (for OpenAI-compatible)',
    upstreamAuthHeaderLabel: 'Auth Header Name (optional, e.g. Authorization / X-API-Key)',
    upstreamAuthTokenLabel: 'Upstream Auth Token / API Key (server-side only)',
    deploySectionTitle: 'Deploy to My Agent (OpenAI-Compatible Lease Gateway)',
    deploySectionDesc: 'Issue a scoped fo_lease_xxx key to wire this twin directly into OpenClaw, Cursor, Dify, or your own Agent orchestrator as a standard OpenAI-compatible endpoint.',
    leaseLabelPlaceholder: 'Label (e.g. Cursor Review)',
    leaseMaxCallsLabel: 'Max Calls (optional)',
    issueLeaseBtn: 'Issue Lease Key',
    issuingLease: 'Issuing...',
    revokeLeaseBtn: 'Revoke',
    revokedBadge: 'Revoked',
    activeLeaseBadge: 'Active',
    copyBtn: 'Copy',
    newKeyNotice: 'Copy and save this plaintext key now — future listings show only the masked prefix:',
    noLeasesYet: 'No lease keys issued yet. Click above to generate one.',
    testConnectionBtn: 'Test Connection',
    testingConnection: 'Probing...',
    leaseUsageRemaining: 'left',
    leaseConfigLabel: 'Quick Integration Snippets',
  },
} as const;

export function getIndustryLabel(industryId: string, locale: Locale): string {
  const found = INDUSTRIES.find((i) => i.id === industryId);
  return found ? found.label[locale] : industryId;
}

export function getProfessionLabel(industryId: string, professionId: string, locale: Locale): string {
  const ind = INDUSTRIES.find((i) => i.id === industryId);
  const prof = ind?.professions.find((p) => p.id === professionId);
  return prof ? prof.label[locale] : professionId;
}

export function getZodiacLabel(zodiacId: string | undefined, locale: Locale): string {
  if (!zodiacId) return '';
  const found = ZODIAC_OPTIONS.find((z) => z.id === zodiacId.toLowerCase());
  return found ? found.label[locale] : zodiacId;
}

export function getBloodLabel(bloodType: TwinBloodType | undefined, locale: Locale): string {
  if (!bloodType) return '';
  const found = BLOOD_TYPES.find((b) => b.id === bloodType);
  return found ? found.label[locale] : bloodType;
}
