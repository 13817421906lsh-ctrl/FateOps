# 🔮 FateOps (v2.0.0)

🚀 **Live Demo: [https://fate-ops.vercel.app](https://fate-ops.vercel.app)** — try it in your browser, no install needed.

[English](README.md) | [简体中文](README.zh-CN.md)

**Minimalist Open-Core AI Digital Twin Marketplace & Judge-Free Roundtable**

> *"One mind has limits. Exchange AI digital twins built from real human experience — and unlock infinite inspiration."*

[Quick Start](#quick-start) · [MCP Server](./docs/mcp-guide.md) · [Contribute a Twin PR](./community-twins/CONTRIBUTING_TWIN.md) · [User Manual (中文)](./docs/user-manual.md) · [`.fatepkg` Guide](./docs/fatepkg-guide.md) · [Feature Map](./docs/feature-map.md) · [Roadmap](./ROADMAP.md)

## Screenshots

| Talent Hub (EN) | Talent Hub (中文) |
| :---: | :---: |
| ![FateOps Talent Hub English](docs/assets/talent-hub-en.png) | ![FateOps Talent Hub Chinese](docs/assets/talent-hub-zh.png) |

### Deploy to My Agent (OpenAI-Compatible & SSE Lease Gateway)

![FateOps Deploy to My Agent Lease Gateway](docs/assets/deploy-to-my-agent.png)

---

## Why v2.0.0? (First-Principles Reboot)

We stripped away the AI referee, gacha/metaphysics draw engine, Arena scoring leaderboards, and heavy DAG/worktree engineering bloat. What remains is sharp, focused, and honest:

1. **10 Broad Industries & 5 Anonymized Cognitive Archetypes (`Sample Template`)**: Built-in showcase profiles inspired by public mental models (no real celebrity names, transparently marked `Sample Template`) covering Product Craft, First-Principles Engineering, Inversion Thinking, Leverage Philosophy, and Plain-Language Science.
2. **1-on-1 Multi-Turn Chat & Judge-Free Roundtable**: Talk directly with any twin across multiple turns, or pull 2–4 distinct minds into a **Roundtable** — pick one of 5 starter topics, read contrasting views side-by-side, and click **Challenge Each Other** for Round 2+ cross-pollination. **No AI referee; you decide what clicks.**
3. **3 Clean Supply Channels**: Connect an external Agent (Dify / Coze / n8n / OpenAI-compatible / Webhook), import a distilled **`SKILL.md`**, or create in-app with optional lightweight persona fields (age stage, MBTI, optional zodiac / blood type / BaZi).
4. **Protected Core, `.fatepkg` & Lease Gateway**: AES-256-GCM `.fatepkg` exchange, revocable `fo_lease_xxx` API keys (expiry + quota), `POST /api/v1/chat/completions` with **`stream: true` SSE**, `[FATEOPS_IP_GUARD_V1]` anti-extraction guard, and zero-content audit logs.
5. **Zero-Resistance Ecosystem Distribution**: Built-in zero-dependency **MCP Server** (`mcp/fateops-mcp.mjs`), `community-twins/` PR registry, public SEO card pages (`/twins/[id]`), and dynamic SVG README badges (`/api/badge/[twinId]`).

---

## Quick Start

Zero database required. Bring Your Own Model (BYOM) in `⚙️ Agents` or explore immediately with local previews.

```bash
git clone https://github.com/13817421906lsh-ctrl/FateOps.git
cd FateOps
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

*(On Windows + Node v23, `scripts/next-runner.mjs` automatically falls back to `@next/swc-wasm-nodejs` when native SWC bindings are unavailable.)*

### Route a Request via OpenAI-Compatible Proxy (with SSE `stream: true`)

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

### Connect via Zero-Dependency MCP Server (Cursor · Claude Desktop · Claude Code)

FateOps includes a built-in Node.js `stdio` MCP server (`mcp/fateops-mcp.mjs`, zero extra npm dependencies) exposing `list_twins`, `hire_twin`, and `list_topics`:

```bash
npm run mcp
```

See [`docs/mcp-guide.md`](./docs/mcp-guide.md) for copy-paste configs (hosted `https://fate-ops.vercel.app` & local) and directory submission templates.

---

## Verification Gate & License

```bash
npm run gate   # Git hygiene check + zero-dependency unit tests (node:test) + tsc --noEmit
npm test       # Run unit test suite directly
npm run build  # Production Next.js build
```

- **Source Code (`src/`, `scripts/`, `mcp/`, `tests/`)**: **GNU Affero General Public License v3.0 (AGPL-3.0)** — see [`./LICENSE`](./LICENSE).
- **Content Assets**: **CC BY-NC-SA 4.0** — see [`./config/LICENSE-CONTENT.md`](./config/LICENSE-CONTENT.md).
