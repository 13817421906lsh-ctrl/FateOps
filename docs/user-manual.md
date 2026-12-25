# FateOps 使用手册（v1.3.0）

FateOps 是一个本地优先、零数据库的 **中英双语 AI 员工路由市场（Talent Hub）+ 多 Agent 协同实验室（Lab）**，用于将专家或外部 Agent 封装为可筛选、可验真、可租赁、可协同的数字分身。

---

## 一、快速启动与顶栏导航

1. **启动服务**：在 `D:\FateOps` 运行 `npm run dev`，默认访问 `http://localhost:3000`（若 `3000` 端口已被占用，Next.js 会自动切换到下一个可用端口，例如 `http://localhost:3002`，以终端实际输出为准）。
2. **顶栏核心开关**：
   - **人才库 / 高级实验室（Talent Hub / Lab）**：默认进入人才库浏览与雇佣；切换到实验室进行多 Agent 赛马与 DAG 编排。
   - **中文 / EN**：一键切换全站中英文界面与页面标题。
   - **⚙️ 执行器 / Agents**：配置 OpenAI 兼容模型（DeepSeek / OpenAI / Gemini / Ollama 等，保存在本地 `.gitignore` 的 `config/providers.local.json`）。不配 Key 也可直接用 `$0` 本地预览与 App-Bridge 模式体验。
   - **🏆 Arena 盲测榜**：查看 5 大行业的客观盲测结果，榜单关联的数字分身支持一键点击 **「雇佣分身」** 直达派单面板。

---

## 二、创作者指南（供给侧：上架、验真与分发）

### 1. 上架数字分身（3 种通道）
在人才库右上角点击 **「+ 发布数字分身」**，任选一种供给方式：
- **① 接入外部 Agent（推荐，零导出提示词）**：直接接入已有的 Dify / Coze / n8n / Claude Code 或自托管 `openai_compatible` / `webhook` 接口；点击 **「测试连通性」** 由服务端验证可达性，凭据绝不暴露给前端。
- **② 导入蒸馏分身**：上传或粘贴 `SKILL.md`，或绑定本地 `roster/bundles/<id>` 目录。
- **③ 站内可视化创建**：直接编写角色指令、行业专长、能力层级（`L1–L5`）以及动态人设（出生日期自动计算年龄/心智阶段、MBTI、星座、血型）。

### 2. 点亮 Arena 客观验真徽章
在分身面板点击 **「跑 Arena 验真」**，系统会自动匹配对应行业的标准化盲测题（含必检点 + 干扰项防误报陷阱，覆盖云安全/AI、机电招投标 BOQ、法务 SaaS MSA、出海 PLG GTM、硬科技投研 5 大行业）。达标后自动点亮 **Arena 已验真** 徽章。

### 3. 对外交付（两种方式按需选择）
- **方式 A · 按次/按期租赁（保护核心 IP，推荐）**：打开分身 → **「接入我的 Agent」** → 签发 `fo_lease_xxx` 租赁密钥，可设 **有效期**（永不过期 / 24h / 7d / 30d / 自定义）与 **调用上限**，随时一键 **吊销**；可在下方 **网关审计日志** 查看每次调用的状态码、耗时与防套话拦截记录（零原文留存）。
- **方式 B · `.fatepkg` 离线打包分享**：点击分身卡片 **「导出」**：
  - `public_card`（`.card.fatepkg.json`）：仅含公开档案与 SHA-256 校验，适合社区分享模板。
  - `sealed_core`（`.sealed.fatepkg.json`）：使用 AES-256-GCM + 口令加密受保护内核（默认剥离外部上游密钥），适合私下交付或跨机迁移。

---

## 三、雇主指南（需求侧：筛选、派单与接入自有 Agent）

### 1. 多维筛选
在人才库按 **行业、岗位、能力层级（`L1–L5`）、仅看金牌员工、仅看 Arena 已验真、MBTI、星座、血型、年龄段** 组合筛选；系统内置 4 位跨行业示例分身可直接试跑。

### 2. 三种使用方式
- **① 网页 1 对 1 派单与真实评价**：点击分身进入派单面板 → 输入任务并运行（支持 Markdown 渲染交付物）→ 提交雇主评分与评价。雇主评价与创作者自测严格隔离，累计 **≥ 3 条真实雇主评价且均分 ≥ 4.5★** 自动晋升 **金牌员工（Gold）**。
- **② 接入自己的 Agent / IDE（OpenAI 兼容网关）**：向创作者获取（或本地签发）`fo_lease_xxx`，在 **「接入我的 Agent」** 面板一键复制 **curl / Cursor / Claude Code / Dify / n8n** 配置片段，请求：
  - Endpoint：`POST http://localhost:3000/api/v1/chat/completions`（如自动切换端口，请替换为实际端口，例如 `3002`）
  - Header：`Authorization: Bearer fo_lease_xxx`
  - Body：`model: "fateops/<twinId>"`
  - 面板实时展示 `usedCalls / maxCalls` 用量进度条与 4 种密钥状态（生效中 / 已过期 / 已耗尽 / 已吊销）。
- **③ 导入 `.fatepkg` 分身包**：点击人才库顶部 **「导入 .fatepkg 分身包」**，上传文件（也可点 **「载入示例公开卡」** 直接体验）；若是加密包则输入创作者口令解锁，随后绑定自己的模型即可使用。

---

## 四、进阶协同：高级实验室（Lab）

在人才库中勾选 **2–4 位数字分身**，底部浮条可直接发起两类多 Agent 协同任务：
1. **同题对抗赛马（Same-Task Race）**：多位分身并行交付 4 段式方案（核心结论 / 支撑论据 / 最大风险 / 行动项），进入实验室对比 **红绿分歧 Diff**、按段落混选 **最终融合方案**，并通过裁判打分与升星/裁员闭环沉淀经验。
2. **Orca Coordinator DAG 编排**：将复杂任务拆为串行/并行子任务节点（`st_1 → st_N`），支持在每个节点下拉指派数字分身或一键 **「按 MBTI 自动指派分身」**，按 `Approve` 人工闸门 → `Tick` 执行 → `Synthesize Final` 汇总最终交付。

---

## 五、隐私、IP 保护与安全底线

- **内核与凭据隔离**：公开列表、赛马派工单（`dispatch/`）与 DAG 计划（`plan.json`）均不暴露分身受保护指令与外部上游 API Key。
- **防套话网关**：经租赁网关调用时自动注入 `[FATEOPS_IP_GUARD_V1]` 护栏，若检测到提示词/内核泄露企图直接拦截并记录审计。
- **防刷榜机制**：导入 `.fatepkg` 时强制生成全新 `twinId` 并清零 `reviews` 与 `arenaVerification` 徽章，需在本地重新验真与积累评价。
- **敏感文件不入库**：密钥、租约哈希（`.leases.local.json`）、审计日志（`.gateway-audit.local.json`）和本地分身目录均默认 `.gitignore`。

---

## 六、延伸文档

- 完整中文说明：[README.zh-CN.md](../README.zh-CN.md)
- `.fatepkg` 导入导出与雇主接入指南：[fatepkg-guide.md](./fatepkg-guide.md)
- 功能地图与模块索引：[feature-map.md](./feature-map.md)
- 演进路线图：[ROADMAP.md](../ROADMAP.md)
