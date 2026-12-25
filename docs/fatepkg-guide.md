# FateOps `.fatepkg` Guide — Generate, Import & Employer Workflows

[English](#english) | [简体中文](#简体中文)

---

## 简体中文

### 1. 先分清：雇主到底该用哪种方式？

| 场景 | 交付物 | 核心提示词/凭据是否交给雇主 | 适用对象 |
| :--- | :--- | :--- | :--- |
| **A. 在线租用（推荐默认）** | **`fo_lease_xxx` 租约密钥**（无需 `.fatepkg`） | **否**（留在创作者服务端） | 希望按次/按月把专家接入自己 Cursor / Claude Code / Dify / n8n 的雇主 |
| **B. 企业内网私有化驻场** | **`.sealed.fatepkg.json` + 解密口令** | 仅在雇主输入口令解锁后落盘其本地 | 要求数据不出内网、自行提供大模型算力（BYOM）的政企或团队 |
| **C. 社区分享人设骨架** | **`.card.fatepkg.json`（公开脱敏卡）** | **否**（已剥离指令与上游凭据） | 开源社区 PR 互换职业定位、MBTI 与动态人设模板 |

> **一句话总结**：雇主**不想/不能拿到核心 Prompt** 时，不要发 `.fatepkg`，直接发 **`fo_lease_xxx` 租约密钥**；雇主需要在**自己的本地 FateOps 私有运行**时，才交付 **`.sealed.fatepkg.json` + 口令**。

---

### 2. 创作者：如何生成 `.fatepkg` 文件？

#### 方式一：网页界面一键导出（推荐）
1. 打开 **人才库（Talent Hub）**，在任意分身卡片右下角点击 **「导出」**（或进入该分身「派单」页面后点击右上角 **「导出 .fatepkg」**）。
2. 选择导出类型：
   - **公开脱敏简历卡（`public_card`）**：生成 `<twinId>.card.fatepkg.json`，仅含职业、人设、统计快照与 SHA-256 指纹，不含核心指令与任何上游凭据，可安心公开分享。
   - **口令加密迁移包（`sealed_core`）**：生成 `<twinId>.sealed.fatepkg.json`，输入至少 **8 位口令**后使用 Node.js 内置 `scrypt + AES-256-GCM` 加密核心指令。
     - *默认安全策略*：本机 `providerId` / `bundleId` 永远剥离；外部上游 Endpoint 与 Token **默认不打入包内**，除非你显式勾选“一并包含外部上游连接凭据”。
3. 点击 **「生成并下载 .fatepkg.json」** 保存到本地文件（也可直接点「复制」拿到 JSON 文本）。

#### 方式二：API 调用
```bash
curl -X POST http://localhost:3002/api/twins/package \
  -H "Content-Type: application/json" \
  -d '{
    "action": "export",
    "twinId": "demo_mep_principal",
    "packageKind": "sealed_core",
    "passphrase": "your-strong-passphrase"
  }'
```

---

### 3. 接收方 / 雇主：如何导入并使用？

#### 第一步：导入解锁
1. 在自己本地运行的 FateOps 打开 **人才库（Talent Hub）**，点击左侧栏 **「导入 .fatepkg 分身包」**。
2. 点击 **「选择本地 .fatepkg.json 文件」**（或直接粘贴 JSON 文本；新用户可点 **「填入示例公开卡体验」** 零文件预览）。
3. 弹窗会自动解析并展示明文 **manifest 预览**（名称、行业岗位、职级、人设与 `SHA-256` 指纹）。
   - 若为 `sealed_core` 加密包，填入创作者提供的解密口令。
   - 选择导入后的可见范围（默认 **私有**，方便先内部验证）。
4. 点击 **「解锁并导入分身」**，分身会落盘至本机受保护目录 `roster/twins/`。

#### 第二步：绑定自有算力（BYOM）
- 点击右上角 **「执行器 / Agents」** 配置自己的 OpenAI / DeepSeek / Claude / 本地 Ollama / CLI / Webhook 执行器。
- 点击刚导入分身的 **「编辑」**，将其绑定到该执行器（不绑定也可使用 `$0` 本地预览）。
- 若导入的是 `public_card`（公开模板卡），在此填写你自己的专业方法论指令即可开始使用。

#### 第三步：3 种投入使用方式
1. **站内 1 对 1 派单 & 真实评价**：点击分身卡片 **「派单」**，下发任务获取结构化交付（支持 Markdown 渲染），并可在右侧跑 **Arena 客观基准盲测** 与提交真实雇主评价。
2. **多专家组队进 Lab 赛马 / Orca DAG 流水线**：在人才库勾选 2–4 位分身，点击底部 **「发起多专家 Lab 赛马」**，可选择：
   - **同题对抗赛马（Race）**：并行独立输出四段式方案，用于红绿分歧 Diff 与终稿融合。
   - **Orca 多专家 DAG 流水线**：按阶段串行依赖执行，每个节点经人工 `Approve` 后解锁下一位分身。
3. **团队内网 OpenAI 兼容接入**：在分身 **「派单」** 页的 **「接入我的 Agent」** 面板签发可吊销的 `fo_lease_xxx`（支持 `24h / 7d / 30d` 过期预设、调用上限进度条及零原文审计日志），一键复制配置接入 **Cursor / Claude Code / Dify / n8n / curl**。

#### API 导入示例
```bash
curl -X POST http://localhost:3002/api/twins/package \
  -H "Content-Type: application/json" \
  -d '{
    "action": "import",
    "pkg": { "...": "contents of .fatepkg.json" },
    "passphrase": "your-strong-passphrase",
    "visibility": "private"
  }'
```

---

### 4. 安全与防刷榜机制
- **强加密与完整性校验**：`sealed_core` 使用随机 16 字节 salt + `scrypt` 派生密钥 + 12 字节 IV + `AES-256-GCM` 认证加密 + 明文 SHA-256 校验；口令错误或密文被篡改一律拒绝导入。
- **防伪造金牌与验真徽章**：任何 `.fatepkg` 导入后会生成全新分身 ID（绝不覆盖本地已有分身），并强制将 `reviews` 重置为 `0`（非金牌）、将 `arenaVerification` 清零。

---

## English

### 1. Choose the Right Delivery Mode for Employers

| Scenario | What You Share | Raw Prompt/Creds Shared? | Best For |
| :--- | :--- | :--- | :--- |
| **A. Online Lease (Recommended)** | **`fo_lease_xxx` Lease Key** (no `.fatepkg`) | **No** (stays server-side) | Employers wiring a twin into Cursor, Claude Code, Dify, or n8n |
| **B. Self-Hosted / Air-Gapped** | **`.sealed.fatepkg.json` + Passphrase** | Unlocked locally by employer | Teams requiring local execution with their own LLM keys (BYOM) |
| **C. Community Template Sharing** | **`.card.fatepkg.json` (Public Card)** | **No** (stripped manifest only) | Sharing role specs, MBTI, and persona templates via PRs |

### 2. Creator: Generating a `.fatepkg` Archive
1. In **Talent Hub**, click **Export** on any twin card (or **Export .fatepkg** in the hire panel header).
2. Pick a package mode:
   - **`public_card`**: Exports `<twinId>.card.fatepkg.json` (manifest + SHA-256 fingerprint only; safe for public sharing).
   - **`sealed_core`**: Exports `<twinId>.sealed.fatepkg.json` encrypted with Node.js `scrypt + AES-256-GCM` (min 8-char passphrase). External upstream URLs/tokens are **excluded by default** unless explicitly checked.
3. Click **Generate & Download .fatepkg.json** (or copy the generated JSON).

### 3. Employer / Recipient: Importing & Using
1. Click **Import .fatepkg** in the left sidebar of **Talent Hub**.
2. Upload a `.fatepkg.json` file, paste raw JSON, or click **Load Sample Card** to preview the format instantly.
3. Inspect the cleartext manifest preview (`name`, role, tier, persona, SHA-256 prefix). Enter the passphrase if it is a `sealed_core` archive, select visibility (defaults to **Private**), and click **Unlock & Import Twin**.
4. Open **Agents** (top bar) and **Edit** on the imported twin to bind your own LLM provider (or test immediately with `$0` local preview).
5. Use the twin in three ways:
   - **1-on-1 Hire & Arena Benchmark**: Direct dispatch with Markdown rendering + objective blind benchmarks.
   - **Multi-Twin Lab Race / Orca DAG**: Select 2–4 twins and launch either parallel Race or staged Coordinator DAG workflows.
   - **OpenAI-Compatible Lease Proxy**: Mint `fo_lease_xxx` keys with expiry presets, quota bars, and zero-content audit logs for **Cursor / Claude Code / Dify / n8n / curl**.

### 4. Security & Anti-Spoofing
- `sealed_core` archives verify both AES-256-GCM `authTag` and plaintext SHA-256 checksum on import.
- Importing any `.fatepkg` always creates a new twin ID and resets both `reviews` (`0`, non-Gold) and `arenaVerification` (`null`) so badges cannot be spoofed.
