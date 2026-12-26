# FateOps Feature Map (v1.6.0)

This map documents FateOps's core user-facing workflows across the **Talent Hub (Bilingual AI Employee Routing Marketplace)** and the **Advanced Lab**, along with exact module paths, API endpoints, and runtime verification evidence.

---

## Part A: Talent Hub — Bilingual AI Employee Routing Marketplace (v1.0.0–v1.6.0)

### 1. Bilingual Talent Directory & Multi-Filter Screening
- **UI Entry**: Default **Talent Hub (人才库)** view (`src/components/TalentDirectory.tsx`) + top-bar **中文 / EN** language switch (`src/lib/i18n.ts`).
- **Core Modules**:
  - `src/lib/i18n.ts` — Zero-dependency bilingual dictionary (`zh` / `en`) and `t()` helper.
  - `src/lib/agent-twins.ts` — Twin CRUD, birthday → zodiac/age derivation, `ageStage` / `currentMbti` / `personaEvolutionLog`, multi-filter screening, and employer-only Gold Employee promotion (`>= 3` employer reviews & avg `>= 4.5`).
  - `src/lib/demo-twins.ts` — Built-in zero-config demo digital twins (including `demo_mep_principal`).
- **API Endpoints**:
  - `GET /api/twins` — Returns stripped `PublicAgentTwinSummary[]` (supports industry, profession, capability level, MBTI, zodiac, age range, Gold-only, and keyword filters).
  - `POST /api/twins` — Creates/updates a twin in protected local storage (`roster/twins/*/`).
- **Verification Evidence**:
  - Public responses never expose `systemInstructions`, `providerId`, `bundleId`, exact masked `birthday`, or external upstream credentials.
  - Creator self-reviews are isolated from employer reviews and never trigger Gold promotion.

### 2. Three-Channel Supply Creation (In-App · Distilled Bundle / `SKILL.md` · External Agent)
- **UI Entry**: Talent Hub **Create / List Twin (创建/上架分身)** button → `src/components/CreateTwinModal.tsx`.
  - Tab 1: **In-App Creation** (role prompt, `L1–L5`, specialties, dynamic persona).
  - Tab 2: **Import Distilled Bundle / `SKILL.md`** (bind protected blueprint/skill without leaking raw prompt text publicly).
  - Tab 3: **Connect External Agent / 接入外部 Agent** (`sourceKind: 'external_endpoint'`, configuring `upstreamEndpointUrl`, `upstreamProtocol: 'openai_compatible' | 'webhook'`, `upstreamModel`, `upstreamAuthHeaderName`, `upstreamAuthToken`), with a server-side **Test Connection / 测试连通性** button.
- **API Endpoints**:
  - `POST /api/twins/probe` — Server-side upstream probe (`probeExternalUpstream` in `src/lib/marketplace-router.ts`): validates `http(s)://`, enforces `8s` timeout, probes `GET /models` with automatic `404/405` fallback to `POST /chat/completions` for `openai_compatible` (or `POST` ping for `webhook`), fills missing fields from protected core when `twinId` is supplied, and redacts any echoed token to `[REDACTED]`.
- **Verification Evidence**:
  - `upsertAgentTwin` validates `http(s)://` upstream URLs for `external_endpoint` twins and stores upstream credentials solely in `roster/twins/*/`.
  - `toPublicTwinSummary` strips all 5 upstream fields and exposes only boolean `hasExternalUpstream`.
  - Probe responses never return raw URLs or tokens; verified by `probeExternalUpstream` unit tests in `tests/marketplace-routing-gateway.test.ts`.

### 3. 1-on-1 Web Hire, Employer Reviews & Protected IP Guard
- **UI Entry**: Click any twin card → `src/components/TwinHirePanel.tsx` (1-on-1 dispatch with lightweight Markdown rendering via `src/components/SimpleMarkdown.tsx` + employer review submission).
- **Core Modules**:
  - `src/components/SimpleMarkdown.tsx` — Zero-dependency pure-React Markdown renderer (no `dangerouslySetInnerHTML`) supporting headings, blockquotes, lists, fenced code blocks, bold, and inline code.
  - `src/lib/hire-gateway.ts` — Pluggable lease checker (`checkTwinLease`), anti-extraction system prompt wrapper (`wrapWithAntiExtractionGuard`), and verbatim core leak detector (`containsExtractionLeak`).
  - `src/lib/marketplace-router.ts` — Shared `executeTwinViaCoreOrUpstream` routing to external upstream (`openai_compatible` / `webhook`), local provider, or local preview while enforcing IP guards and upstream URL/token leak blocking.
- **API Endpoints**:
  - `POST /api/twins/[id]/hire` — Executes a 1-on-1 hire task via `executeTwinViaCoreOrUpstream`.
  - `POST /api/twins/[id]/review` — Records `employer` or `creator_self` reviews and recalculates Gold status.
