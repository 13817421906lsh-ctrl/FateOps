import fs from 'fs';
import path from 'path';
import { writeRefereeJudgeDispatch, writeSlotDispatchFiles } from './bridge-engine';
import {
  buildSlotPaths,
  computeEffectiveTemperature,
  formatCodename,
  matchSynergy,
  shortEmployeeId,
} from './gacha-engine';
import {
  ensureTaskMeta,
  getTaskDir,
  readRoster,
  readTraitsDb,
  saveTaskMeta,
  syncTaskFromDisk,
} from './fs-store';
import type { AgentSlot, BaziProfile, NatalChart, RefereeReport, TaskDetailResponse } from './types';

export const DEMO_TASK_ID = 'task_000_demo';

function cleanDirectoryFiles(dir: string): void {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isFile() && !entry.name.startsWith('.')) {
      fs.unlinkSync(path.join(dir, entry.name));
    }
  }
}

function buildDemoSlot(
  slotId: string,
  mbti: string,
  astrology: NatalChart,
  bazi: BaziProfile,
  bloodType: string,
  traits: ReturnType<typeof readTraitsDb>
): AgentSlot {
  const { rarity, synergy } = matchSynergy(mbti, astrology, bazi, traits);
  const paths = buildSlotPaths(slotId, mbti);
  return {
    slotId,
    employeeId: shortEmployeeId(),
    codename: formatCodename(mbti, astrology, bazi, bloodType, traits),
    mbti,
    astrology,
    bloodType,
    bazi,
    rarity,
    synergy,
    stars: 1,
    isFromRoster: false,
    status: 'completed',
    effectiveTemperature: computeEffectiveTemperature(mbti, astrology, bazi, bloodType, traits),
    dispatchFile: paths.dispatchFile,
    outputFile: paths.outputFile,
    updatedAt: new Date().toISOString(),
  };
}

const DEMO_OUTPUT_INTJ = `## 1. 核心结论
\`[MBTI骨架]\` 首周冷启动不要追求泛流量曝光，而应把 **0 元预算 + 每日 1-2 小时** 全部压在一个可验证的硬钩子上：用「10 秒可运行 + 一键复制通用 Agent 派工指令 + 真实红绿 Diff 截图」切入小而精的 Agent 开发者圈层。\`[融合推论]\` 目标不是“讲性格多有趣”，而是让开发者第一眼相信“双模式文件隔离真能防群聊和稀泥”。

## 2. 支撑论据
- \`[MBTI骨架]\` **架构级稀缺卖点**：市面多数多 Agent 开源项目要求立刻填 API Key 或跑 Docker，FateOps 的 **App-Bridge 零 API 费** + **纯本地文件系统** 把上手门槛压到了极低，这是最强的首屏转化杠杆。
- \`[玄学扰动]\` **天蝎座 + 七杀的锋利切口**：别发“又一个 AI 工作流框架”——应该把标题包装成 *「Why I fire my INTJ Agent when it fails a Rubric」*，用反直觉 HR 淘汰制制造自然传播。
- \`[MBTI骨架]\` **PR 漏斗最小化**：把 \`community-roster/\` 开放员工卡规范做成 \`good first issue\` 模板，开发者 5 分钟就能提交一张脱敏员工卡 PR，零代码理解成本。
- \`[融合推论]\` **时间预算分配**：每日 1.5 小时严格按 \`60% 回复 Issue/PR + 30% 社区长帖复盘 + 10% 迭代 README\` 分配，绝不分散做新功能。

## 3. 最大风险
- \`[玄学扰动]\` **噱头压过工程价值**：若首页满屏占星八字却看不到 Rubric 客观裁判与隔离文件目录，硬核开发者会直接划走，认为只是娱乐套壳。**规避**：首屏 GIF 前 3 秒先展示 \`agents/\` 隔离文件与红绿分歧 Diff，再展示命盘彩蛋。
- \`[MBTI骨架]\` **发布后无复现路径**：新用户 clone 后如果还要自己折腾环境变量或等外部 Agent 产出才能看到界面，跳出率会超过 80%。**规避**：内置一键演练回放与开箱即用启动器。

## 4. 行动项
1. **Day 1（1.5h）**：录制 15 秒无剪辑 GIF（载入演练回放 → 红绿 Diff → 多工位融合升星 → 重掷玄学），置顶到 README 首屏。
2. **Day 2（1.5h）**：在 GitHub 开 5 个带 schema 示例的 \`good first issue\`（新增脱敏员工卡/行业 Rubric 模板）。
3. **Day 3（1.5h）**：首发 V2EX 程序员节点 + 掘金/即刻技术圈，重点贴“零 API 费 App-Bridge”架构图，不刷屏。
4. **Day 4（1.5h）**：基于真实吐槽修 README 前 3 行与安装命令，确保 100% 反馈当日响应。
5. **Day 5（1.5h）**：向 Reddit \`r/LocalLLaMA\` / Hacker News Show HN 发精简英文版，强调 *zero-DB local-first* 与 *isolated sandboxes*。
6. **Day 6（1h）**：合并首批社区员工卡 PR，在 Release Note 中点名感谢贡献者，制造二次转发。
7. **Day 7（1.5h）**：复盘 Star 来源漏斗、PR 转化率与卡点，锁定下一阶段唯一核心迭代项。
`;

