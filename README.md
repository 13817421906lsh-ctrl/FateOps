# 🔮 FateOps

![FateOps Demo](./docs/demo.gif)

**Personality-Driven Multi-Agent Orchestration**  
*Choose the Skeleton. Roll the Wildcards. Fire on Failure. Promote the Survivors.*  
**先选 MBTI 骨架，再抽玄学命盘，不行就裁，赢家升星——性格驱动的多智能体并发调度台。**

[Quick Start](#quick-start-zero-database--zero-api-required) · [Roadmap 演进路线](./ROADMAP.md) · [Community Roster 开放员工卡](./community-roster/README.md) · [Demo 回放](#15-秒零配置体验-demo-回放)

---

## Why FateOps?

Running the same LLM three times in a group chat only produces three polite, homogenized essays. **FateOps** combines **Orca-style isolated parallel execution** with a **Layered Personality Engine** and **Darwinian HR Mechanics**:

- **🧱 70% User-Selected MBTI + 30% Metaphysics Blind-Box**:
  - **16 MBTI Skeletons** chosen deliberately (or applied via **5 Golden Racing Presets**), with Jungian dominant functions, blind spots, checklists, and strict anti-patterns.
  - **5-Planet Astrology** (Sun / Moon / Rising / Mercury / Mars × 12 signs = 60 distinct behavioral facets).
  - **4-Layer Traditional Bazi** (10 Heavenly Stems + 12 Earthly Branches + 10 Gods + 5 Strength patterns).
  - **3-Mode Blood Type Matrix** (Normal / Stress-Handoff / Debate) + **5 Conflict Arbitration Rules** + **9 Hidden SR/SSR Synergies**.
  - **Single-Slot Reroll (`重掷玄学`)**: Keep your chosen MBTI and re-roll metaphysics until you hit a dream `SR` / `SSR` synergy!
- **🔌 Dual-Mode Zero-Cost Execution**:
  - **App-Bridge Mode (Default · \$0 API Cost)**: Compiles isolated dispatch prompts (`dispatch/`) for **any AI app** (Claude Code / Cursor / Codex / Gemini / ChatGPT / web chat) and auto-watches `agents/` every 3s for real-time updates.
  - **BYOM API Mode (Multi-Provider Mixing)**: Click **`⚙️ Agents`** in the top bar to add multiple OpenAI-compatible providers (OpenAI / DeepSeek / Gemini / local Ollama, stored privately in `config/providers.local.json`) or use `.env.local`. Assign different models to different slots for Orca-style mixed racing via `Promise.allSettled()`.
- **🔒 "Shared Read, Isolated Write" Sandboxes**: Each employee writes strictly to its own file (`workspaces/task_xxx/agents/slot_n_<MBTI>.md`), completely eliminating groupthink.
- **⚖️ Zero-Flattery Objective Referee & Multi-Slot Merge Editor**: Generates a hard Pass/Fail **Rubric** *before* agents run, renders a **Consensus (Green) vs. Divergence (Red) Diff**, and lets you cherry-pick sections across slots inside **Final Merged** before saving and promoting.
- **🔥 Fire & Handoff / ⭐ Promote & Star-Up**: One click on `[FIRE]` wipes polluted context and writes a 3-sentence **Firing Handoff (`handoffs/fired_xx.md`)** (with optional replacement MBTI selection); `[PROMOTE]` levels up winners (`1★ → 5★ SSR`) with distilled Few-Shot memories and exportable `.json` Employee Cards.

---

## Architecture / 架构总览

```mermaid
flowchart LR
    U["User Task + MBTI Selection / Preset"] --> R1["Objective Referee: Rubric"]
    R1 --> B["brief.md (Shared Read)"]
    B --> D["dispatch/ Prompt Compiler (App-Bridge / BYOK)"]
    D --> S1["Slot 1: INTJ + Natal Chart + Bazi + Blood"]
    D --> S2["Slot 2: ISTJ + Natal Chart + Bazi + Blood"]
    D --> S3["Slot 3: ENTP + Natal Chart + Bazi + Blood"]
    S1 --> A1["agents/slot_1_INTJ.md"]
    S2 --> A2["agents/slot_2_ISTJ.md"]
    S3 --> A3["agents/slot_3_ENTP.md"]
    A1 & A2 & A3 --> R2["Objective Referee: Pass/Fail & Diff"]
    R2 --> DG{"Human Decision Gate"}
    DG -->|Promote / Merge| SSR["final_merged.md + Star-Up & Few-Shot Memory"]
    DG -->|Fire| HO["3-Sentence handoffs/fired_xx.md"]
    HO -.->|Replacement Recruit| S2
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

### Optional: BYOM API Mode (Multi-Provider)

Click **`⚙️ Agents`** in the top bar to add/edit OpenAI-compatible providers (saved locally to gitignored `config/providers.local.json`), or copy `.env.example` / `config/env.template.txt` to `.env.local`. You can assign **App-Bridge** or any configured provider **per slot** for mixed-model racing.

### Tests & Build

```bash
npm test       # Zero-dependency unit tests via tsc + Node built-in node:test
npm run build  # Production build (uses scripts/next-runner.mjs)
```

---

## Contributing Traits & SSR Cards / 社区共创

`config/traits_db.json` is 100% decoupled from application code. Open a PR to add new hidden **SR/SSR Synergies**, refine **Task Presets**, or share your battle-tested **5★ SSR Employee Cards** (`.json`).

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
| **Console, Dual-Mode & Merge Editor** | Full Feature Parity | Full Feature Parity + Phase 2/3 Arena & Blind Relay |

## Dual License / 双重授权协议

- **Source Code (`src/`, `scripts/`, `tests/`)**: **GNU Affero General Public License v3.0 (AGPL-3.0)** — see [`./LICENSE`](./LICENSE).
- **Personality Database & Prompt Templates (`config/traits_db.json`, `prompts/`)**: **CC BY-NC-SA 4.0** (NonCommercial ShareAlike) — see [`./config/LICENSE-CONTENT.md`](./config/LICENSE-CONTENT.md).
- For commercial hosting, Pro dataset access, or Blind Relay partnerships, please contact the maintainers for a separate commercial license.
