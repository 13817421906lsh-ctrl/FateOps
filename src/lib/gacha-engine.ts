import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  AgentSlot,
  BaziProfile,
  EmployeeMemory,
  MatchedSynergy,
  NatalChart,
  PlanetKey,
  Rarity,
  RosterEmployee,
  TraitsDB,
} from './types';

const TEMPLATE_PATH = path.join(process.cwd(), 'prompts', 'agent_system_template.md');

const PLANET_KEYS: PlanetKey[] = ['sun', 'moon', 'rising', 'mercury', 'mars'];

function randomPick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function shortEmployeeId(): string {
  return `emp_${crypto.randomBytes(3).toString('hex')}`;
}

export function buildSlotPaths(slotId: string, mbti: string): { dispatchFile: string; outputFile: string } {
  return {
    dispatchFile: `dispatch/${slotId}_${mbti}_prompt.md`,
    outputFile: `agents/${slotId}_${mbti}.md`,
  };
}

export function formatCodename(
  mbti: string,
  astrology: NatalChart,
  bazi: BaziProfile,
  bloodKey: string,
  traits: TraitsDB
): string {
  const sunRaw = traits.astrology.signs[astrology.sun]?.name ?? astrology.sun;
  const sunShort = sunRaw.replace(/座$/, '');
  const stemName = traits.bazi.stems[bazi.stem]?.name ?? bazi.stem;
  const tenGodName = traits.bazi.tenGods[bazi.tenGod]?.name ?? bazi.tenGod;
  return `${mbti}·${sunShort}·${stemName}${tenGodName}·${bloodKey}型`;
}

export function computeEffectiveTemperature(
  mbtiKey: string,
  astrology: NatalChart,
  bazi: BaziProfile,
  bloodKey: string,
  traits: TraitsDB
): number {
  const mbtiBase = traits.mbti[mbtiKey]?.baseTemperature ?? 0.35;
  const sunOffset = traits.astrology.signs[astrology.sun]?.tempOffset ?? 0;
  const mercuryOffset = traits.astrology.signs[astrology.mercury]?.tempOffset ?? 0;
  const stemOffset = traits.bazi.stems[bazi.stem]?.tempOffset ?? 0;
  const tenGodOffset = traits.bazi.tenGods[bazi.tenGod]?.tempOffset ?? 0;
  const bloodOffset = traits.bloodType[bloodKey]?.tempOffset ?? 0;

  const raw = mbtiBase + ((sunOffset + mercuryOffset) / 2) * 0.5 + stemOffset + tenGodOffset + bloodOffset;
  return Number(clamp(Math.round(raw * 100) / 100, 0.1, 1.0).toFixed(2));
}

export function matchSynergy(
  mbtiKey: string,
  astrology: NatalChart,
  bazi: BaziProfile,
  traits: TraitsDB
): { rarity: Rarity; synergy: MatchedSynergy | null } {
  const candidateSigns = [astrology.sun, astrology.mercury, astrology.mars];
  const matched = traits.synergies.filter((syn) => {
    const mbtiOk = syn.matchCondition.mbti.includes(mbtiKey);
    const godOk = syn.matchCondition.baziTenGods.includes(bazi.tenGod);
    const zodiacOk = candidateSigns.some((sign) => syn.matchCondition.zodiac.includes(sign));
    return mbtiOk && godOk && zodiacOk;
  });

  if (matched.length === 0) {
    return { rarity: 'R', synergy: null };
  }

  // Prefer SSR over SR when multiple synergies match
  const best = matched.find((m) => m.rarity === 'SSR') ?? matched[0];
  return {
    rarity: best.rarity,
    synergy: {
      id: best.id,
      title: best.title,
      rarity: best.rarity,
      bonusPrompt: best.bonusPrompt,
    },
  };
}