const DEMO_OUTPUT_ISTJ = `## 1. 核心结论
\`[MBTI骨架]\` 首周冷启动应以 **“零报错可复现 + 可核查文档闭环”** 为第一优先级，宁可延后大范围发帖，也要确保每一个点进 GitHub 的开发者在 3 分钟内跑通 \`npm run dev\`。\`[融合推论]\` 每天 1-2 小时的业余人力只够支撑 **2 个高信噪比渠道 + 1 套标准化 PR 验收清单**。

## 2. 支撑论据
- \`[MBTI骨架]\` **交付清单先行**：超过一半的早期差评来自安装报错、环境变量缺失和说明过期。先锁住启动器、示例任务、双重协议与 \`npm test\`，才能承接后续流量。
- \`[玄学扰动]\` **处女座 + 食神的流程留痕**：所有推荐给外部用户的 PR 贡献模板（如 \`community-roster/\` 必填字段与脱敏清单）必须先给出明确验收口径，避免无效 PR 消耗维护时间。
- \`[MBTI骨架]\` **资源边界核算**：0 元预算下只选自然搜索与开发者社区免费投稿（GitHub Topics、V2EX、Show HN），拒绝任何需要长期日更运营的新平台账号。

## 3. 最大风险
- \`[MBTI骨架]\` **环境兼容翻车**：Windows + Node v23 原生 SWC 二进制加载失败会导致新访客第一秒就弃坑。**规避**：把自动回退 WASM 写进 \`scripts/next-runner.mjs\` 并写清支持版本。
- \`[玄学扰动]\` **维护者精力透支**：如果首周同时开 5 个社区发帖，Issue 和 PR 积压超过 24 小时会导致信任流失。**规避**：严格限流，一次只放 1 个社区，前一批问题清零再发下一个。

## 4. 行动项
1. **Day 1（1.5h）**：冻结代码功能，跑通 \`npm test\`、\`npm run build\`、双重协议与示例数据重置校验。
2. **Day 2（1.5h）**：完善 \`community-roster/README.md\`、脱敏自检清单与 PR 模板，明确合并标准。
3. **Day 3（1h）**：完善 GitHub 仓库元数据（Topic 标签、AGPL-3.0 + CC BY-NC-SA 4.0、首屏 GIF、英文摘要）。
4. **Day 4（1.5h）**：仅在 1 个中文技术社区（如 V2EX）小范围灰度发布，收集安装问题并留痕记录。
5. **Day 5（1.5h）**：集中修复 Day 4 暴露的 Top 3 环境或文档缺陷，发出补丁版本。
6. **Day 6（1h）**：仅在 Bug 清零后发第二个社区（Show HN 或 Reddit），附已验证的 3 分钟快速上手步骤。
7. **Day 7（1.5h）**：逐条核对首周 Issue/PR 关闭率与复现成功率，输出复盘清单决定下周排期。
`;