- **Verification Evidence**:
  - Prompt-extraction attempts are wrapped with `[FATEOPS_IP_GUARD_V1]` and blocked if core instructions or upstream secrets appear in output.

### 4. Demand-Side Lease API Keys & OpenAI-Compatible Routing Proxy
- **UI Entry**: `src/components/TwinHirePanel.tsx` → **Deploy to My Agent / 接入我的 Agent** section (1-click issue/revoke `fo_lease_xxx` with **`Never / 24h / 7d / 30d / Custom` expiry presets**, 4-state lifecycle badges **`Active / Expired / Exhausted / Revoked`**, quota progress bars `usedCalls / maxCalls`, 5-tab quick integration snippets **`curl` | `Cursor` | `Claude Code` | `Dify` | `n8n`**, and a live **Gateway Audit Log** panel highlighting `leakBlocked` IP Guard events).
- **Core Modules**:
  - `src/lib/lease-keys.ts` — Atomic SHA-256 hashed key store in gitignored `roster/twins/.leases.local.json`, plus deterministic `isLeaseExpired` / `resolveLeaseLifecycleStatus`.
  - `src/lib/gateway-audit.ts` — Zero-content, ring-buffered (`200` entries) local audit log in gitignored `roster/twins/.gateway-audit.local.json` recording status, latency, adapter kind, masked key, and `leakBlocked` events (never prompts, outputs, or plaintext keys).
  - `src/lib/marketplace-router.ts` — `routeOpenAiChatCompletion` enforcing lease validation, anti-extraction guard, `502` upstream error handling, and audit logging.
- **API Endpoints**:
  - `GET / POST / DELETE /api/twins/[id]/leases` — List masked leases, issue a new `fo_lease_xxx` key (plaintext returned once), or revoke an existing lease.
  - `GET / DELETE /api/twins/[id]/audit` — Read recent masked audit telemetry & summary counts, or clear local audit entries for a twin.
  - `POST /api/v1/chat/completions` — OpenAI-compatible routing proxy for Cursor, Claude Code, Dify, n8n, or any OpenAI SDK.
- **Verification Evidence**:
  - Both `.leases.local.json` and `.gateway-audit.local.json` are listed in `.gitignore` and enforced as forbidden by `scripts/gate-check.mjs`.
  - Verified by `tests/marketplace-routing-gateway.test.ts` and `tests/v110-governance-audit-fatepkg.test.ts`.

### 5. `.fatepkg` Public Card & AES-256-GCM Sealed Core Exchange (v1.1.0)
- **User Guide**: [`docs/fatepkg-guide.md`](./fatepkg-guide.md) (creator export, employer online lease vs. self-hosted import, API examples & anti-spoofing rules).
- **UI Entry**: `TalentDirectory` sidebar **Import `.fatepkg` / 导入分身包** button and card **Export / 导出** / `TwinHirePanel` **Export `.fatepkg` / 导出 .fatepkg** button → `src/components/TwinPackageModal.tsx` (includes built-in collapsible guide & **Load Sample Card** button).
- **Core Module**: `src/lib/fate-package.ts` — Uses Node.js built-in `node:crypto` (`scryptSync` + `aes-256-gcm` + SHA-256 integrity check).
- **API Endpoint**: `POST /api/twins/package` (`action: 'export' | 'import'`).
- **Verification Evidence**:
  - `public_card` strips `systemInstructions`, `providerId`, `bundleId`, and all 5 upstream fields.
  - `sealed_core` encrypts instructions (excluding external upstream credentials by default unless opted in), rejects wrong passphrases / tampered `authTag`, and always resets `reviews: []` and `arenaVerification: null` on import (anti-spoofing).

### 6. Arena Objective Verification Badges & Multi-Twin Lab Collaboration (v1.2.0–v1.3.0)
- **All 5 Industry Arena Cases** (`arena/cases/`):
  - `cloud_ai_sec_01.json` (Cloud & AI Security)
  - `mep_tender_boq_01.json` (MEP Retrofit BOQ & Tender Audit)
  - `legal_saas_msa_01.json` (Cross-Border Enterprise SaaS MSA & DPA)
  - `global_gtm_plg_01.json` (Open-Core Developer Tool Global GTM & PLG Pricing)
  - `hardtech_equity_dd_01.json` (AI Compute & Semiconductor Equipment Equity DD)
