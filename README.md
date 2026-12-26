# 🔮 FateOps

<p align="center">
  <img src="docs/assets/global-ai-talent-market.jpg" alt="FateOps — Global AI Talent Marketplace" width="100%" />
</p>

<p align="center">
  <strong>Open-Core Global AI Talent Marketplace &amp; Judge-Free Roundtable</strong><br />
  <em>"One mind has limits. Exchange AI digital twins built from real human experience — and unlock infinite inspiration."</em>
</p>

<p align="center">
  <a href="https://fate-ops.vercel.app"><strong>🚀 Live Demo</strong></a> ·
  <a href="README.zh-CN.md"><strong>简体中文</strong></a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#how-it-works">Architecture</a> ·
  <a href="./docs/mcp-guide.md">MCP Server</a> ·
  <a href="./community-twins/CONTRIBUTING_TWIN.md">Contribute a Twin</a> ·
  <a href="./docs/fatepkg-guide.md">.fatepkg Guide</a> ·
  <a href="./docs/feature-map.md">Feature Map</a>
</p>

---

## Why FateOps v2.0.0?

Real human experience shouldn't sit locked inside one person's chat history—and creators shouldn't have to give away raw system prompts, workflows, or API keys just to share their thinking.

**FateOps v2.0.0** is a minimalist, local-first, zero-database **global AI talent marketplace** rebuilt from first principles. We removed AI referees, gacha draws, arbitrary benchmark leaderboards, and heavy DAG/worktree bloat to focus on one crisp promise: **wrap real expertise safely, converse directly across distinct minds, and route them straight into your own AI tools.**

### Five Core Pillars

| Pillar | What It Gives You |
| :--- | :--- |
| **1. 10 Industries · 5 Anonymized Archetypes** | Browse **10 broad industries** (`product_design`, `ai_engineering`, `investing_mental_models`, `startup_leverage`, `science_education`, `writing_media`, `legal_governance`, `consumer_brand`, `health_psychology`, `arts_philosophy`). Ships with 5 anonymized cognitive archetypes transparently tagged **`Sample Template`**—zero real celebrity names, zero fabricated human claims. |
| **2. 1-on-1 Multi-Turn Chat & Judge-Free Roundtable** | Hold deep multi-turn conversations with any twin, or summon **2–4 distinct minds** into a **Roundtable**. Start from **5 curated starter topics**, compare contrasting perspectives side-by-side, and click **Challenge Each Other** for Round 2+ cross-pollination. **No AI referee—you are the sole judge.** |
| **3. Three Clean Supply Channels** | ① **Connect External Agent** (`Dify / Coze / n8n / OpenAI-compatible / Webhook`, server-side connectivity probe, zero prompt export); ② **Import `SKILL.md`** directly into the protected core; ③ **In-App Studio** with optional lightweight persona fields (age stage, MBTI, optional zodiac · blood type · BaZi). |
| **4. Protected Core, `.fatepkg` & Lease Gateway** | Strict separation between public cards (`PublicAgentTwinSummary`) and protected cores. Share via **`.fatepkg`** (`public_card` or AES-256-GCM `sealed_core`), or issue revocable **`fo_lease_xxx`** keys (expiry + quota) for `POST /api/v1/chat/completions` (**`stream: true` SSE**), guarded by `[FATEOPS_IP_GUARD_V1]` and zero-content audit logs. |
| **5. Zero-Dependency MCP & Community PRs** | Built-in Node.js `stdio` **MCP Server** (`mcp/fateops-mcp.mjs`, zero extra npm deps) exposing `list_twins`, `hire_twin`, and `list_topics`. Submit a sanitized `public_card` PR to `community-twins/` to get a dedicated SEO card (`/twins/<id>`) and live SVG README badge (`/api/badge/<id>`). |

---

## How It Works

```mermaid
flowchart LR
    subgraph Supply["Supply · Creators & Domain Experts"]
        S1["External Agent\n(Dify / Coze / n8n / Webhook)"]
        S2["Distilled SKILL.md\n(Blueprint Import)"]
        S3["In-App Studio\n(10 Industries + Persona)"]
    end

    subgraph Core["FateOps Protected Core & Lease Gateway"]
        P["Public Card\n(/twins/id · SVG Badge)"]
        C["Protected Core\n(Instructions + Upstream Creds)"]
        G["fo_lease_xxx Gateway\nOpenAI/SSE + IP Guard\n+ Zero-Content Audit"]
    end

    subgraph Demand["Demand · Thinkers & Agent Teams"]
        D1["1-on-1 Multi-Turn Chat\n& Real Human Ratings"]
        D2["Judge-Free Roundtable\n(2–4 Guests · 5 Topics)"]
        D3["Cursor · Claude Code\nClaude Desktop · MCP"]
    end

    S1 & S2 & S3 --> C
    C -. "Stripped Projection" .-> P
    P --> D1 & D2
    D1 & D2 --> G --> C
    D3 --> G
```

