# FateOps Evolution Roadmap / 演进路线图

> **Vision / 愿景**：*人训练员工 → 脱敏沉淀 → 员工卡流转与盲跑雇佣。*  
> *Train Agents in Private. Distill Sanitized Playbooks. Trade Verified Talent Without Exposing Prompts.*

---

## Phase 0 — Open-Core Local Workbench / 开源本地调度台上架（已完成 ✅）

- **核心交付 / Deliverables**：
  - 零数据库本地优先 Orca 风格暗色三栏调度台（Next.js 15 + TypeScript + Tailwind CSS）。
  - 双模式引擎：默认 **App-Bridge 文件桥接模式**（零 API 费，适配 Claude Code / Cursor / Codex / Gemini / ChatGPT / 任意 AI App）+ 可选 **BYOM API 模式**（网页内 `⚙️ Agents` 抽屉多 Provider 混编 + `.env.local` 兼容，`Promise.allSettled()` 并发赛马）。
  - V0.2 分层性格引擎：**70% 自主选 MBTI**（支持 5 套黄金赛马阵型）+ **30% 玄学盲盒**（五行星占星 / 四维八字 / 血型三态 / 9 组 SR·SSR 隐藏羁绊 / 单工位重掷玄学）。
  - 客观裁判 Rubric、红绿分歧 Diff、多工位段落勾选融合编辑器、一键 Demo 回放（`task_000_demo`）、开箱即用启动器（`scripts/next-runner.mjs`）及零依赖单元测试（`npm test`）。
- **止损门禁 / Stop-Loss Gate**：
  - 必须满足本地 `npm run dev` / `npm run build` / `npm test` 零报错、新用户 15 秒内可通过 Demo 回放跑通全流程；否则不启动社区扩张与商业化开发。

---

## Phase 1 — Employee Card Open Spec & Community PR Exchange / 开放员工卡规范与社区互换（当前阶段 🚧）

- **核心交付 / Deliverables**：
  - 定义 **FateOps Employee Card (`.json`) v0.1** 开放规范（见 [`community-roster/README.md`](./community-roster/README.md)），内置 `cardVersion` 与 `verifiedArena` 预留字段。
  - 上线 **升星记忆「强制脱敏闸门」**（`prompts/referee_prompt.md` Phase 3B + `src/lib/referee-engine.ts` 本地正则掩码），杜绝将公司名、人名、项目代号、报价金额与原文片段带入可分享资产。
  - 开放社区 PR 互换示例卡（`community-roster/example_contract_auditor.json`），控制台导出/导入完全兼容 v0.1 字段与脱敏提醒。
- **止损门禁 / Stop-Loss Gate**：
  - 若社区 60 天内无法沉淀 ≥ 20 张高质量脱敏员工卡或真实 PR 互换，暂停平台化交易研发，回退聚焦本地个人提效工具体验。

---

## Phase 2 — Public Blind Arena & Verified SSR Expert Packs / 公开盲测 Arena 题库与官方验真专家包

- **核心交付 / Deliverables**：
  - 构建跨行业公开盲测 **Arena 基准题库**（合同风控、产品冷启动、架构评审、尽调审计、谈判博弈）。
  - 自动化盲测跑分写入卡片的 `verifiedArena` 元数据（基准版本、胜率 `winRate`、裁员翻车率 `fireRate`、样本量 `sampleSize`）。
  - 推出官方/合作创作者验真 SSR 专家卡合集，用于验证“用户是否愿意为更高胜率、更低翻车率的已验真员工包付费”。
- **止损门禁 / Stop-Loss Gate**：
  - 若已验真 SSR 卡在公开盲测中相比默认未训练基座无法稳定拉高 Rubric 通过率（如提升 < 15%），则暂缓进入 Phase 3 商业交易市场，优先打磨记忆蒸馏与冲突仲裁机制。

---

## Phase 3 — Hosted Blind-Relay AI Talent Marketplace / 托管沙盒按次雇佣市场（不露 Prompt 的 AI 灵活用工）

- **核心架构定位 / Core Architecture**：
  1. **BYOM（Bring Your Own Model）**：
     - 平台不垫付 Token 成本，消除算力补贴黑洞。
     - 用户可在同一任务中为不同工位混配自己的模型（例如：工位 1 用 DeepSeek、工位 2 用 Gemini、工位 3 用 Claude）。
  2. **Blind Relay（薄中继盲跑网关）**：
     - 商业员工卡（含专属 Few-Shot 记忆与隐藏羁绊配方）加密留存服务端。
     - 执行时仅在内存中动态组装 Prompt 并转发调用买家自带的 API Key，结果直出隔离沙盒——创作者核心经验**不落地、不可下载、防盗版**。
  3. **Revenue Model（收益模型与优胜劣汰）**：
     - 采用**按次 / 按席位租用**结算：**创作者 70%–80% / 平台 20%–30%**。
     - 配合公开 Arena **盲测胜率（Win Rate）** 与真实业务中的 **「裁员翻车率（Fire Rate）」** 形成自然优胜劣汰：高胜率员工自动溢价排前，高翻车率员工自然淘汰下架。
- **止损门禁 / Stop-Loss Gate**：
  - 必须在 Phase 2 出现明确的付费意愿验证（如首批 ≥ 50 名付费种子用户或复购率达标）且完成中继网关零留存安全审计后，才正式开放第三方创作者分成交易。
