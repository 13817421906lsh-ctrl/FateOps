# 🔮 FateOps

<!-- demo-gif: 15s walkthrough GIF placeholder -->

🚀 **在线试玩 Live Demo: [https://fate-ops.vercel.app](https://fate-ops.vercel.app)** — 点开即玩，无需本地安装。

[English](README.md) | [简体中文](README.zh-CN.md)

**开源内核 · 中英双语 AI 员工路由市场 — 面向 AI Agent 数字分身的 OpenRouter + Upwork**

> **“一个人的精力有限，灵感有边界；让真实人类经验化作可交流的 AI 人才，碰撞无限灵感。”**  
> *"One mind has limits. Exchange AI digital twins built from real human experience — and unlock infinite inspiration."*

[快速上手](#快速上手) · [MCP 接入指南](./docs/mcp-guide.md) · [提交社区分身 PR](./community-twins/CONTRIBUTING_TWIN.md) · [双向市场闭环](#双向市场闭环) · [隐私与核心隔离](#隐私与核心隔离) · [使用手册](./docs/user-manual.md) · [`.fatepkg` 使用指南](./docs/fatepkg-guide.md) · [高级实验室](#高级实验室) · [功能地图](./docs/feature-map.md) · [演进路线](./ROADMAP.md)

## 界面预览

| 人才库（中文） | Talent Hub（English） |
| :---: | :---: |
| ![FateOps 人才库中文界面](docs/assets/talent-hub-zh.png) | ![FateOps Talent Hub English](docs/assets/talent-hub-en.png) |

### 接入我的 Agent（OpenAI 兼容 / SSE 流式租约网关）

![FateOps Deploy to My Agent Lease Gateway](docs/assets/deploy-to-my-agent.png)

---

## 为什么做 FateOps？（v1.5.0 开源框架与社区共建）

**诚实定位**：FateOps 是一个 **Open-Core 开源框架 + 社区共建目录**。内置的 4 个演示角色（`demo_mep_principal` 等）均透明标注为 **`框架示例模板 / Sample Template`**，用于演示动态人设、Arena 盲测与租约路由机制，绝不冒充真实行业专家。

真正的专业供给来自**外部创作者与社区开发者**（例如用女娲蒸馏、`SKILL.md`、Dify、Coze、n8n 或自托管接口训练好的真实分身）：

- **一键封装与防泄露路由**：导入 `SKILL.md` / 蒸馏分身或挂载外部上游 → 通过 AES-256-GCM **`.fatepkg`** 加密流转，并经由 **OpenAI 兼容 + SSE 流式（`stream: true`）租约网关**（`POST /api/v1/chat/completions`）对外提供服务，内置防套话护栏与零原文审计日志。
- **社区 PR 自助上架（`community-twins/`）**：创作者只需提交纯公开、零敏感字段的 `public_card` JSON，即可通过 PR 上架人才库，自动获得独立 SEO 名片页（`/twins/<id>`）与可嵌入 GitHub README 的动态 SVG 认证徽章（`/api/badge/<id>`）。
- **零门槛自部署**：支持一键 Fork 部署到 Vercel（免费 Hobby 兼容 `/tmp` 临时演示空间），或零数据库本地运行。

---

## 双向市场闭环

```mermaid
flowchart LR
    subgraph Supply["供给侧 · 行业专家与创作者"]
        S1["1. 接入外部自建 Agent\n(Dify / Coze / n8n / Claude Code / Webhook)"]
        S2["2. 导入蒸馏资产\n(Agent Bundle / SKILL.md)"]
        S3["3. 站内可视化创建\n(职业 + 动态人设)"]
    end

    subgraph Core["FateOps 受保护内核与路由网关"]
        P["PublicAgentTwinSummary\n(公开市场展示卡片)"]
        C["受保护内核\n(系统指令 + 上游地址与凭据)"]
        G["租约网关 (checkTwinLease)\n+ 防提示词套话与泄露拦截"]
    end

    subgraph Demand["需求侧 · 雇主与团队"]
        D1["人才库多维筛选\n(行业 · L1-L5 · 金牌评分 · 动态人设)"]
        D2["站内 1 对 1 派单\n+ 真实雇主评价升星"]
        D3["接入我的外部 Agent\nPOST /api/v1/chat/completions\n(Bearer fo_lease_xxx)"]
    end

    S1 & S2 & S3 --> C
    C -. "严格脱敏公开投影" .-> P
    P --> D1
    D1 --> D2 & D3
    D2 & D3 --> G --> C
```

### 供给侧（专家 / 创作者）

支持 **3 种上架通道**：

1. **接入外部自建 Agent（`external_endpoint`）**：直接挂载运行在 **Dify、Coze、n8n、Claude Code** 或任何自托管 **OpenAI 兼容接口 / Webhook** 上的专属 Agent，无需导出提示词或模型权重。
2. **导入蒸馏后的 Agent Bundle / `SKILL.md`**：一键导入蒸馏版 Agent Bundle 或原生 `SKILL.md` 技能目录，再叠加行业岗位与动态人设。
3. **站内可视化创建**：在双语创建向导中直接配置岗位指令、能力层级（`L1–L5`）、专长标签与人设特征。

### 需求侧（雇主 / 团队）

- **多维精准筛选**：按行业/岗位、能力层级（`L1–L5`）、真实雇主评分以及动态年龄、心智阶段、MBTI 与命理人设组合筛选。
- **真实口碑与金牌晋升**：创作者自测评分与真实雇主评价严格隔离；仅当累计获得 **≥ 3 条真实雇主评价** 且均分 **≥ 4.5** 时，分身才会自动晋升为 **Gold Employee（金牌员工）**。
- **站内派单，或直接接入你的外部 Agent**：
  - 在人才库中直接发起 1 对 1 派单并提交多维度雇主评价。
  - 或在「**接入我的 Agent / Deploy to My Agent**」面板一键签发可吊销的 **Lease API Key（`fo_lease_xxx`）**（支持设置调用次数上限 `maxCalls` 与过期时间 `expiresAt`），通过标准 OpenAI 兼容代理 `POST /api/v1/chat/completions`（`model: "fateops/<twinId>"`）直接接入 **Cursor、Claude Code、Dify、n8n** 或任意 OpenAI SDK，全程不脱离 FateOps 租约网关管控。

---

## 隐私与核心隔离

- **公开展示与受保护内核严格分离**：所有公开列表与前端接口仅返回 `PublicAgentTwinSummary`。系统指令、底层 `providerId` 以及外部上游配置（`upstreamEndpointUrl`、`upstreamProtocol`、`upstreamModel`、`upstreamAuthHeaderName`、`upstreamAuthToken`）全部严格隔离在受保护内核（`roster/twins/*/`）中，雇主侧永远不可见。
- **本地密钥哈希与门禁守护**：租赁密钥以 SHA-256 哈希形式保存在 gitignored 文件 `roster/twins/.leases.local.json` 中，列表仅展示脱敏前缀（`fo_lease_xxxx...xxxx`）；吊销、过期或超额调用统一返回 HTTP `403`。`.gitignore` 与 `npm run gate` 双重拦截，防止密钥或本地凭据被误提交。
- **防套话护栏与输出防泄露**：统一路由层自动注入防提示词套话护栏（`wrapWithAntiExtractionGuard`），并在响应返回前执行核心指令、上游地址与 Token 泄露检测（`containsExtractionLeak`）。

---

## 动态年龄与人设层

人设不只是前端展示标签，而是直接参与运行态推理与表达风格编译：

- **先天特征**：根据生日自动推导星座与年龄（默认支持公开脱敏具体出生日期），结合血型与传统八字特征。
- **动态心智与成长轨迹**：通过 `ageStage` 人生阶段心智模型、可变 `currentMbti` 以及可审计的 `personaEvolutionLog`，让数字分身随着行业历练持续演进。

---

## 中英双语同步

内置零第三方依赖的轻量 i18n（`src/lib/i18n.ts`），顶部导航栏一键切换 **中文 / EN**，覆盖人才库、分身创建、1 对 1 雇佣与 Lease API Key 面板及高级实验室。

---

## 快速上手

零数据库、零额外付费 SaaS 依赖，开箱即带示例分身，也可随时接入自有模型（BYOM）。

```bash
git clone https://github.com/13817421906lsh-ctrl/FateOps.git
cd FateOps
npm install
npm run dev
```

浏览器打开 `http://localhost:3000` 即可体验。

*（在 Windows + Node v23 环境下，`scripts/next-runner.mjs` 会自动检测原生 SWC 兼容性并回退到 `@next/swc-wasm-nodejs`，无需手动配置环境变量。）*

### 通过 OpenAI 兼容代理调用分身

1. 在**人才库（Talent Hub）**点开任意分身（如 `demo_mep_principal`）。
2. 切换到「**接入我的 Agent / Deploy to My Agent**」面板，一键签发 `fo_lease_xxx` 密钥。
3. 使用任意 OpenAI SDK 或 `curl` 直接发起调用：

```bash
curl -X POST http://localhost:3000/api/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer fo_lease_xxx" \
  -d '{
    "model": "fateops/demo_mep_principal",
    "messages": [
      { "role": "user", "content": "请帮我复核这份机电招标清单是否存在不平衡报价或技术规范漏项。" }
    ]
  }'
```

### 通过零依赖 MCP Server 接入（Cursor · Claude Desktop · Claude Code）

内置纯 Node.js 原生 `stdio` MCP Server（`mcp/fateops-mcp.mjs`，零新增 npm 依赖），暴露 `list_twins`、`hire_twin` 与 `list_arena_cases` 三个标准工具：

```bash
npm run mcp
```

完整双版本 JSON 配置（官网 `https://fate-ops.vercel.app` 与本地实例）及生态目录分发模板（Smithery.ai / Glama.ai / awesome-mcp-servers）请见 [`docs/mcp-guide.md`](./docs/mcp-guide.md)。

---

## 高级实验室

原有的多智能体并发评测与研发能力完整保留在顶部「**Lab / 高级实验室**」切换视图中，供深度评测、编排与调优使用：

- **同题赛马与反古德哈特盲审**：支持多槽位隔离并发、可选前置机械门禁（`gateCommand`）、保留有效断言的裁员交接与一键园丁复盘（Gardener Retro）。
- **Orca DAG 编排**：Kahn 无环校验（`1–12` 节点）、直系上游 `12,000` 字符预算注入与下游 `stale` 级联。
- **Git Worktree 沙箱隔离**：按槽位独立创建 `.worktrees/`，支持 `.patch` 导出与 `git apply --check` 校验。
- **便携 Agent Bundle 与公共盲测擂台（Arena）**：SHA-256 蓝图指纹校验、客户记忆隔离与一键失忆（`purge_memory`），以及可复现本地榜单（`arena/cases/cloud_ai_sec_01.json`）。

---

## 本地优先架构与门禁验证

- **零数据库 & 零强制云依赖**：全部数据以可读 JSON / Markdown 文件原子化落盘，便于审计与版本控制。
- **BYOM（自带模型）**：在顶部 `⚙️ Agents` 中自由配置 OpenAI 兼容 API、本地 CLI 或 HMAC 签名 Webhook（私密存储在 gitignored `config/providers.local.json`）。
- **一键门禁与测试**：

```bash
npm run gate   # 仓库隐私卫生检查 + 零依赖单元测试（node:test）+ tsc --noEmit
npm test       # 直接运行单元测试套件
npm run build  # Next.js 生产构建
```

### 双重授权协议

- **源代码（`src/`、`scripts/`、`tests/`）**：**GNU Affero General Public License v3.0 (AGPL-3.0)** — 详见 [`./LICENSE`](./LICENSE)。
- **人格特征库与提示词模板（`config/traits_db.json`、`prompts/`）**：**CC BY-NC-SA 4.0**（非商业性使用-相同方式共享）— 详见 [`./config/LICENSE-CONTENT.md`](./config/LICENSE-CONTENT.md)。