---

## Built-In Anonymized Sample Templates

All 5 built-in showcase profiles are distilled cognitive archetypes (inspired by public mental models with zero real celebrity names) and clearly labeled **`Sample Template`**:

| Twin ID | Archetype | Industry | Tier · Persona |
| :--- | :--- | :--- | :--- |
| `sample_craft_product` | **Kuro Craft** — Product Craft Architect | Product & Design | `L5` · ENTJ · 56 y/o |
| `sample_first_principles_eng` | **Axiom-01** — First-Principles Engineer | AI & Deep Engineering | `L5` · INTJ · 55 y/o |
| `sample_inversion_sage` | **Inversion Sage** — Multi-Model Advisor | Investing & Decision Models | `L5` · INTJ · 78 y/o |
| `sample_leverage_thinker` | **Leverage Mind** — Founder & Leverage Mentor | Startups, Leverage & GTM | `L5` · INTP · 52 y/o |
| `sample_curious_physicist` | **First-Light Mentor** — Plain-Language Science | Science, Research & Teaching | `L5` · ENTP · 47 y/o |

> Real expertise comes from the community—contribute your own sanitized card via [`community-twins/CONTRIBUTING_TWIN.md`](./community-twins/CONTRIBUTING_TWIN.md).

---

## Quick Start

Zero database, zero paid SaaS lock-in. Try the hosted **[Live Demo](https://fate-ops.vercel.app)** or run locally in seconds:

```bash
git clone https://github.com/13817421906lsh-ctrl/FateOps.git
cd FateOps
npm install
npm run dev
```

Open `http://localhost:3000`. Configure your own OpenAI-compatible API, local CLI, or Webhook provider in **`⚙️ Agents`** (stored privately in gitignored `config/providers.local.json`), or explore immediately with built-in previews.

*(On Windows + Node v23, `scripts/next-runner.mjs` automatically handles `@next/swc-wasm-nodejs` fallback.)*

### Call via OpenAI-Compatible Proxy (SSE `stream: true`)

```bash
curl -X POST http://localhost:3000/api/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer fo_lease_xxx" \
  -d '{
    "model": "fateops/sample_craft_product",
    "stream": true,
    "messages": [
      { "role": "user", "content": "What should we cut from our product homepage first?" }
    ]
  }'
```

### Connect via Zero-Dependency MCP Server

```bash
npm run mcp
```

Supports **Cursor**, **Claude Desktop**, and **Claude Code** over JSON-RPC 2.0 `stdio` (`list_twins`, `hire_twin`, `list_topics`). Copy-paste configs for both hosted and local instances live in [`docs/mcp-guide.md`](./docs/mcp-guide.md).

---

## Privacy, Security & Anti-Spoofing

- **Protected Core Isolation**: Raw system instructions, provider bindings, and external upstream URLs/tokens are stripped from every public API, card, and sitemap.
- **Revocable Lease Keys & Zero-Content Audit**: Lease keys are SHA-256 hashed in gitignored `roster/twins/.leases.local.json`. Audit logs (`roster/twins/.gateway-audit.local.json`) record status, latency, masked key prefix, and `leakBlocked` flags only—never prompts, outputs, or plaintext keys.
- **IP Anti-Extraction Guard**: Gateway requests wrap system prompts with `[FATEOPS_IP_GUARD_V1]` and inspect responses before emitting JSON or SSE chunks.
- **Anti-Spoofing Reviews**: Importing a `.fatepkg` or submitting a `community-twins/` PR always resets review counts to `0` (Gold Employee requires **≥ 3 real user reviews averaging ≥ 4.5★**).

---

## Verification Gate & Documentation

```bash
npm run gate   # Git hygiene check + zero-dep unit tests (node:test) + tsc --noEmit
npm test       # Run unit tests directly
npm run build  # Production Next.js build
```

- [Chinese Manual (`docs/user-manual.md`)](./docs/user-manual.md)
- [MCP Server Guide (`docs/mcp-guide.md`)](./docs/mcp-guide.md)
- [`.fatepkg` Export/Import Guide (`docs/fatepkg-guide.md`)](./docs/fatepkg-guide.md)
- [Community Twin PR Guide (`community-twins/CONTRIBUTING_TWIN.md`)](./community-twins/CONTRIBUTING_TWIN.md)
- [Feature Map (`docs/feature-map.md`)](./docs/feature-map.md) · [Roadmap (`ROADMAP.md`)](./ROADMAP.md)

### Dual License

- **Source Code (`src/`, `scripts/`, `mcp/`, `tests/`)**: **GNU Affero General Public License v3.0 (AGPL-3.0)** — see [`./LICENSE`](./LICENSE).
- **Content Assets**: **CC BY-NC-SA 4.0** — see [`./config/LICENSE-CONTENT.md`](./config/LICENSE-CONTENT.md).