export function normalizeNatalChart(input: Partial<NatalChart> | undefined, traits: TraitsDB): NatalChart {
  const signKeys = Object.keys(traits.astrology.signs);
  const fallback = signKeys[0] ?? 'aries';
  const sun = input?.sun && traits.astrology.signs[input.sun] ? input.sun : fallback;
  return {
    sun,
    moon: input?.moon && traits.astrology.signs[input.moon] ? input.moon : sun,
    rising: input?.rising && traits.astrology.signs[input.rising] ? input.rising : sun,
    mercury: input?.mercury && traits.astrology.signs[input.mercury] ? input.mercury : sun,
    mars: input?.mars && traits.astrology.signs[input.mars] ? input.mars : sun,
  };
}

export function normalizeBaziProfile(input: Partial<BaziProfile> | undefined, traits: TraitsDB): BaziProfile {
  const stems = Object.keys(traits.bazi.stems);
  const branches = Object.keys(traits.bazi.branches);
  const tenGods = Object.keys(traits.bazi.tenGods);
  const strengths = Object.keys(traits.bazi.strength);
  return {
    stem: input?.stem && traits.bazi.stems[input.stem] ? input.stem : stems[0],
    branch: input?.branch && traits.bazi.branches[input.branch] ? input.branch : branches[0],
    tenGod: input?.tenGod && traits.bazi.tenGods[input.tenGod] ? input.tenGod : tenGods[0],
    strength: input?.strength && traits.bazi.strength[input.strength] ? input.strength : strengths[0],
  };
}

export function rollBlindBoxEmployee(
  slotId: string,
  traits: TraitsDB,
  excludeMbtis: Set<string>,
  lockedMbti?: string,
  singleSignMode = false
): AgentSlot {
  const allMbtis = Object.keys(traits.mbti);
  let chosenMbti: string;

  if (lockedMbti && traits.mbti[lockedMbti]) {
    chosenMbti = lockedMbti;
  } else {
    const available = allMbtis.filter((m) => !excludeMbtis.has(m));
    chosenMbti = randomPick(available.length > 0 ? available : allMbtis);
  }

  const signKeys = Object.keys(traits.astrology.signs);
  const sunSign = randomPick(signKeys);
  const astrology: NatalChart = singleSignMode
    ? {
        sun: sunSign,
        moon: sunSign,
        rising: sunSign,
        mercury: sunSign,
        mars: sunSign,
      }
    : PLANET_KEYS.reduce((acc, planet) => {
        acc[planet] = planet === 'sun' ? sunSign : randomPick(signKeys);
        return acc;
      }, {} as NatalChart);

  const bazi: BaziProfile = {
    stem: randomPick(Object.keys(traits.bazi.stems)),
    branch: randomPick(Object.keys(traits.bazi.branches)),
    tenGod: randomPick(Object.keys(traits.bazi.tenGods)),
    strength: randomPick(Object.keys(traits.bazi.strength)),
  };

  const bloodKey = randomPick(Object.keys(traits.bloodType));
  const { rarity, synergy } = matchSynergy(chosenMbti, astrology, bazi, traits);
  const paths = buildSlotPaths(slotId, chosenMbti);

  return {
    slotId,
    employeeId: shortEmployeeId(),
    codename: formatCodename(chosenMbti, astrology, bazi, bloodKey, traits),
    mbti: chosenMbti,
    astrology,
    bloodType: bloodKey,
    bazi,
    rarity,
    synergy,
    stars: 1,
    isFromRoster: false,
    status: 'pending',
    effectiveTemperature: computeEffectiveTemperature(chosenMbti, astrology, bazi, bloodKey, traits),
    dispatchFile: paths.dispatchFile,
    outputFile: paths.outputFile,
  };
}