- **UI Entry**:
  - `TalentDirectory`: **Arena Verified Only** filter toggle, green verification badge (`Arena XX% (+XX% · X FP)` with SHA-256 hash tooltip), and `+ Team` selector (2–4 twins) + sticky **Launch Multi-Twin Lab Race** bar → `src/components/TeamRaceModal.tsx` (supports both **Same-Task Race** and **Orca Coordinator DAG** modes).
  - `TwinHirePanel`: **Arena Blind Benchmark** card (auto-selects the matching case for all 5 industries).
  - `ArenaModal`: Leaderboard **雇佣分身** button jumps straight into the verified twin's hire & lease workbench.
  - `OrchestrationBoard`: Per-node **Digital Twin dropdown** (`assign_twin`), **按 MBTI 自动指派分身** quick action, and twin-enabled `Run` without requiring global API keys.
- **Core Modules & APIs**:
  - `src/lib/twin-arena.ts` + `POST /api/twins/[id]/arena` — Executes blind benchmark scoring (BYOK referee when configured, deterministic domain-calibrated fallback otherwise), logs `twinId` to gitignored `arena/results.local.json`, and persists `arenaVerification`.
  - `src/lib/twin-team-race.ts` + `POST /api/twins/team-race` — Dispatches 2–4 selected Talent Hub twins straight into a Lab **Race** task (`agents/slot_*.md` in 4-section format) or **Orca DAG** pipeline (`plan.json` chained nodes) while keeping protected `systemInstructions` and upstream credentials out of `dispatch/` and `plan.json`.
  - `src/lib/dag-scheduler.ts` + `POST /api/tasks/[id]/subtasks/[subtaskId]` (`action: 'assign_twin'`) — Routes DAG nodes directly through `executeTwinViaCoreOrUpstream` (protected core + IP Guard) when `node.twinId` is assigned.

### 7. OpenAI SSE Streaming, Community PR Directory, Programmatic SEO & Dynamic SVG Badges (v1.4.0–v1.5.0)
- **OpenAI SSE Streaming (`v1.4.0`)**: `POST /api/v1/chat/completions` supports `stream: true` with pre-stream `401/403` lease enforcement, chunked `data: {...}` framing, leak blocking, and `[DONE]` termination.
- **Honest Origin Labeling**: `twinOrigin` (`sample_template` | `community_pr` | `local_user`) in `src/lib/types.ts` & `src/lib/demo-twins.ts` transparently marks all 4 built-in showcase profiles as **Sample Template / 框架示例模板** across `TalentDirectory.tsx`, `TwinHirePanel.tsx`, and `/twins/[id]`.
- **Community PR Directory (`community-twins/`)**: `src/lib/community-twins.ts` loads sanitized `public_card` JSON submissions (skipping `_*.json` templates), strips/rejects any protected keys or API/lease secrets, resets reviews/Arena scores (anti-spoofing), and integrates with `listAgentTwins()` and Vercel `outputFileTracingIncludes` (`next.config.ts`, `src/lib/data-root.ts`). See `community-twins/README.md` & `community-twins/CONTRIBUTING_TWIN.md`.
- **Programmatic SEO & Sitemap**:
  - `src/app/twins/[id]/page.tsx` — Public bilingual twin card page with `generateMetadata()`, dynamic badge preview, `CopyBadgeButton`, quick `curl` snippet, and `/?hire=<id>` deep-link.
  - `src/app/arena/[caseId]/page.tsx` — Public benchmark landing pages for all 5 industry Arena cases.
  - `src/lib/seo-sitemap.ts` + `src/app/sitemap.ts` + `src/app/robots.ts` — Auto-generated XML sitemap and crawler rules.
- **Dynamic SVG Verification Badges**: `src/lib/badge-svg.ts` + `GET /api/badge/[twinId]` returns XML-escaped `image/svg+xml` badges with `Cache-Control`, paired with 1-click **Copy README Badge** (`src/components/CopyBadgeButton.tsx`).
- **Verification Evidence**: Verified by `tests/v150-community-seo-badge.test.ts`.

### 8. Zero-Dependency MCP Server & Ecosystem Distribution (v1.6.0)
- **MCP Server**: `mcp/fateops-mcp.mjs` (`npm run mcp`) — Pure Node.js built-ins + global `fetch` implementing standard **MCP JSON-RPC 2.0 over stdio** (`initialize`, `notifications/initialized`, `ping`, `tools/list`, `tools/call`).
- **Exposed Tools**:
  - `list_twins` → `GET /api/twins` (supports `industry`, `level`, `mbti`, `goldOnly`, `arenaVerifiedOnly`, `q`; returns `twinOrigin` + `/twins/[id]` URLs; `src/app/api/twins/route.ts` now forwards `arenaVerifiedOnly`).
  - `hire_twin` → `POST /api/v1/chat/completions` (`model: "fateops/<twinId>"`, non-streaming, uses `args.leaseKey` or `FATEOPS_LEASE_KEY`, cleanly passes through `401/403` errors while redacting secrets via `redactSecret()`).
  - `list_arena_cases` → `GET /api/arena` (returns 5-industry benchmark overviews with check counts, leaderboard counts, and `/arena/[caseId]` URLs).
