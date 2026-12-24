# 🔮 FateOps

![FateOps Demo](./docs/demo.gif)

**Personality-Driven Multi-Agent Orchestration & Verifiable AI Talent Exchange Foundation**  
*Choose the Skeleton. Roll the Wildcards. Gate with Tests. Fire on Failure. Promote the Survivors.*  
**先选 MBTI 骨架，再抽玄学命盘，门禁前置验证，不行就裁，赢家升星——性格驱动的多智能体并发调度台。**

[Quick Start](#quick-start-zero-database--zero-api-required) · [Feature Map 功能地图](./docs/feature-map.md) · [Roadmap 演进路线](./ROADMAP.md) · [Community Roster 开放员工卡](./community-roster/README.md) · [Demo 回放](#15-秒零配置体验-demo-回放)

---

## Why FateOps? (v0.4.x Highlights)

Running the same LLM three times in a group chat only produces three polite, homogenized essays. **FateOps** combines **isolated parallel execution**, a **Layered Personality Engine**, **Harness-First Verification Gates**, and **Darwinian HR Mechanics**:

- **🧱 70% User-Selected MBTI + 30% Metaphysics Blind-Box**:
  - **16 MBTI Skeletons** (6 in Community Lite, full 16 in Pro) with Jungian dominant functions, blind spots, checklists, and anti-patterns.
  - **5-Planet Astrology** + **4-Layer Traditional Bazi** + **3-Mode Blood Type Matrix** + **Hidden SR/SSR Synergies** + single-slot `重掷玄学`.
- **🔌 Universal Executors (App-Bridge · BYOM API · Local CLI · Webhook)**:
  - **App-Bridge Mode (Default · \$0 API Cost)**: Compiles isolated dispatch prompts (`dispatch/`) for any AI app (Claude Code / Cursor / Codex / Gemini / ChatGPT) and auto-watches `agents/` every 3s.
  - **BYOM API + Local CLI + Webhook (`⚙️ Agents`)**: Mix OpenAI-compatible APIs, local CLI tools (`stdin` or `{{prompt_file}}`, `shell: false`), and HMAC-signed webhooks (`X-FateOps-Signature`) per slot, with built-in **Probe** connectivity checks.
- **🧩 Native `SKILL.md` Mounting & Blind Mode (v0.2.5)**:
  - Mount full local skill directories (`roster/skills/<folder>`) with intact `SKILL.md` and budgeted `references/`.
  - **Blind Mode** masks real skill/author names to neutral aliases (`Skill-A`, `Skill-B`) before reaching the referee.
- **🕸️ Orca Coordinator DAG + `git worktree` Sandboxes (v0.3.0)**:
  - Switch between **Same-Task Race** and **Coordinator DAG (`orchestrate`)** in `NewTaskModal`: Kahn acyclic validation (`1..12` nodes), direct-upstream `12,000`-char injection with `summary.md` fallback, downstream `stale` cascade, and serialized `plan.json` locking.
  - Isolate per-slot code edits in `.worktrees/<taskId>/<slotId>` with scoped `-c safe.directory=<path>`, `.patch` export, `git apply --check`, and clean teardown.
- **📦 Portable Agent Bundles & Public Benchmark Arena (v0.4.0)**:
  - **Portable Agent Bundle Spec (`roster/bundles/`)**: Strictly separates read-only expert `blueprint/` (verified by deterministic SHA-256 fingerprint) from client-scoped `workspaces/<clientScopeId>/company_memory.md`, supporting instant offboarding amnesia (`purge_memory`).
  - **Public Benchmark Arena (`ArenaModal`)**: Reproducible blind-test benchmarks (`arena/cases/cloud_ai_sec_01.json`) with binary Rubric checks, red-herring false-positive traps, baseline net-gain calculation, and verifiable local leaderboards.
- **⚖️ Harness-First Mechanical Gate, Anti-Goodhart Referee & Gardener Retro (v0.4.5)**:
  - Optional pre-judge **Mechanical Gate (`gateCommand`)** runs deterministic checks before LLM judging, short-circuiting on failure to save tokens.
  - **Anti-Goodhart Referee** (`recommendedAction`: `synthesize_directly` vs. `fire_and_retry`) preserves verified `preservedClaims` in firing handoffs; **One-Click Gardener Retro** distills recurring pitfalls across handoffs & revision feedback.

---

## Architecture / 架构总览

```mermaid
flowchart LR
    U["Task Brief (3-Field Harness / Arena Case)"] --> M{"Mode: Race or Orca DAG"}
    M -->|Race| D["dispatch/ Prompt Compiler + Skill / Bundle Mount"]
    M -->|Orchestrate| DAG["Kahn DAG Scheduler + Worktree Sandbox"]
    D --> E["Universal Executors (Bridge / API / Local CLI / Webhook)"]
    DAG --> E
    E --> G["Mechanical Gate (gateCommand)"]
    G -->|Fail| HO["Fast Self-Fix / 3-Sentence Handoff"]
    G -->|Pass| R2["Blind Anti-Goodhart Referee: Pass/Fail & Diff"]
    R2 --> DG{"Human Decision Gate"}
    DG -->|Promote / Merge| SSR["final_merged.md + Star-Up & Few-Shot Memory"]
    DG -->|Fire| HO
    HO -.->|Gardener Retro| U
```

---

## Quick Start (Zero Database · Zero API Required)

```bash
npm install
npm run dev
```

*(On Windows + Node v23, `scripts/next-runner.mjs` automatically detects native SWC DLL issues and falls back to `@next/swc-wasm-nodejs`—no manual environment variables required.)*

### 15 秒零配置体验 Demo 回放

1. Open `http://localhost:3000` (or `http://localhost:3001` if port `3000` is occupied).
2. On the default `task_000_demo` workspace, click **「载入演练回放」** (top bar or center card).
3. FateOps instantly loads 3 stylized isolated agent outputs (`INTJ` `4/4` / `ISTJ` `3/4` / `ENFP` `2/4`) plus a real `referee_report.json` with green **Consensus** and red **Divergence Matrix**—try rerolling metaphysics, cherry-picking sections in **最终采纳**, promoting an employee to the **SSR 金牌员工库**, or firing `slot_3`!
4. Click **「重置 Demo」** anytime to restore `task_000_demo` to its clean starting state.

### Optional: BYOM API, Local CLI & Webhook Executors

Click **`⚙️ Agents`** in the top bar to configure OpenAI-compatible APIs, Local CLI executors, or HMAC-signed Webhooks (saved locally to gitignored `config/providers.local.json`), or copy `.env.example` / `config/env.template.txt` to `.env.local`.

### Verification Gate, Tests & Build

```bash
npm run gate   # One-command repo hygiene + npm test + npx tsc --noEmit
npm test       # Zero-dependency unit tests via tsc + Node built-in node:test
npm run build  # Production build (uses scripts/next-runner.mjs)
```

---

## Contributing Traits & SSR Cards / 社区共创

`config/traits_db.json` is 100% decoupled from application code. Open a PR to add new hidden **SR/SSR Synergies**, refine **Task Presets**, contribute public **Arena** cases under `arena/cases/`, or share battle-tested **5★ SSR Employee Cards** (`.json`). See [`./docs/feature-map.md`](./docs/feature-map.md) for all 5 user workflows and verification criteria.

## Community Lite vs. Pro Edition

The public open-core repository ships with the **Community Lite** personality database (`config/traits_db.json`) so anyone can run FateOps, experience the full dual-mode workflow, and contribute PRs at zero cost. The full **Pro** dataset stays private.

| Dimension | Community Lite (Public Open-Core) | Pro Edition (Private / Commercial) |
| :--- | :---: | :---: |
| **MBTI Cognitive Skeletons** | 6 (`INTJ`, `ENTJ`, `ENTP`, `ISTJ`, `ENFJ`, `ISFJ`) | Full 16 Jungian Types |
| **5-Planet Astrology Signs** | 4 (`virgo`, `scorpio`, `aquarius`, `gemini` × 5 planets) | Full 12 Signs × 5 Planets (60 facets) |
| **4-Layer Bazi** | 4 Stems · 4 Branches · 4 Ten Gods · 2 Strengths | 10 Stems · 12 Branches · 10 Ten Gods · 5 Strengths |
| **Blood Type Matrix** | All 4 (`A`, `B`, `O`, `AB`) | All 4 (`A`, `B`, `O`, `AB`) |
| **Conflict Rules** | Core 2 rules | Full 5 arbitration rules |
| **Hidden SR/SSR Synergies** | 2 (`syn_01` 铁血手术刀, `syn_02` 量子杠精) | Full 9 Synergies |
| **Golden Racing Presets** | 2 (`preset_risk_audit`, `preset_invest_decision`) | Full 5 Golden Presets |
| **Console, DAG, Worktree, Bundles & Arena** | Full Feature Parity | Full Feature Parity + Phase 3 Commercial Relay |

## Dual License / 双重授权协议

- **Source Code (`src/`, `scripts/`, `tests/`)**: **GNU Affero General Public License v3.0 (AGPL-3.0)** — see [`./LICENSE`](./LICENSE).
- **Personality Database & Prompt Templates (`config/traits_db.json`, `prompts/`)**: **CC BY-NC-SA 4.0** (NonCommercial ShareAlike) — see [`./config/LICENSE-CONTENT.md`](./config/LICENSE-CONTENT.md).
- For commercial hosting, Pro dataset access, or Blind Relay partnerships, please contact the maintainers for a separate commercial license.