export function rerollSlotMetaphysics(
  slot: AgentSlot,
  traits: TraitsDB,
  singleSignMode = false
): AgentSlot {
  const signKeys = Object.keys(traits.astrology.signs);
  const sunSign = randomPick(signKeys);
  const astrology: NatalChart = singleSignMode
    ? {
        sun: sunSign,
        moon: sunSign,
        rising: sunSign,
        mercury: sunSign,
        mars: sunSign,
      }
    : PLANET_KEYS.reduce((acc, planet) => {
        acc[planet] = planet === 'sun' ? sunSign : randomPick(signKeys);
        return acc;
      }, {} as NatalChart);

  const bazi: BaziProfile = {
    stem: randomPick(Object.keys(traits.bazi.stems)),
    branch: randomPick(Object.keys(traits.bazi.branches)),
    tenGod: randomPick(Object.keys(traits.bazi.tenGods)),
    strength: randomPick(Object.keys(traits.bazi.strength)),
  };

  const bloodKey = randomPick(Object.keys(traits.bloodType));
  const { rarity, synergy } = matchSynergy(slot.mbti, astrology, bazi, traits);

  return {
    ...slot,
    employeeId: shortEmployeeId(),
    codename: formatCodename(slot.mbti, astrology, bazi, bloodKey, traits),
    astrology,
    bloodType: bloodKey,
    bazi,
    rarity,
    synergy,
    stars: 1,
    isFromRoster: false,
    effectiveTemperature: computeEffectiveTemperature(slot.mbti, astrology, bazi, bloodKey, traits),
  };
}

export function assignRosterEmployeeToSlot(
  slotId: string,
  employee: RosterEmployee,
  traits: TraitsDB
): AgentSlot {
  const astrology = normalizeNatalChart(employee.astrology, traits);
  const bazi = normalizeBaziProfile(employee.bazi, traits);
  const bloodKey = traits.bloodType[employee.bloodType] ? employee.bloodType : Object.keys(traits.bloodType)[0];
  const matched = employee.synergy
    ? { rarity: employee.rarity ?? employee.synergy.rarity, synergy: employee.synergy }
    : matchSynergy(employee.mbti, astrology, bazi, traits);
  const paths = buildSlotPaths(slotId, employee.mbti);

  return {
    slotId,
    employeeId: employee.id,
    codename: employee.codename || formatCodename(employee.mbti, astrology, bazi, bloodKey, traits),
    mbti: employee.mbti,
    astrology,
    bloodType: bloodKey,
    bazi,
    rarity: matched.rarity,
    synergy: matched.synergy,
    stars: employee.stars,
    isFromRoster: true,
    status: 'pending',
    effectiveTemperature: computeEffectiveTemperature(employee.mbti, astrology, bazi, bloodKey, traits),
    dispatchFile: paths.dispatchFile,
    outputFile: paths.outputFile,
  };
}

function loadAgentTemplateText(): string {
  const raw = fs.readFileSync(TEMPLATE_PATH, 'utf-8');
  const match = raw.match(/```text\r?\n([\s\S]*?)```/);
  if (match) {
    return match[1].trim();
  }
  return raw.trim();
}

