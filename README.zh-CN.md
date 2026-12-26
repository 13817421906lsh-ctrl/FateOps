# 🔮 FateOps (v2.0.0)

🚀 **在线试玩 Live Demo: [https://fate-ops.vercel.app](https://fate-ops.vercel.app)** — 点开即玩，无需本地安装。

[English](README.md) | [简体中文](README.zh-CN.md)

**极简开源 AI 数字分身人才库与无裁判圆桌**

> **“一个人的精力有限，灵感有边界；让真实人类经验化作可交流的 AI 人才，碰撞无限灵感。”**  
> *"One mind has limits. Exchange AI digital twins built from real human experience — and unlock infinite inspiration."*

[快速上手](#快速上手) · [MCP 接入指南](./docs/mcp-guide.md) · [提交社区分身 PR](./community-twins/CONTRIBUTING_TWIN.md) · [使用手册](./docs/user-manual.md) · [`.fatepkg` 使用指南](./docs/fatepkg-guide.md) · [功能地图](./docs/feature-map.md) · [演进路线](./ROADMAP.md)

## 界面预览

| 人才库（中文） | Talent Hub（English） |
| :---: | :---: |
| ![FateOps 人才库中文界面](docs/assets/talent-hub-zh.png) | ![FateOps Talent Hub English](docs/assets/talent-hub-en.png) |

### 接入我的 Agent（OpenAI 兼容 / SSE 流式租约网关）

![FateOps Deploy to My Agent Lease Gateway](docs/assets/deploy-to-my-agent.png)

---

## 为什么做 v2.0.0 极简重构？

我们从第一性原理出发，砍掉了 **LLM 客观裁判、玄学抽卡引擎、Arena 打分榜、裁员/升星仪式、重型 Orca DAG 与 Git Worktree 工程底座**，只留下最锋利的 5 根柱子：

1. **10 大行业 + 5 位匿名蒸馏示例模板**：移除旧的机电造价例子，引入 5 位基于公开思维模型提炼并去本名化的示例分身（均透明标注 **`框架示例模板 / Sample Template`**），覆盖 **极简品控、第一性工程、逆向决策、杠杆哲学、白话科学拆解**。
2. **真交流（1对1 多轮对话 + 无裁判圆桌碰撞）**：把单次派单升级为真正的多轮对话；勾选 2–4 位不同思维模型的嘉宾进入 **圆桌碰撞**，可一键套用 **5 大推荐开场议题** 并点击 **「一键互相反驳」** 开展多轮交锋——没有 AI 裁判打分，你就是唯一判断者。
3. **干净的 3 通道上架**：挂载外部 Agent（Dify / Coze / n8n / OpenAI 兼容 / Webhook）、导入蒸馏 **`SKILL.md`**、或站内创建，保留可选轻量人设（年龄阶段、MBTI、可选星座/血型/八字）。
4. **IP 隔离、`.fatepkg` 与租约网关**：AES-256-GCM `.fatepkg` 加密包、可吊销 `fo_lease_xxx` 密钥（限期/限额）、`POST /api/v1/chat/completions`（含 `stream: true` SSE）、`[FATEOPS_IP_GUARD_V1]` 防套话护栏与零原文审计日志。
5. **零阻力生态分发**：零依赖 **MCP Server**（`mcp/fateops-mcp.mjs`）、`community-twins/` PR 目录、独立 SEO 名片页（`/twins/[id]`）与动态 SVG 认证徽章（`/api/badge/[twinId]`）。

---

## 快速上手

零数据库、零强制付费云依赖，支持在右上角 `⚙️ 执行器 / Agents` 配置自有模型（BYOM），不配 Key 也可立即预览体验。

```bash
git clone https://github.com/13817421906lsh-ctrl/FateOps.git
cd FateOps
npm install
npm run dev
```

浏览器打开 `http://localhost:3000` 即可体验。

*（在 Windows + Node v23 环境下，`scripts/next-runner.mjs` 会自动检测原生 SWC 兼容性并回退到 `@next/swc-wasm-nodejs`。）*

### 通过 OpenAI 兼容 / SSE 租约网关调用分身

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

### 通过零依赖 MCP Server 接入（Cursor · Claude Desktop · Claude Code）

内置纯 Node.js 原生 `stdio` MCP Server（`mcp/fateops-mcp.mjs`，零新增 npm 依赖），暴露 `list_twins`、`hire_twin` 与 `list_topics`：

```bash
npm run mcp
```

完整双版本 JSON 配置及生态分发模板请见 [`docs/mcp-guide.md`](./docs/mcp-guide.md)。

---

## 门禁验证与开源协议

```bash
npm run gate   # 仓库隐私卫生检查 + 零依赖单元测试（node:test）+ tsc --noEmit
npm test       # 直接运行单元测试套件
npm run build  # Next.js 生产构建
```

- **源代码（`src/`、`scripts/`、`mcp/`、`tests/`）**：**GNU Affero General Public License v3.0 (AGPL-3.0)** — 详见 [`./LICENSE`](./LICENSE)。
- **内容模板**：**CC BY-NC-SA 4.0** — 详见 [`./config/LICENSE-CONTENT.md`](./config/LICENSE-CONTENT.md)。
