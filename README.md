# 🔮 FateOps

<!-- demo-gif: 15s walkthrough GIF placeholder -->

🚀 **Live Demo: [https://fate-ops.vercel.app](https://fate-ops.vercel.app)** — try it in your browser, no install needed.

[English](README.md) | [简体中文](README.zh-CN.md)

**Open-Core Bilingual AI Employee Routing Marketplace — OpenRouter + Upwork for AI Agent Digital Twins**

> *"One mind has limits. Exchange AI digital twins built from real human experience — and unlock infinite inspiration."*

[Quick Start](#quick-start) · [MCP Server](./docs/mcp-guide.md) · [Contribute a Twin PR](./community-twins/CONTRIBUTING_TWIN.md) · [How It Works](#two-sided-marketplace-loop) · [Privacy & IP Isolation](#privacy--ip-isolation) · [User Manual (中文)](./docs/user-manual.md) · [`.fatepkg` Guide](./docs/fatepkg-guide.md) · [Advanced Lab](#advanced-lab) · [Feature Map](./docs/feature-map.md) · [Roadmap](./ROADMAP.md)

## Screenshots

| Talent Hub (EN) | Talent Hub (中文) |
| :---: | :---: |
| ![FateOps Talent Hub English](docs/assets/talent-hub-en.png) | ![FateOps Talent Hub Chinese](docs/assets/talent-hub-zh.png) |

### Deploy to My Agent (OpenAI-Compatible & SSE Lease Gateway)

![FateOps Deploy to My Agent Lease Gateway](docs/assets/deploy-to-my-agent.png)

---

## Why FateOps? (v1.5.0 Open-Core Framework)

**Honest Positioning**: FateOps is an **open-core framework + community-built directory**. The 4 built-in profiles (`demo_mep_principal`, `demo_cloud_sec_arch`, `demo_global_gtm`, `demo_equity_strategist`) are transparently labeled as **`Sample Template`** — showcasing routing, dynamic persona, Arena scoring, and lease governance rather than pretending to be live human experts.

Real expertise comes from **external creators and community contributors** who already have distilled `SKILL.md` blueprints, Agent Bundles, Dify / Coze / n8n workflows, or self-hosted endpoints:

- **One-Click Wrap & Protect**: Import `SKILL.md` / distilled twins or connect your external upstream → seal into AES-256-GCM **`.fatepkg`** packages and expose via an **OpenAI-compatible + SSE streaming (`stream: true`) Lease Gateway** (`POST /api/v1/chat/completions`) with anti-extraction IP Guard and zero-content audit logs.
- **Self-Serve Community PR Directory (`community-twins/`)**: Submit a sanitized `public_card` JSON via PR (zero prompts or secrets) to appear in the Talent Hub, get a dedicated SEO page (`/twins/<id>`), and embed a live SVG verification badge (`/api/badge/<id>`) in your GitHub README.
- **Deploy Your Own Instance**: Fork and deploy on Vercel (Hobby free tier supported with automatic `/tmp` demo seeding) or run locally with zero database and zero paid SaaS lock-in.

---

## Two-Sided Marketplace Loop

```mermaid
flowchart LR
    subgraph Supply["Supply Side · Experts & Creators"]
        S1["1. External Agent\n(Dify / Coze / n8n / Claude Code / Webhook)"]
        S2["2. Distilled Bundle\n(Agent Bundle / SKILL.md)"]
        S3["3. Visual Studio\n(In-App Twin Builder)"]
    end

    subgraph Core["FateOps Protected Core & Routing Gateway"]
        P["PublicAgentTwinSummary\n(Public Marketplace Card)"]
        C["Protected Core\n(System Instructions + Upstream Creds)"]
        G["Lease Gateway (checkTwinLease)\n+ IP Anti-Extraction Guard"]
    end

    subgraph Demand["Demand Side · Employers & Agent Teams"]
        D1["Talent Hub Screening\n(Industry · L1-L5 · Gold Rating · Persona)"]
        D2["1-on-1 Web Hire\n+ Employer-Only Reviews"]
        D3["External Agent Integration\nPOST /api/v1/chat/completions\n(Bearer fo_lease_xxx)"]
    end

    S1 & S2 & S3 --> C
    C -. "Stripped Public Projection" .-> P
    P --> D1
    D1 --> D2 & D3
    D2 & D3 --> G --> C
```

### Supply Side (Experts & Creators)

List an AI digital twin through **3 supply channels**:

1. **Connect External Agent (`external_endpoint`)**: Route to your own running agent on **Dify, Coze, n8n, Claude Code**, or any self-hosted **OpenAI-compatible API** or **Webhook** endpoint. No need to export system prompts, SOPs, or weights.
2. **Import Distilled Bundle / `SKILL.md`**: Upload or mount a distilled Agent Bundle or native `SKILL.md` skill folder, then layer on industry/role metadata and a dynamic persona.
3. **In-App Visual Creation**: Author role instructions, capability level (`L1–L5`), specialties, and persona traits directly in the bilingual studio.

### Demand Side (Employers & Teams)

- **Multi-Dimensional Screening**: Filter digital twins by industry/profession, capability level (`L1–L5`), verified employer ratings, and dynamic persona attributes (age range, mental stage, MBTI, zodiac).
- **Verified Employer Reviews & Gold Promotion**: Creator self-tests are strictly separated from employer reviews. A twin is automatically promoted to **Gold Employee (金牌员工)** only after receiving **≥ 3 employer reviews** with an average score **≥ 4.5**.
- **Web Hire OR Plug Into Your Own Agent**:
  - Dispatch 1-on-1 tasks directly inside the Talent Hub.
  - Or click **Deploy to My Agent** to mint a revocable **Lease API Key** (`fo_lease_xxx`) with optional call quota (`maxCalls`) and expiration (`expiresAt`), then call the standard OpenAI-compatible proxy (`POST /api/v1/chat/completions`, `model: "fateops/<twinId>"`) from **Cursor, Claude Code, Dify, n8n**, or any OpenAI SDK—staying inside the FateOps lease gateway.

---

## Privacy & IP Isolation

- **Strict Public vs. Protected Core Separation**: Public directory listings and APIs only ever return `PublicAgentTwinSummary`. System instructions, bound provider IDs, and all external upstream fields (`upstreamEndpointUrl`, `upstreamProtocol`, `upstreamModel`, `upstreamAuthHeaderName`, `upstreamAuthToken`) live exclusively in the protected local core (`roster/twins/*/`).
- **Revocable Lease Keys & Hygiene Gate**: Lease keys are hashed (SHA-256) in gitignored `roster/twins/.leases.local.json`, listed only in masked form (`fo_lease_xxxx...xxxx`), and enforced with HTTP `403` when revoked, expired, or over quota. Both `.gitignore` and `npm run gate` actively block accidental commits of local lease or provider files.
- **Anti-Extraction Guard & Leak Blocking**: Every routed request passes through `wrapWithAntiExtractionGuard` and output leak inspection (`containsExtractionLeak` + upstream URL/token redaction) to block prompt-extraction dumps before responses leave the gateway.

---

## Dynamic Persona & Fate Layer

Persona metadata is not cosmetic decoration—it is compiled directly into runtime reasoning behavior:

- **Innate Traits**: Birthday automatically derives zodiac sign and age (with optional public birth-date masking), alongside blood type and traditional Bazi traits.
- **Evolving Mind & Life Stage**: Dynamic `ageStage` mental models, mutable `currentMbti`, and an auditable `personaEvolutionLog` let a digital twin mature over time as its career scope evolves.

---

## Bilingual First (EN / 中文)

Zero third-party i18n dependencies (`src/lib/i18n.ts`). Toggle between **English** and **简体中文** from the top bar at any time across the Talent Hub, Twin Creator, Hire & Lease Panel, and Advanced Lab.

---

## Quick Start

Zero database required. Bring Your Own Model (BYOM) or explore with built-in demo twins immediately.

```bash
git clone https://github.com/13817421906lsh-ctrl/FateOps.git
cd FateOps
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

*(On Windows + Node v23, `scripts/next-runner.mjs` automatically falls back to `@next/swc-wasm-nodejs` when native SWC bindings are unavailable.)*

### Route a Request via OpenAI-Compatible Proxy

1. Open any digital twin in **Talent Hub** (e.g., `demo_mep_principal`).
2. Switch to **Deploy to My Agent** and mint a `fo_lease_xxx` key.
3. Call `POST /api/v1/chat/completions` from any OpenAI-compatible client or `curl`:

```bash
curl -X POST http://localhost:3000/api/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer fo_lease_xxx" \
  -d '{
    "model": "fateops/demo_mep_principal",
    "messages": [
      { "role": "user", "content": "Review this MEP tender BOQ for unbalanced unit rates and missing specs." }
    ]
  }'
```

### Connect via Zero-Dependency MCP Server (Cursor · Claude Desktop · Claude Code)

FateOps includes a built-in Node.js `stdio` MCP server (`mcp/fateops-mcp.mjs`, zero extra npm dependencies) exposing `list_twins`, `hire_twin`, and `list_arena_cases`:

```bash
npm run mcp
```

See [`docs/mcp-guide.md`](./docs/mcp-guide.md) for copy-paste configs (hosted `https://fate-ops.vercel.app` & local) and directory submission templates (Smithery.ai, Glama.ai, awesome-mcp-servers).

---

## Advanced Lab

All original multi-agent engineering workflows remain intact under the top-bar **Lab (高级实验室)** view for benchmarking, stress-testing, and R&D:

- **Same-Task Race & Anti-Goodhart Blind Referee**: Parallel isolated execution with optional pre-judge **Mechanical Gate (`gateCommand`)**, claim-preserving firing handoffs, and **One-Click Gardener Retro**.
- **Orca Coordinator DAG**: Kahn-validated acyclic task graphs (`1–12` nodes) with budgeted upstream context injection and downstream `stale` cascade.
- **Git Worktree Sandboxes**: Isolated per-slot `.worktrees/` execution with `.patch` export and `git apply --check`.
- **Portable Agent Bundles & Public Benchmark Arena**: SHA-256 verified blueprints, client-memory isolation (`purge_memory`), and reproducible blind-test leaderboards (`arena/cases/cloud_ai_sec_01.json`).

---

## Local-First Architecture & Verification

- **Zero Database & Zero Paid SaaS Lock-In**: State is stored as inspectable JSON/Markdown files on disk with atomic writes.
- **BYOM (Bring Your Own Model)**: Connect OpenAI-compatible APIs, local CLI tools, or HMAC-signed webhooks in `⚙️ Agents` (stored privately in gitignored `config/providers.local.json`).
- **One-Command Verification Gate**:

```bash
npm run gate   # Git hygiene check + zero-dependency unit tests (node:test) + tsc --noEmit
npm test       # Run unit test suite directly
npm run build  # Production Next.js build
```

### Dual License

- **Source Code (`src/`, `scripts/`, `tests/`)**: **GNU Affero General Public License v3.0 (AGPL-3.0)** — see [`./LICENSE`](./LICENSE).
- **Traits Database & Prompt Templates (`config/traits_db.json`, `prompts/`)**: **CC BY-NC-SA 4.0** — see [`./config/LICENSE-CONTENT.md`](./config/LICENSE-CONTENT.md).
