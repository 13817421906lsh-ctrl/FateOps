# FateOps Roadmap

> **North Star**: *"One mind has limits. Exchange AI digital twins built from real human experience — and unlock infinite inspiration."*  
> **北极星**：“一个人的精力有限，灵感有边界；让真实人类经验化作可交流的 AI 人才，碰撞无限灵感。”

FateOps evolves in four concrete stages — from a local-first multi-agent workbench to a double-blind AI Talent Exchange where verified domain experts monetize their distilled experience without exposing private IP or touching client data.

## v0.2.0 — Local-First Multi-Agent Workbench (Shipped)
- Zero-database Next.js 15 + TypeScript workbench running locally on the filesystem.
- Dual-track Open-Core licensing: **GNU AGPL-3.0** (source code) + **CC BY-NC-SA 4.0** (Community Lite traits & prompts).
- **70% Jungian MBTI + 30% Metaphysics Blind-Box** cognitive decorrelation engine with team synergies.
- **Shared Read, Isolated Write** (`agents/slot_X.md`) parallel racing, upfront binary Pass/Fail Referee Rubric, Consensus/Divergence Diff, and section-level fusion.
- **Firing + 3-Sentence Handoff** (lossy context reset) and **Promotion (`1★ → 5★ SSR`)** with sanitized `community-roster/` Employee Cards.
- **BYOM Multi-Provider Drawer** (`⚙️ Agents`) and **Universal App-Bridge** (`master_dispatch_command.md`).

## v0.2.1 — Anti-Goodhart Referee Hotfix (Shipped)
- **No-Fire Pass Gate**: When all slots pass every binary rubric without collapsing into duplicates, default to `synthesize_directly` instead of forcing an unnecessary firing.
- **Anti-Goodhart Clause**: Explicitly ban rewarding or penalizing slots based on mechanical word counts or synthetic test-count phrasing; anchor decisions strictly on causal chain completeness and operational feasibility.
- **Preserved-Claims Lock**: Upgrade firing handoffs into two sections — *Verified Pitfalls (≤ 3 sentences)* + *Preserved Winning Chains* so replacements never drop previously discovered insights.

## v0.2.5 — Full Agent Skill Directory Mounting & Blind Mode (Shipped)
- **Native Full-Skill Roster (`roster/skills/<name>/`)**: Mount complete multi-file Agent Skill bundles (`SKILL.md` + `references/casebook.md` + `references/voice.md` + `FIDELITY.md`, compatible with open-source distillation ecosystems such as `nuwa-skill` and `colleague-skill`) without truncating core decision trees.
- **Blind Anonymization Toggle**: Automatically mask real names into anonymous aliases (e.g., `Skill Agent #01`) before Referee evaluation to eliminate halo bias.

## v0.3.0 — Universal Personal Agent Adapters & Orca-Style Orchestration (Shipped)
- **Universal Personal Agent Adapters (`v0.3-P1`)**:
  - **Local CLI Adapter**: Invoke local coding/reasoning CLIs (`claude`, `codex`, custom Python/Node scripts) safely via `spawn(..., { shell: false })`, `stdin`/temp-file prompt injection, `cwd` isolation, and env allowlists.
  - **Custom Webhook Adapter**: Connect personal workflows (Dify, n8n, Coze, FastAPI) via JSON POST with optional Bearer/HMAC-SHA256 signing and dot-path response extraction.
- **Dual-Mode Orchestration (`v0.3a` — Race Mode + Orca Coordinator Mode)**:
  - Keep **Race Mode** for adversarial audits and blind comparisons; add **Orca-Style Coordinator Mode** (`plan.json`) where a Coordinator decomposes complex goals into a validated DAG (Kahn cycle check), dispatches specialist workers in parallel, injects budgeted direct-upstream artifacts, and supports per-subtask feedback revisions, firing/reassignment, and downstream `stale` cascade.
  - **Code Isolation (`v0.3b`)**: Per-worker `git worktree` sandboxes for parallel coding agents.

## v0.4.0–v0.4.5 — Portable Agent Bundles, Public Benchmark Arena & Gardener Mode (Shipped)
- **Portable Agent Bundle Spec**: Physically separate an expert's **Master Blueprint** (soul, decision rules, deterministic validation scripts, private knowledge) from each company's local **Resident Memory** (`company_memory/`), enabling clean multi-company cloning with zero cross-company memory leakage.
- **Public Vertical Benchmark Arena**: High-noise, cross-module blind benchmarks (e.g., cloud/AI security review, code review, domain compliance) tracking verifiable net lift over baseline models and false-positive rates.