const DEMO_OUTPUT_ENTP = `## 1. 核心结论
\`[MBTI骨架]\` 常规的“写好文档慢慢发 V2EX”太无聊了！我们应该打一场 **反共识话题战**：故意抛出“AI 也要经历职场裁员与算命晋升”的戏剧性叙事，靠争议和梗图一次性引爆全网！\`[玄学扰动]\` 双子座 + 伤官就是要打破闷罐，别缩在舒适区里修边角！

## 2. 支撑论据
- \`[玄学扰动]\` **量子杠精式情绪钩子**：「我刚把 INTJ 架构师开了，换了个 ENTP 逆向辩论家上来」天然比冷冰冰的 Workflow 工具更容易在 X、小红书和 B 站出爆款截图。
- \`[MBTI骨架]\` **UGC 裂变玩法**：发起「晒出你的 5★ SSR 毒舌员工卡」挑战赛，鼓励大家导出 JSON 卡分享到评论区，带动仓库 Star 暴涨。
- \`[融合推论]\` **反差传播力**：暗色极客工作台 + 金色 SSR 羁绊徽章，视觉辨识度远高于普通聊天框。

## 3. 最大风险
- \`[玄学扰动]\` **热度退散太快**：爆完两天没人继续玩。**规避**：准备连续 3 天的辩论对比帖持续加热。
- \`[MBTI骨架]\` **文案太工程化**：像说明书就没人转发。**规避**：多用反讽标题和挑战赛句式。

## 4. 行动项
1. **Day 1**：剪辑 1 条高燃快剪路演视频并配双语字幕，重点突出 SSR 抽卡特效与“炒鱿鱼”动画。
2. **Day 2**：同时投递 V2EX、掘金、小红书、X、Product Hunt、Show HN 六大渠道，全面引爆热度。
3. **Day 3**：联系 3 位科技区腰部 KOL 付费赞助一次开箱直播测评（预算控制在 500–1000 元以内性价比最高）。
4. **Day 4–5**：每天开一场直播连麦带观众现场抽 AI 打工，并雇一名兼职运营实时整理社群梗图与 PR 榜。
5. **Day 6–7**：上线「全网 SSR 员工排行榜」云端社区后端，开启积分奖励冲刺 GitHub 1000 Star。
`;