export function assembleAgentSystemPrompt(
  slot: AgentSlot,
  traits: TraitsDB,
  memories: EmployeeMemory[],
  handoffs: Array<{ filename: string; content: string }>
): string {
  const mbti = traits.mbti[slot.mbti] ?? Object.values(traits.mbti)[0];
  const astrology = normalizeNatalChart(slot.astrology, traits);
  const bazi = normalizeBaziProfile(slot.bazi, traits);

  const sun = traits.astrology.signs[astrology.sun];
  const moon = traits.astrology.signs[astrology.moon];
  const rising = traits.astrology.signs[astrology.rising];
  const mercury = traits.astrology.signs[astrology.mercury];
  const mars = traits.astrology.signs[astrology.mars];

  const stem = traits.bazi.stems[bazi.stem];
  const branch = traits.bazi.branches[bazi.branch];
  const tenGod = traits.bazi.tenGods[bazi.tenGod];
  const strength = traits.bazi.strength[bazi.strength];

  const blood = traits.bloodType[slot.bloodType] ?? Object.values(traits.bloodType)[0];

  let prompt = loadAgentTemplateText();

  const checklistBullets = mbti.checklist.map((item) => `- ${item}`).join('\n');
  const antiPatternBullets = (mbti.antiPatterns ?? []).map((item) => `- ${item}`).join('\n');
  const conflictBullets = (traits.conflictRules ?? []).map((item, i) => `${i + 1}. ${item}`).join('\n');

  const replacements: Record<string, string> = {
    '{{SLOT_ID}}': slot.slotId,
    '{{CODENAME}}': slot.codename,
    '{{STARS}}': String(slot.stars),
    '{{RARITY}}': slot.rarity ?? 'R',
    '{{MBTI_CODE}}': slot.mbti,
    '{{MBTI_NAME}}': mbti.name,
    '{{MBTI_DOMINANT_FUNCTIONS}}': mbti.dominantFunctions ?? '',
    '{{MBTI_WORKFLOW}}': mbti.cognitiveWorkflow,
    '{{MBTI_INFO_FOCUS}}': mbti.informationFocus,
    '{{MBTI_BLIND_SPOT}}': mbti.blindSpot ?? '',
    '{{MBTI_CHECKLIST_BULLETS}}': checklistBullets,
    '{{MBTI_ANTIPATTERNS_BULLETS}}': antiPatternBullets,
    '{{SUN_SIGN}}': sun.name,
    '{{SUN_MODIFIER}}': sun.placements.sun,
    '{{MOON_SIGN}}': moon.name,
    '{{MOON_MODIFIER}}': moon.placements.moon,
    '{{RISING_SIGN}}': rising.name,
    '{{RISING_MODIFIER}}': rising.placements.rising,
    '{{MERCURY_SIGN}}': mercury.name,
    '{{MERCURY_MODIFIER}}': mercury.placements.mercury,
    '{{MARS_SIGN}}': mars.name,
    '{{MARS_MODIFIER}}': mars.placements.mars,
    '{{BAZI_STEM_NAME}}': stem.name,
    '{{BAZI_STEM_PERK}}': stem.perkName,
    '{{BAZI_STEM_MODIFIER}}': stem.modifier,
    '{{BAZI_BRANCH_NAME}}': branch.name,
    '{{BAZI_BRANCH_PERK}}': branch.perkName,
    '{{BAZI_BRANCH_MODIFIER}}': branch.modifier,
    '{{BAZI_TENGOD_NAME}}': tenGod.name,
    '{{BAZI_TENGOD_PERK}}': tenGod.perkName,
    '{{BAZI_TENGOD_MODIFIER}}': tenGod.modifier,
    '{{BAZI_STRENGTH_NAME}}': strength.name,
    '{{BAZI_STRENGTH_PERK}}': strength.perkName,
    '{{BAZI_STRENGTH_MODIFIER}}': strength.modifier,
    '{{BLOOD_NAME}}': blood.name,
    '{{BLOOD_PERK}}': blood.perkName,
    '{{BLOOD_NORMAL_MODE}}': blood.normalMode,
    '{{BLOOD_STRESS_MODE}}': blood.stressMode,
    '{{BLOOD_DEBATE_MODE}}': blood.debateMode,
    '{{CONFLICT_RULES_BULLETS}}': conflictBullets,
  };

  for (const [token, value] of Object.entries(replacements)) {
    prompt = prompt.replaceAll(token, value);
  }

  // Conditional: Hidden Synergy
  if (slot.synergy) {
    prompt = prompt.replace(/\{\{#IF_SYNERGY\}\}\r?\n?([\s\S]*?)\{\{\/IF_SYNERGY\}\}/, (_, inner: string) =>
      inner
        .replaceAll('{{SYNERGY_RARITY}}', slot.synergy!.rarity)
        .replaceAll('{{SYNERGY_TITLE}}', slot.synergy!.title)
        .replaceAll('{{SYNERGY_BONUS_PROMPT}}', slot.synergy!.bonusPrompt)
        .trim()
    );
  } else {
    prompt = prompt.replace(/\{\{#IF_SYNERGY\}\}[\s\S]*?\{\{\/IF_SYNERGY\}\}\r?\n?/g, '');
  }

  // Conditional: SSR Memories
  if (memories.length > 0) {
    const memoryBullets = memories
      .slice(-5)
      .map((m, idx) => `${idx + 1}. 【${m.taskTitle}】${m.lesson}`)
      .join('\n');
    prompt = prompt.replace(/\{\{#IF_HAS_MEMORIES\}\}\r?\n?([\s\S]*?)\{\{\/IF_HAS_MEMORIES\}\}/, (_, inner: string) =>
      inner.replaceAll('{{SSR_MEMORIES_BULLETS}}', memoryBullets).trim()
    );
  } else {
    prompt = prompt.replace(/\{\{#IF_HAS_MEMORIES\}\}[\s\S]*?\{\{\/IF_HAS_MEMORIES\}\}\r?\n?/g, '');
  }

  // Conditional: Firing Handoffs
  if (handoffs.length > 0) {
    const handoffText = handoffs
      .map((h) => `> 来源文件：\`handoffs/${h.filename}\`\n${h.content.trim()}`)
      .join('\n\n');
    prompt = prompt.replace(/\{\{#IF_HAS_HANDOFFS\}\}\r?\n?([\s\S]*?)\{\{\/IF_HAS_HANDOFFS\}\}/, (_, inner: string) =>
      inner.replaceAll('{{HANDOFFS_CONTENT}}', handoffText).trim()
    );
  } else {
    prompt = prompt.replace(/\{\{#IF_HAS_HANDOFFS\}\}[\s\S]*?\{\{\/IF_HAS_HANDOFFS\}\}\r?\n?/g, '');
  }

  return prompt.replace(/\n{3,}/g, '\n\n').trim();
}

export function buildSlotDispatchPrompt(params: {
  taskId: string;
  taskTitle: string;
  slot: AgentSlot;
  systemPrompt: string;
  briefContent: string;
  targetOutputPath: string;
}): string {
  const { taskId, taskTitle, slot, systemPrompt, briefContent, targetOutputPath } = params;
  const synergyLabel = slot.synergy ? ` · ${slot.synergy.rarity} 羁绊「${slot.synergy.title}」` : '';
  return `# FateOps V0.2 工位派工包 — ${slot.slotId} (${slot.codename})

> **任务 ID**：\`${taskId}\`  
> **任务标题**：${taskTitle}  
> **工位代号**：\`${slot.slotId}\` · \`${slot.codename}\` · ${slot.stars}★ · \`${slot.rarity}\`${synergyLabel}  
> **建议温度**：\`${slot.effectiveTemperature}\`  
> **隔离产出目标文件**：\`${targetOutputPath}\`  
> **执行铁律**：请在完全隔离的视角下独立完成任务，**不要**读取 \`agents/\` 目录下其他同事的任何文件，完成后将你的完整方案（严格包含 4 个二级标题，并对关键洞察标注 \`[MBTI骨架]\` / \`[玄学扰动]\` / \`[融合推论]\`）写入目标文件。

---

## 第一部分：System Prompt（70% MBTI 骨架 + 30% 五行星占星/四维八字/血型三态 + 冲突仲裁）

${systemPrompt}

---

## 第二部分：共享任务简报与客观验收清单（brief.md）

${briefContent.trim()}

---

## 第三部分：输出格式核查

请直接把以下 4 段式 Markdown 写入 \`${targetOutputPath}\`，不要附加多余寒暄或过程汇报：

\`\`\`markdown
## 1. 核心结论
...

## 2. 支撑论据
...

## 3. 最大风险
...

## 4. 行动项
...
\`\`\`
`;
}