## v1.0.0–v1.0.3 — Bilingual AI Employee Routing Marketplace (Shipped)
- **Bilingual Talent Hub (`EN / 中文`)**: Zero-dependency i18n dictionary, multi-dimensional screening (industry, profession, `L1–L5`, MBTI, zodiac, blood type, age range, Gold-only), and dynamic persona evolution (`ageStage`, `currentMbti`, `personaEvolutionLog`).
- **Three-Channel Supply Listing**: In-app builder, distilled `Agent Bundle` / `SKILL.md` import, and external upstream agent routing (`openai_compatible` / `webhook`) with strict public/core isolation (`toPublicTwinSummary`).
- **Server-Side Upstream Probe (`POST /api/twins/probe`)**: `Test Connection / 测试连通性` button in `CreateTwinModal` with `GET /models` → `404/405` `POST /chat/completions` fallback, timeout guard, and `[REDACTED]` token masking.
- **Verified Employer Reviews & Gold Promotion**: Strict separation between `creator_self` tests and `employer` reviews (`>= 3` employer reviews & avg `>= 4.5` auto-promotes to Gold Employee).
- **Revocable Lease Gateway & Demand-Side UX**: SHA-256 hashed `fo_lease_xxx` API keys (`roster/twins/.leases.local.json`), OpenAI-compatible proxy (`POST /api/v1/chat/completions`), anti-extraction guard & leak blocking, `usedCalls / maxCalls` quota progress bars, 5-tool one-click integration snippets (`curl`, `Cursor`, `Claude Code`, `Dify`, `n8n`), and lightweight pure-React Markdown deliverable rendering (`SimpleMarkdown`).

## v1.1.0 — Governance, Audit & `.fatepkg` Exchange (Shipped)
- **Time-Bounded Lease Lifecycle Governance**: Mint `fo_lease_xxx` keys with `Never / 24h / 7d / 30d / Custom` expiry presets and unified 4-state lifecycle badges (`active` / `expired` / `exhausted` / `revoked`).
- **Privacy-Safe Gateway Audit Log**: Zero-content, ring-buffered local audit log (`roster/twins/.gateway-audit.local.json`, gitignored & gate-checked) tracking HTTP status, latency, adapter kind, masked key, and `leakBlocked` IP Guard events across `/api/v1/chat/completions` and `/api/twins/[id]/hire`.
- **`.fatepkg` Twin Exchange (`fatepkg-1.1`)**: Export/import sanitized `public_card` templates or `AES-256-GCM` (`scrypt`) passphrase-sealed `sealed_core` packages via `node:crypto` with anti-spoof review resets and default upstream credential exclusion.

## v1.2.0 — Arena Verification Badges & Multi-Twin Team Race (Shipped)
- **Arena-Verified Twin Badges**: Added `arena/cases/mep_tender_boq_01.json`, `POST /api/twins/[id]/arena` (`twin-arena.ts`), `Arena Verified Only` screening, and public verification badges displaying pass rate, net gain vs baseline, false positives, and deterministic `resultHash` (strictly reset on `.fatepkg` import to prevent spoofing).
- **Multi-Twin Lab Team Race**: Select 2–4 twins directly from **Talent Hub** and click **Launch Multi-Twin Lab Race** (`POST /api/twins/team-race`) to dispatch them concurrently into a Lab Race workspace with 4-section deliverables while keeping protected instructions and upstream credentials out of `dispatch/`.

## v1.3.0 — Full-Industry Arena Suite, Leaderboard Links & Twin-Bound DAGs (Shipped)
- **5/5 Industry Arena Benchmarks**: Added `legal_saas_msa_01.json` (Legal MSA/DPA), `global_gtm_plg_01.json` (Global GTM/PLG), and `hardtech_equity_dd_01.json` (Semiconductor/AI Equity DD) alongside Cloud Security and MEP BOQ cases.
- **Arena Leaderboard → Hire Workbench**: Each leaderboard row tied to a twin (`twinId`) now links straight to that twin's hire & lease panel.
- **Orca Coordinator DAG Twin Assignment**: DAG nodes (`SubtaskNode.twinId` / `twinName`) execute directly through `executeTwinViaCoreOrUpstream` (with IP Guard and zero secret leakage in `plan.json`), support per-node dropdown binding and MBTI auto-assignment, and can be launched straight from **Talent Hub** via `TeamRaceModal` (**Orca Coordinator DAG** mode).