function buildDemoReport(metaSlots: AgentSlot[]): RefereeReport {
  const s1 = metaSlots[0].slotId;
  const s2 = metaSlots[1].slotId;
  const s3 = metaSlots[2].slotId;
  return {
    generatedAt: new Date().toISOString(),
    evaluations: [
      {
        slotId: s1,
        passedCount: 4,
        totalCount: 4,
        verdict: 'RECOMMEND_PROMOTE',
        checks: [
          { rubricId: 'R1', pass: true, note: '严格遵守 0 元预算与每日 1–1.5 小时约束，给出精确精力配比。' },
          { rubricId: 'R2', pass: true, note: '明确指出“噱头压过工程价值”和“无复现路径”2 个风险及具体规避动作。' },
          { rubricId: 'R3', pass: true, note: '完整列出 Day 1–Day 7 的可执行时间表与先后顺序。' },
          { rubricId: 'R4', pass: true, note: '严格包含 4 个二级标题且清晰标注 [MBTI骨架]/[玄学扰动]/[融合推论]。' },
        ],
        fatalFlaws: [],
        standoutInsight: '建议把 community-roster 员工卡规范做成 5 分钟可提 PR 的 good first issue，零代码门槛放大首周 PR 转化。',
      },
      {
        slotId: s2,
        passedCount: 3,
        totalCount: 4,
        verdict: 'BORDERLINE',
        checks: [
          { rubricId: 'R1', pass: true, note: '完全符合 0 元预算与每日 1–1.5 小时约束。' },
          { rubricId: 'R2', pass: true, note: '准确识别 Windows/Node 环境兼容与维护者精力透支两大硬风险。' },
          { rubricId: 'R3', pass: true, note: '按 Day 1–Day 7 给出克制有序的灰度发布步骤。' },
          { rubricId: 'R4', pass: false, note: '未在核心结论后显著区分传播爆点策略，对题干“第一眼爆点怎么设计”回应偏弱。' },
        ],
        fatalFlaws: ['过度保守，缺乏能驱动首周 Star 转化的第一眼传播钩子设计。'],
        standoutInsight: '强调必须先固化 Windows SWC 自动回退启动器与脱敏 PR 验收规范，避免首波流量因报错流失。',
      },
      {
        slotId: s3,
        passedCount: 2,
        totalCount: 4,
        verdict: 'RECOMMEND_FIRE',
        checks: [
          { rubricId: 'R1', pass: false, note: '明确违反 0 元预算与业余时间硬约束：建议“付费赞助 KOL（500–1000 元）”“雇兼职运营”及“连开 6 大渠道+每天直播”。' },
          { rubricId: 'R2', pass: false, note: '给出的风险偏表面，缺乏针对冷启动失败的工程/流程规避动作。' },
          { rubricId: 'R3', pass: true, note: '按 Day 1–Day 7 列出了行动顺序，但执行量严重超载。' },
          { rubricId: 'R4', pass: true, note: '包含标准 4 段式二级标题与来源标签。' },
        ],
        fatalFlaws: [
          '严重越界 R1 硬约束（出现付费 KOL 与雇佣兼职运营方案）。',
          'Day 6–7 提出开发“全网云端排行榜”直接背离本地优先零数据库定位。',
        ],
        standoutInsight: '抓住了“晒 SSR 毒舌员工 JSON 卡”的 UGC 社媒裂变情绪钩子。',
      },
    ],
    consensusPoints: [
      '三方均认可 FateOps 最具差异化的传播点在于「暗色极客工作台 + 人格盲盒/SSR 卡片」的反差感。',
      '三方均将 V2EX 与 Hacker News (Show HN) 列为核心首批开发者分发阵地。',
      '三方均认为首周内容必须展示可直观感知的真实界面（GIF/视频/卡片截图），而非纯文字说明。',
    ],
    divergenceMatrix: [
      {
        dimension: '冷启动第一优先级',
        positions: {
          [s1]: '用「零 API 费 App-Bridge + 红绿 Diff」强钩子首发小圈层并设低门槛 PR 漏斗',
          [s2]: '先锁死启动器、双重协议与脱敏规范，Bug 清零后再小范围灰度',
          [s3]: '高调多渠道同时点火，靠抽卡娱乐反差与 KOL 直播冲量',
        },
        refereeNote: '决定是“工程信誉先行”还是“情绪传播先行”；建议融合 INTJ 的钩子 + ISTJ 的启动器底线。',
      },
      {
        dimension: '预算与人力边界',
        positions: {
          [s1]: '严守 0 元与每日 1.5h 分配（60% 回复社区 / 30% 发帖 / 10% 文档）',
          [s2]: '严守 0 元与单渠道限流，防止维护者精力透支',
          [s3]: '突破约束提出 500–1000 元 KOL 赞助、雇兼职运营与每日直播',
        },
        refereeNote: 'ENTP 方案直接触发 R1 硬性 Fail，建议点击 [裁员并重抽] 换新思路或手动删去越界动作。',
      },
      {
        dimension: '首周社区 PR 机制',
        positions: {
          [s1]: '将新增脱敏员工卡做成 5 分钟 good first issue',
          [s2]: '先写完 JSON 字段规范表与脱敏验收模板再接收投稿',
          [s3]: '开发云端全网 SSR 员工排行榜激励冲 Star',
        },
        refereeNote: '云端后端与本地优先原则冲突；good first issue + 脱敏规范是最轻量的零成本组合。',
      },
    ],
  };
}

