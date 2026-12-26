# FateOps Feature Map (v2.0.0)

Following the first-principles **v2.0.0** reboot, FateOps retired the LLM objective referee, gacha/metaphysics draw engine, Arena scoring leaderboards, firing/promotion rituals, Orca DAG, Git Worktree sandbox, and legacy roster/bundle directories.

---

## Core Architecture (5 Pillars)

### 1. Bilingual Talent Hub (10 Industries · 5 Anonymized Archetypes)
- **UI**: `src/components/TalentDirectory.tsx` + top-bar **中文 / EN** switch (`src/lib/i18n.ts`).
- **Industries (10)**: `product_design`, `ai_engineering`, `investing_mental_models`, `startup_leverage`, `science_education`, `writing_media`, `legal_governance`, `consumer_brand`, `health_psychology`, `arts_philosophy`.
- **Built-In Templates (`src/lib/demo-twins.ts`)**: 5 anonymized cognitive archetypes (no real celebrity names, all transparently tagged `twinOrigin: 'sample_template'`):
  - `sample_craft_product` (`product_design`, L5, ENTJ, age 56, Gold)
  - `sample_first_principles_eng` (`ai_engineering`, L5, INTJ, age 55)
  - `sample_inversion_sage` (`investing_mental_models`, L5, INTJ, age 78)
  - `sample_leverage_thinker` (`startup_leverage`, L5, INTP, age 52)
  - `sample_curious_physicist` (`science_education`, L5, ENTP, age 47)
- **Core API**: `GET / POST /api/twins` (`src/lib/agent-twins.ts`, returning stripped `PublicAgentTwinSummary[]`).

### 2. Three Clean Supply Channels & Optional Lightweight Persona
- **UI**: `src/components/CreateTwinModal.tsx`.
  1. **Create in FateOps (`in_app`)** — Core mental models, industry/role, `L1–L5`, specialties.
  2. **Import `SKILL.md` (`distilled_skill_md`)** — Upload/paste distilled blueprints straight into the protected core.
  3. **Connect External Agent (`external_endpoint`)** — Dify / Coze / n8n / OpenAI-compatible / Webhook with server-side **Test Connection** (`POST /api/twins/probe`, token redacted).
- **Optional Persona Layer**: Age, `ageStage`, mutable `currentMbti`, `personaEvolutionLog`, plus optional `birthday` (masked publicly), `zodiac`, `bloodType`, and `bazi`.

### 3. 1-on-1 Multi-Turn Chat & Judge-Free Roundtable
- **1-on-1 Multi-Turn Chat**: `src/components/TwinHirePanel.tsx` + `src/components/SimpleMarkdown.tsx` → `POST /api/twins/[id]/hire` (accepts `{ prompt, messages, locale }`), plus isolated human reviews (`POST /api/twins/[id]/review`, Gold promotion at `>= 3` user reviews avg `>= 4.5`).
- **Judge-Free Roundtable**: `src/components/RoundtablePanel.tsx` + `src/lib/roundtable.ts` + `src/lib/roundtable-topics.ts`:
  - `GET /api/topics` — 5 curated bilingual starter topics (downgraded from the former industry challenges) with `suggestedTwinIds`.
  - `POST /api/roundtable` — Runs 2–4 twins in parallel with IP Guard and zero-content audit logging; supports Round 2+ follow-ups and 1-click **Challenge Each Other**.

### 4. Protected Core, `.fatepkg` & OpenAI/SSE Lease Gateway
- **Lease Keys & Audit**: `src/lib/lease-keys.ts` (`roster/twins/.leases.local.json`, gitignored), `src/lib/gateway-audit.ts` (`roster/twins/.gateway-audit.local.json`, zero-content ring buffer), `GET / POST / DELETE /api/twins/[id]/leases`, `GET / DELETE /api/twins/[id]/audit`.
- **OpenAI + SSE Proxy**: `POST /api/v1/chat/completions` (`src/lib/marketplace-router.ts`) with pre-stream `401/403` enforcement, `stream: true` SSE framing, `[FATEOPS_IP_GUARD_V1]` anti-extraction guard, and leak blocking.
- **`.fatepkg` Exchange**: `src/lib/fate-package.ts` + `POST /api/twins/package` + `src/components/TwinPackageModal.tsx` (`public_card` and AES-256-GCM `sealed_core`).

### 5. Zero-Dependency MCP Server & Community Distribution
- **MCP Server**: `mcp/fateops-mcp.mjs` (`npm run mcp`, `docs/mcp-guide.md`) exposing `list_twins`, `hire_twin`, and `list_topics` over JSON-RPC 2.0 `stdio`.
- **Community PR Registry & SEO**: `community-twins/` (`src/lib/community-twins.ts`), `/twins/[id]` (`src/app/twins/[id]/page.tsx`), `src/lib/seo-sitemap.ts`, `src/app/sitemap.ts`, `src/app/robots.ts`, and dynamic SVG badges (`src/lib/badge-svg.ts`, `GET /api/badge/[twinId]`).
- **Verification**: Covered by `tests/v200-roundtable-and-archetypes.test.ts`, `tests/v160-mcp-server.test.ts`, `tests/v150-community-seo-badge.test.ts`, `tests/v140-openai-sse-streaming.test.ts`, `tests/v110-governance-audit-fatepkg.test.ts`, `tests/marketplace-routing-gateway.test.ts`, `tests/hire-gateway-and-isolation.test.ts`, `tests/agent-twins.test.ts`, and `tests/agent-adapters.test.ts`.
