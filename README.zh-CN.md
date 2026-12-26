# 🔮 FateOps

<p align="center">
  <img src="docs/assets/global-ai-talent-market.jpg" alt="FateOps — 全球 AI 人才市场" width="100%" />
</p>

<p align="center">
  <strong>开源内核 · 全球 AI 人才市场与无裁判圆桌</strong><br />
  <em>“一个人的精力有限，灵感有边界；让真实人类经验化作可交流的 AI 人才，碰撞无限灵感。”</em>
</p>

<p align="center">
  <a href="https://fate-ops.vercel.app"><strong>🚀 在线体验</strong></a> ·
  <a href="README.md"><strong>English</strong></a> ·
  <a href="#快速上手">快速上手</a> ·
  <a href="#架构与工作流">架构与工作流</a> ·
  <a href="./docs/mcp-guide.md">MCP 接入</a> ·
  <a href="./community-twins/CONTRIBUTING_TWIN.md">提交分身 PR</a> ·
  <a href="./docs/fatepkg-guide.md">.fatepkg 指南</a> ·
  <a href="./docs/user-manual.md">使用手册</a> ·
  <a href="./docs/feature-map.md">功能地图</a>
</p>

---

## 为什么是 FateOps v2.0.0？

真实的人类经验不该沉睡在某个人的私人聊天记录里；创作者也不该为了分享思维而交出原始提示词、工作流或 API Key。

**FateOps v2.0.0** 回归第一性原理，做了一次彻底的极简重构——砍掉 **AI 客观裁判、玄学抽卡引擎、硬编码打分榜、裁员升星仪式以及重型 DAG / Worktree 工程底座**，只聚焦一件事：**把真实专业经验安全封装为 AI 数字分身，让人与人（以及你的外部 Agent）直接交流、碰撞灵感。**

### 五根核心柱子

| 核心能力 | 说明 |
| :--- | :--- |
| **1. 10 大行业 · 5 位匿名认知原型** | 覆盖 **10 大通用行业**（产品与工业设计、AI 与硬核工程、投资与多元决策、创业/杠杆与增长、科学原理与知识传播、写作/思想与内容、法务/合规与组织、消费/零售与体验、身心健康与认知心理、哲学/美学与人文）。内置 5 位去本名化的示例模板，统一透明标注 **`框架示例模板`**。 |
| **2. 1对1 多轮对话 + 无裁判圆桌碰撞** | 与任意分身连续多轮深聊，或召集 **2–4 位不同思维模型的嘉宾** 开启 **圆桌碰撞**。内附 **5 个推荐开场议题**，并排查看不同视角，点击 **「一键互相反驳」** 开启下一轮交锋。**没有 AI 裁判，你就是唯一判断者。** |
| **3. 干净的 3 通道上架** | ① **接入外部 Agent**（Dify / Coze / n8n / OpenAI 兼容 / Webhook，服务端连通性探测，零导出提示词）；② **导入 `SKILL.md`** 直接写入受保护内核；③ **站内创建**，保留可选轻量人设字段（年龄阶段 / MBTI / 可选星座·血型·八字）。 |
| **4. IP 隔离、`.fatepkg` 与租约网关** | 公开名片（`PublicAgentTwinSummary`）与受保护内核严格分离。支持 **`.fatepkg`** 离线流转（`public_card` / AES-256-GCM `sealed_core`），或签发可吊销的 **`fo_lease_xxx`** 密钥（限期/限额），经 `POST /api/v1/chat/completions`（含 **`stream: true` SSE**）对外服务，内置 `[FATEOPS_IP_GUARD_V1]` 防套话护栏与零原文审计日志。 |
| **5. 零依赖 MCP Server 与社区 PR 分发** | 内置纯 Node.js 原生 `stdio` **MCP Server**（`mcp/fateops-mcp.mjs`，零新增 npm 依赖），暴露 `list_twins`、`hire_twin` 与 `list_topics`。提交脱敏 `public_card` PR 至 `community-twins/`，自动生成独立名片页（`/twins/<id>`）与动态 SVG 徽章（`/api/badge/<id>`）。 |

---

## 架构与工作流

```mermaid
flowchart LR
    subgraph Supply["供给侧 · 创作者与领域专家"]
        S1["外部自建 Agent\n(Dify / Coze / n8n / Webhook)"]
        S2["蒸馏 SKILL.md\n(蓝图直导)"]
        S3["站内可视化创建\n(10 大行业 + 轻量人设)"]
    end

    subgraph Core["FateOps 受保护内核与租约网关"]
        P["公开名片\n(/twins/id · SVG 徽章)"]
        C["受保护内核\n(核心方法论 + 上游凭据)"]
        G["fo_lease_xxx 租约网关\nOpenAI/SSE + 防泄露护栏\n+ 零原文审计日志"]
    end

    subgraph Demand["需求侧 · 思考者与外部 Agent"]
        D1["1对1 多轮深聊\n+ 真实人类口碑"]
        D2["无裁判圆桌碰撞\n(2–4 人 · 5 推荐议题)"]
        D3["Cursor · Claude Code\nClaude Desktop · MCP"]
    end

    S1 & S2 & S3 --> C
    C -. "严格脱敏投影" .-> P
    P --> D1 & D2
    D1 & D2 --> G --> C
    D3 --> G
```