- **Distribution Guide**: [`docs/mcp-guide.md`](./mcp-guide.md) (Cursor / Claude Desktop / Claude Code dual configs + Smithery.ai / Glama.ai / `awesome-mcp-servers` / `awesome-ai-agents` submission templates).
- **Verification Evidence**: Verified by `tests/v160-mcp-server.test.ts` (mock `fetch`, zero sockets, full secret-redaction checks).

---

## Part B: Advanced Lab — Multi-Agent Orchestration & Benchmarking (v0.2–v0.4.5)

Accessible via the top-bar **Lab / 高级实验室** toggle (background task polling in `src/app/page.tsx` runs only when `viewMode === 'lab'` with an active task).

### 5. Same-Task Race + Mechanical Gate + Blind Judging
- **UI Entry**: Left sidebar `新建任务` → **Same-Task Race (Race)** → `盲盒招募` → `App-Bridge` or `BYOM` run → Right panel `客观裁判盲审` → `采纳升星` / `裁员交接`.
- **Optional Harness Gate**: Set `gateCommand` (e.g. `npm test`) or structured 3-field dispatch (`Goal` / `Done Criteria` / `Regression Guard`) in `NewTaskModal`; mechanical gate runs before LLM judging.
- **Verification Evidence**:
  - `workspaces/<taskId>/agents/slot_*.md` landed on disk.
  - `workspaces/<taskId>/referee_report.json` contains `evaluations`, `recommendedAction` (`synthesize_directly` or `fire_and_retry`), and optional `gateResult`.
  - On firing, `handoffs/fired_*.md` preserves verified `preservedClaims`.

### 6. Native Skill Directory Mounting (`roster/skills/`)
- **UI Entry**: Left sidebar bottom `Skill 员工 N` scan button → `NewTaskModal` checkbox list to bind `roster/skills/<folder>` + toggle `匿名盲跑模式（Blind Mode）`.
- **Verification Evidence**:
  - `GET /api/roster/skills` returns scanned skills with stable `anonymousAlias` (`Skill-A`, `Skill-B`, ...).
  - Full `SKILL.md` is mounted intact; only `references/` are truncated to budget.
  - With Blind Mode enabled, real skill/author names are masked to `anonymousAlias` before reaching the referee.

### 7. Agents Drawer (API Model / Local CLI / Webhook + Probe)
- **UI Entry**: Top bar `⚙️ Agents` button → `AgentsDrawer` → add/edit `openai_compatible`, `local_cli`, or `webhook` providers → click `Probe` to test connectivity.
- **Verification Evidence**:
  - Saved privately in gitignored `config/providers.local.json` with masked secrets in `GET /api/providers`.
  - `local_cli` passes prompts via `stdin` or temporary `{{prompt_file}}` with `shell: false`.
  - `webhook` sends optional `Authorization` + `X-FateOps-Signature: sha256=<hex>` HMAC header.

### 8. Coordinator DAG (`orchestrate`) + `git worktree` Sandbox
- **UI Entry**: `NewTaskModal` → **Coordinator DAG (Orca)** → center workbench switches to `OrchestrationBoard` → `生成 DAG 计划` → `Tick` / per-node `Run` / `Approve` / `Revise` / `Fire` / `Synthesize Final`.
- **Verification Evidence**:
  - `workspaces/<taskId>/plan.json` passes Kahn acyclic validation (`1..12` nodes) and serializes writes via `withPlanLock`.
  - Direct upstream injection uses full output when `<= 12,000` chars and falls back to `summary.md` (`<= 1,500` chars) otherwise.
  - `POST /api/tasks/[id]/worktree` creates isolated `.worktrees/<taskId>/<slotId>` with scoped `-c safe.directory=<path>`, exports `.patch`, runs `git apply --check`, and cleans up without dirtying the main repo.

### 9. Portable Agent Bundles + Public Benchmark Arena (`ArenaModal`)
- **UI Entry**: Left sidebar `Arena` button → `ArenaModal` (tabs: `基准用例` / `本地榜单` / `园丁复盘`) → click `以此用例发起盲测` (auto-enables Blind Mode).
- **Bundle API**: `GET / POST /api/bundles` (`validate`, `import`, `assemble`, `purge_memory`).
- **Verification Evidence**:
  - `roster/bundles/<id>/blueprint/` is validated via deterministic SHA-256 checksum and isolated from `workspaces/<clientScopeId>/company_memory.md`; `purge_memory` deletes client memory without touching `blueprint/`.
  - `arena/cases/cloud_ai_sec_01.json` scores binary checks + red-herring false positives + `netGainVsBaseline` + deterministic `resultHash`, storing local records in gitignored `arena/results.local.json`.