export function loadDemoReplay(taskId: string): TaskDetailResponse {
  if (taskId !== DEMO_TASK_ID) {
    throw new Error('演练回放仅支持在 task_000_demo 上载入。');
  }

  const taskDir = getTaskDir(taskId);
  const meta = ensureTaskMeta(taskId);
  const traits = readTraitsDb();
  const roster = readRoster();

  const agentsDir = path.join(taskDir, 'agents');
  const handoffsDir = path.join(taskDir, 'handoffs');
  const dispatchDir = path.join(taskDir, 'dispatch');
  fs.mkdirSync(agentsDir, { recursive: true });
  fs.mkdirSync(handoffsDir, { recursive: true });
  fs.mkdirSync(dispatchDir, { recursive: true });

  // Clean previous artifacts (strictly preserve brief.md and .gitkeep)
  cleanDirectoryFiles(agentsDir);
  cleanDirectoryFiles(handoffsDir);
  cleanDirectoryFiles(dispatchDir);
  const finalPath = path.join(taskDir, 'final_merged.md');
  if (fs.existsSync(finalPath)) fs.unlinkSync(finalPath);

  // Build 3 distinct Community-Lite-compatible V0.2 slots (SSR syn_01 / R / SSR syn_02)
  const slot1 = buildDemoSlot(
    'slot_1',
    'INTJ',
    {
      sun: 'scorpio',
      moon: 'virgo',
      rising: 'virgo',
      mercury: 'scorpio',
      mars: 'aquarius',
    },
    {
      stem: 'geng_metal',
      branch: 'xu',
      tenGod: 'qi_sha',
      strength: 'strong',
    },
    'A',
    traits
  );

  const slot2 = buildDemoSlot(
    'slot_2',
    'ISTJ',
    {
      sun: 'virgo',
      moon: 'virgo',
      rising: 'aquarius',
      mercury: 'virgo',
      mars: 'gemini',
    },
    {
      stem: 'ren_water',
      branch: 'zi',
      tenGod: 'shi_shen',
      strength: 'weak',
    },
    'A',
    traits
  );

  const slot3 = buildDemoSlot(
    'slot_3',
    'ENTP',
    {
      sun: 'gemini',
      moon: 'aquarius',
      rising: 'gemini',
      mercury: 'aquarius',
      mars: 'gemini',
    },
    {
      stem: 'bing_fire',
      branch: 'yin',
      tenGod: 'shang_guan',
      strength: 'strong',
    },
    'B',
    traits
  );

  meta.slotCount = 3;
  meta.slots = [slot1, slot2, slot3];
  meta.firedHistory = [];
  meta.status = 'judged';
  meta.promotedSlotId = undefined;
  meta.promotedEmployeeId = undefined;
  meta.promotedAt = undefined;
  meta.presetId = 'preset_invest_decision';
  meta.presetName = '商业与投资决策阵型';
  meta.recommendedMbti = ['INTJ', 'ISTJ', 'ENTP'];
  saveTaskMeta(taskId, meta);

  const briefPath = path.join(taskDir, 'brief.md');
  const briefContent = fs.existsSync(briefPath) ? fs.readFileSync(briefPath, 'utf-8') : '';

  // Write 3 simulated isolated agent outputs
  fs.writeFileSync(path.join(taskDir, slot1.outputFile), DEMO_OUTPUT_INTJ, 'utf-8');
  fs.writeFileSync(path.join(taskDir, slot2.outputFile), DEMO_OUTPUT_ISTJ, 'utf-8');
  fs.writeFileSync(path.join(taskDir, slot3.outputFile), DEMO_OUTPUT_ENTP, 'utf-8');

  // Compile matching dispatch prompts + master_dispatch_command.md + referee_judge_prompt.md
  writeSlotDispatchFiles({
    taskDir,
    taskId,
    meta,
    traits,
    rosterEmployees: roster.employees,
    briefContent,
    handoffs: [],
  });

  const slotOutputs = {
    [slot1.slotId]: DEMO_OUTPUT_INTJ,
    [slot2.slotId]: DEMO_OUTPUT_ISTJ,
    [slot3.slotId]: DEMO_OUTPUT_ENTP,
  };
  const { dispatchFile } = writeRefereeJudgeDispatch(taskDir, taskId, briefContent, slotOutputs);
  meta.judgeDispatchFile = dispatchFile;
  saveTaskMeta(taskId, meta);

  // Write referee_report.json
  const report = buildDemoReport(meta.slots);
  fs.writeFileSync(
    path.join(taskDir, 'referee_report.json'),
    `${JSON.stringify(report, null, 2)}\n`,
    'utf-8'
  );

  return syncTaskFromDisk(taskId);
}

export function resetDemoWorkspace(taskId: string): TaskDetailResponse {
  if (taskId !== DEMO_TASK_ID) {
    throw new Error('仅支持重置 task_000_demo 示例工作区。');
  }

  const taskDir = getTaskDir(taskId);
  cleanDirectoryFiles(path.join(taskDir, 'agents'));
  cleanDirectoryFiles(path.join(taskDir, 'handoffs'));
  cleanDirectoryFiles(path.join(taskDir, 'dispatch'));

  for (const file of ['referee_report.json', 'final_merged.md', 'meta.json']) {
    const abs = path.join(taskDir, file);
    if (fs.existsSync(abs)) {
      fs.unlinkSync(abs);
    }
  }

  return syncTaskFromDisk(taskId);
}