---

## 内置匿名示例模板（`Sample Template`）

内置 5 位基于公开思维模型提炼并去除本名的认知原型，仅供体验对话、圆桌与租约路由，绝不冒充真实人物：

| Twin ID | 原型名称 | 所属行业 | 层级 · 人设 |
| :--- | :--- | :--- | :--- |
| `sample_craft_product` | **极简品控官 · 乔木 (Kuro Craft)** | 产品与工业设计 | `L5` · ENTJ · 56 岁 |
| `sample_first_principles_eng` | **第一性工程师 · 铁律 (Axiom-01)** | AI 与硬核工程 | `L5` · INTJ · 55 岁 |
| `sample_inversion_sage` | **逆向智者 · 墨林 (Inversion Sage)** | 投资与多元决策 | `L5` · INTJ · 78 岁 |
| `sample_leverage_thinker` | **杠杆思想者 · 渡川 (Leverage Mind)** | 创业、杠杆与增长 | `L5` · INTP · 52 岁 |
| `sample_curious_physicist` | **好奇心导师 · 费明 (First-Light Mentor)** | 科学原理与知识传播 | `L5` · ENTP · 47 岁 |

> 真正的行业供给来自社区共建——欢迎阅读 [`community-twins/CONTRIBUTING_TWIN.md`](./community-twins/CONTRIBUTING_TWIN.md) 提交你的脱敏公开名片。

---

## 快速上手

零数据库、零强制付费云依赖。可直接打开 **[在线试玩 Live Demo](https://fate-ops.vercel.app)**，或在本地一键启动：

```bash
git clone https://github.com/13817421906lsh-ctrl/FateOps.git
cd FateOps
npm install
npm run dev
```

浏览器访问 `http://localhost:3000`。点击右上角 **`⚙️ 执行器 / Agents`** 可绑定自有模型 API（DeepSeek / OpenAI / Gemini / Ollama 等，私密保存在 gitignored `config/providers.local.json`）；不配 Key 也可立即预览体验。

*（在 Windows + Node v23 环境下，`scripts/next-runner.mjs` 会自动回退到 `@next/swc-wasm-nodejs`，无需手动设环境变量。）*

### 通过 OpenAI 兼容 / SSE 租约网关调用

```bash
curl -X POST http://localhost:3000/api/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer fo_lease_xxx" \
  -d '{
    "model": "fateops/sample_craft_product",
    "stream": true,
    "messages": [
      { "role": "user", "content": "我们首页功能太多，第一刀该砍掉什么？" }
    ]
  }'
```

### 通过零依赖 MCP Server 接入

```bash
npm run mcp
```

支持 **Cursor**、**Claude Desktop**、**Claude Code** 通过 JSON-RPC 2.0 `stdio` 调用 `list_twins`、`hire_twin` 与 `list_topics`。完整双版本配置与社区目录提交模板见 [`docs/mcp-guide.md`](./docs/mcp-guide.md)。

---

## 隐私隔离与防刷榜原则

- **内核与凭据绝不外泄**：原始系统指令、Provider 绑定与外部上游 URL/Token 仅存在于受保护内核中，公开接口、名片页与 `sitemap.xml` 永不暴露。
- **密钥哈希与零原文审计**：租赁密钥以 SHA-256 哈希落盘于 gitignored `roster/twins/.leases.local.json`；审计日志（`roster/twins/.gateway-audit.local.json`）仅记状态码、耗时、脱敏前缀与 `leakBlocked`，绝不留存对话原文。
- **防套话护栏**：所有网关请求自动注入 `[FATEOPS_IP_GUARD_V1]`，并在返回 JSON 或 SSE 分片前完成泄露检测与拦截。
- **防刷榜机制**：导入 `.fatepkg` 或提交 `community-twins/` PR 时评价记录自动清零；仅累计 **≥ 3 条真实人类评价且均分 ≥ 4.5★** 才会晋升金牌员工。

---

## 门禁验证与文档导航

```bash
npm run gate   # 仓库隐私卫生检查 + 零依赖单元测试（node:test）+ tsc --noEmit
npm test       # 直接运行单元测试套件
npm run build  # Next.js 生产构建
```

- [中文使用手册（`docs/user-manual.md`）](./docs/user-manual.md)
- [MCP 接入与分发指南（`docs/mcp-guide.md`）](./docs/mcp-guide.md)
- [`.fatepkg` 导入导出指南（`docs/fatepkg-guide.md`）](./docs/fatepkg-guide.md)
- [社区分身 PR 指南（`community-twins/CONTRIBUTING_TWIN.md`）](./community-twins/CONTRIBUTING_TWIN.md)
- [功能地图（`docs/feature-map.md`）](./docs/feature-map.md) · [演进路线（`ROADMAP.md`）](./ROADMAP.md)

### 双重开源协议

- **源代码（`src/`、`scripts/`、`mcp/`、`tests/`）**：**GNU Affero General Public License v3.0 (AGPL-3.0)** — 详见 [`./LICENSE`](./LICENSE)。
- **内容模板**：**CC BY-NC-SA 4.0** — 详见 [`./config/LICENSE-CONTENT.md`](./config/LICENSE-CONTENT.md)。