## v1.4.0 — OpenAI-Compatible SSE Streaming (Shipped)
- **`stream: true` on `POST /api/v1/chat/completions`**: Standard OpenAI `chat.completion.chunk` SSE framing with Unicode-safe chunking, optional `stream_options.include_usage`, and `data: [DONE]` termination.
- **Pre-Stream Auth & IP Guard**: Validates `fo_lease_xxx` keys (`401`/`403` JSON) and runs `[FATEOPS_IP_GUARD_V1]` leak inspection *before* opening any SSE stream, incrementing `usedCalls` once and writing one zero-content audit log entry.

## v1.5.0 — Honest Templates, Community PRs, SEO & SVG Badges (Shipped)
- **Honest `Sample Template` Labeling**: Transparently marks built-in showcase profiles (`twinOrigin: 'sample_template'`) across cards, chat panels, and public pages.
- **Community PR Registry (`community-twins/`)**: Strict validation rejecting protected fields, secrets, or unmasked birthdays; resets reviews on load (anti-spoofing).
- **Programmatic SEO & Dynamic SVG Badges**: Public `/twins/[id]` cards, `sitemap.xml` / `robots.txt`, and XML-escaped `GET /api/badge/[twinId]` README badges with 1-click copy.

## v1.6.0 — Zero-Dependency MCP Server & Ecosystem Kit (Shipped)
- **Stdio MCP Server (`mcp/fateops-mcp.mjs`)**: Built strictly on Node.js built-ins + global `fetch` (zero new npm dependencies), runnable via `npm run mcp`.
- **Distribution Guide (`docs/mcp-guide.md`)**: Ready-to-paste Cursor, Claude Desktop, and Claude Code configs plus Smithery.ai / Glama.ai / `awesome-mcp-servers` submission templates.

## v2.0.0 — First-Principles Minimalist Reboot (Shipped)
- **Lean Core (net `-14,093` lines)**: Retired the LLM objective referee, gacha/metaphysics draw engine, Arena scoring leaderboards, firing/promotion rituals, Orca DAG, Git Worktree sandboxes, and legacy bundle/roster directories. Home route shrunk from `72.7 kB` → **`39.2 kB`**; API routes streamlined from 32 → **13**.
- **10 Broad Industries & 5 Anonymized Cognitive Archetypes**: Replaced the legacy MEP example with 5 anonymized `Sample Template` archetypes (zero real celebrity names) covering Product Craft, First-Principles Engineering, Inversion Thinking, Leverage Philosophy, and Plain-Language Science.
- **1-on-1 Multi-Turn Chat & Judge-Free Roundtable**: Upgraded 1-on-1 chat to multi-turn history and shipped a judge-free **Roundtable** (`GET /api/topics` with 5 starter topics + `POST /api/roundtable` for 2–4 guests with Round 2+ peer challenge).
- **MCP Server `v2.0.0`**: Aligned tools to `list_twins`, `hire_twin`, and `list_topics` with full `redactSecret()` protection.

## Next (v2.1+ — Real Usage & Community Growth)
- **Zero-Social Ecosystem Listings**: Submit FateOps to Smithery.ai, Glama.ai, `punkpeye/awesome-mcp-servers`, and `awesome-ai-agents`.
- **First Wave of Community PR Twins**: Onboard real creator-contributed public cards under `community-twins/`.
- **Shareable Roundtable Cards**: Export multi-round Roundtable threads into clean Markdown/card snapshots based on real user feedback.

## Phase 3 — AI Talent Exchange & Double-Blind Clean Room (Vision)
- **Double-Blind Confidential Execution**:
  - **L1 Logical Clean Room**: Ephemeral diskless containers + KMS envelope encryption + client-side entity redaction + output prompt-leakage guardrails.
  - **L2 Hardware Confidential Computing (TEE)**: Sealed Agent Bundles running inside TEEs (Nitro Enclaves / Intel TDX / AMD SEV-SNP) with remote attestation and lease tokens — companies cannot extract expert IP or identity, experts never see company data, and terminating a lease stops the instance cleanly.
- **Dual-Track Brokerage (Zero Token Subsidy / BYOM)**:
  - **Per-Task Hiring (C2C / On-Demand)**: Lock binary Pass/Fail rubrics upfront; settle automatically upon passing verification.
  - **Monthly Resident Onboarding (B2B)**: Deploy sealed AI employees directly into a company's VPC/local FateOps office to accumulate company-specific context on a monthly subscription, with FateOps taking a transparent brokerage fee.
