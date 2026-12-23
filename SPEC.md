# FateOps — V0.2 Product & Engineering Specification

> **Personality-Driven Multi-Agent Orchestration**  
> *盲盒招人，不行就裁，赢家升星。*  
> *Recruit by Gacha. Fire on Failure. Promote the Survivors.*

---

## 1. Project Vision & Core Philosophy

**FateOps** is an open-source, local-first, Orca-inspired multi-agent orchestration workbench. Instead of a linear chatbox where multiple agents suffer from groupthink, FateOps treats LLM execution like a **Cyber HR Operations Console**:

1. **Isolated Sandboxes ("Shared Read, Isolated Write")**: Every recruited AI employee works in an isolated output file under `workspaces/<task_id>/agents/`, eliminating context pollution and groupthink.
2. **V0.2 Layered Personality Gacha (70% User-Selected MBTI + 30% Metaphysics Blind-Box)**:
   - **70% Core Skeleton (`mbti`)**: 16 Jungian MBTI types with `dominantFunctions`, `cognitiveWorkflow`, `informationFocus`, `blindSpot`, `checklist`, and `antiPatterns`. **By default**, users deliberately choose each slot's MBTI (with `bestFor` hints) or apply one of the **5 Golden Task Presets (`taskPresets`)** that assign 3 complementary MBTIs; random MBTI remains available as an optional toggle.
   - **30% Deep Blind-Box Perks**:
     - **5-Planet Astrology (`astrology`)**: Independently blind-box rolled for Sun (core drive), Moon (stress defense), Rising (document presentation), Mercury (reasoning & writing), and Mars (execution & debate) across 12 signs.
     - **4-Layer Bazi (`bazi`)**: Blind-box rolled from Ten Heavenly Stems (`stems`), Twelve Earthly Branches (`branches`), Ten Gods (`tenGods`), and Strength (`strength`).
     - **3-Mode Blood Type (`bloodType`)**: Blind-box rolled from A / B / O / AB with `normalMode`, `stressMode`, and `debateMode`.
   - **Conflict Arbitration & SR/SSR Synergies**: Embeds 5 `conflictRules` to prevent persona schizophrenia, and evaluates 9 hidden `synergies` (SR / SSR badges + `bonusPrompt`) when chosen MBTI and blind-box traits align.
3. **Dual-Mode Execution Engine (Zero-Cost First)**:
   - **Default Mode — App-Bridge (File-Drop Mode, 0 API Cost)**: Built for **any AI app** (Claude Code, Cursor, Codex, Gemini, ChatGPT, or web chat UIs). FateOps compiles self-contained dispatch prompts into `workspaces/<task_id>/dispatch/`, provides 1-click **"Copy Universal Agent Dispatch Command"** buttons, and live-watches `agents/` and `referee_report.json` so the UI lights up automatically as files land on disk.
   - **Optional Mode — BYOM API Mode**: Click `⚙️ Agents` (stored in gitignored `config/providers.local.json`) or configure `.env.local` (`LLM_BASE_URL` + `LLM_API_KEY`) to mix OpenAI-compatible providers (OpenAI, DeepSeek, Gemini, local Ollama) per slot with 1-click `Promise.allSettled()` parallel execution. Unconfigured environments run App-Bridge seamlessly with zero errors.
4. **Objective Referee & Structured Diff**: An un-personalized Referee generates a hard Pass/Fail **Rubric** *before* agents run, evaluates submissions blindly, and outputs a **Consensus (Green) vs. Divergence (Red) Diff**.
5. **Fire & Handoff / Promote & Star-Up**:
   - `[🔥 裁员并重抽]`: Distills failure into a 3-sentence **Firing Handoff (`handoffs/fired_xx.md`)**, wipes polluted context, and recruits a fresh blind-box replacement.
   - `[⭐ 采纳并升星]`: Writes `final_merged.md`, distills a Few-Shot muscle memory, levels up (`1★ → 5★ SSR`, unlocking `LLM_STRONG_MODEL` at `3★+` in BYOK mode), and persists to `roster/employees.json` with `.json` Employee Card export/import.

---

## 2. Tech Stack & Zero-Database Storage

- **Framework**: Next.js 15+ (App Router) + TypeScript + Tailwind CSS + `lucide-react` + `openai` SDK (optional BYOK mode)
- **Storage**: Pure local filesystem (`config/`, `prompts/`, `roster/`, `workspaces/`). Zero database setup.

---

## 3. Directory & File Contract ("Shared Read, Isolated Write")

```text
FateOps/
├── SPEC.md                          # This specification (V0.2)
├── README.md                        # Bilingual open-source README
├── ANTIGRAVITY_PROMPT.md            # Kickoff prompts for Antigravity coding agents
├── config/
│   ├── traits_db.json               # V0.2 complete decoupled personality database
│   └── env.template.txt             # Optional BYOK OpenAI-compatible env template
├── prompts/
│   ├── agent_system_template.md     # V0.2 70/30 personality + conflict rules + output protocol
│   └── referee_prompt.md            # 3-phase Objective Referee prompt (Rubric / Judge / Handoff)
├── roster/
│   └── employees.json               # Persistent SSR employee roster & star-up memories
├── workspaces/                      # Non-code "Git Worktree" per task
│   └── task_000_demo/
│       ├── meta.json                # Task metadata, rolled slot profiles, status, firedHistory
│       ├── brief.md                 # [Shared Read] Original user brief + Referee Rubric
│       ├── dispatch/                # [App-Bridge] Compiled self-contained prompts for any AI app
│       │   ├── slot_1_INTJ_prompt.md
│       │   ├── slot_2_ISTJ_prompt.md
│       │   ├── slot_3_ENTP_prompt.md
│       │   ├── referee_prompt.md
│       │   └── master_dispatch_command.md
│       ├── handoffs/                # [Shared Read] 3-sentence failure handoffs from fired agents
│       │   └── fired_01_ENFP.md
│       ├── agents/                  # [Isolated Write] Strictly 1 file per slot
│       │   ├── slot_1_INTJ.md
│       │   ├── slot_2_ISTJ.md
│       │   └── slot_3_ENTP.md
│       ├── referee_report.json      # [Referee Write] Rubric Pass/Fail + Consensus/Divergence Diff
│       └── final_merged.md          # [Final Output] Adopted & merged winning solution
└── src/
    ├── app/
    │   ├── layout.tsx               # Dark geek IDE shell
    │   ├── page.tsx                 # 3-Pane Cyber HR Operations Console
    │   └── api/
    │       ├── status/route.ts      # GET execution mode ("app-bridge" | "byok-api")
    │       ├── traits/route.ts      # GET config/traits_db.json
    │       ├── roster/route.ts      # GET/POST/DELETE roster/employees.json (incl. JSON export/import)
    │       └── tasks/
    │           ├── route.ts         # GET list tasks / POST create task (with optional preset + Rubric)
    │           └── [id]/
    │               ├── route.ts     # GET full task state (auto-scans agents/ & referee_report.json)
    │               ├── recruit/route.ts  # POST gacha roll 3 slots + compile dispatch/ prompt files
    │               ├── run/route.ts      # POST BYOK parallel run OR regenerate App-Bridge dispatch files
    │               ├── judge/route.ts    # POST BYOK judge OR compile dispatch/referee_prompt.md
    │               ├── fire/route.ts     # POST fire slot -> distill/compile handoff -> roll replacement
    │               └── promote/route.ts  # POST adopt output -> star-up -> distill/save memory -> final_merged.md
    ├── lib/
    │   ├── fs-store.ts              # Safe local filesystem read/write & directory scanner
    │   ├── llm-client.ts            # Optional OpenAI-compatible client (returns null if unconfigured)
    │   ├── gacha-engine.ts          # V0.2 roll (MBTI + 5-Planet + 4-Layer Bazi + Blood + Synergy matcher)
    │   └── referee-engine.ts        # Rubric, judge, handoff, memory prompt compiler & optional API runner
    └── components/
        ├── LeftSidebar.tsx          # Task tree, execution mode badge, active slots, SSR Roster
        ├── CenterWorkbench.tsx      # Single Slot | Racing Diff | Dispatch Bridge | Brief & Handoffs | Final
        ├── RightRefereePanel.tsx    # Rubric checklist, Pass/Fail badges, [⭐ Promote] & [🔥 Fire] buttons
        ├── GachaCardModal.tsx       # Full natal-chart employee card reveal (MBTI + 5 Planets + Bazi + Synergy badge)
        └── NewTaskModal.tsx         # Task creation + 5 Golden Task Presets selector or custom MBTI
```

---

## 4. V0.2 Gacha Roll & Synergy Rules

When recruiting or replacing a slot in `src/lib/gacha-engine.ts`:
1. **MBTI (70% User-Controlled by Default)**: Selected directly by the user (default mode in UI) or locked from `taskPreset.recommendedMbti`, with optional random sampling (distinct across active slots). Fire-replacement also accepts an optional `replacementMbti`.
2. **5-Planet Astrology**: Independently sample 5 signs from `astrology.signs` for `sun`, `moon`, `rising`, `mercury`, `mars` (or allow a "Single-Sign Sun" toggle for simpler cards).
3. **4-Layer Bazi**: Sample 1 key each from `bazi.stems`, `bazi.branches`, `bazi.tenGods`, and `bazi.strength`.
4. **Blood Type**: Sample 1 key from `bloodType` (`A`, `B`, `O`, `AB`).
5. **Synergy Matching (`synergies`)**: Check all entries in `traits_db.synergies`. A synergy triggers if:
   - `mbti` is in `matchCondition.mbti`, AND
   - `bazi.tenGod` is in `matchCondition.baziTenGods`, AND
   - At least one of `{sun, mercury, mars}` is in `matchCondition.zodiac`.
   - Highest triggered rarity (`SSR` > `SR`, default `R`) becomes the card's `rarity` badge, and its `bonusPrompt` is injected into the compiled System Prompt.
6. **Effective Temperature**: `clamp(mbti.baseTemperature + avg(sun.tempOffset, mercury.tempOffset) * 0.5 + baziStem.tempOffset + baziTenGod.tempOffset + bloodType.tempOffset, 0.1, 1.0)`.

---

## 5. App-Bridge (Universal Agent) Dispatch Contract

When running in **App-Bridge Mode** (default when no API provider is configured):
- Recruiting slots writes `dispatch/slot_1_<MBTI>_prompt.md`, `dispatch/slot_2_<MBTI>_prompt.md`, `dispatch/slot_3_<MBTI>_prompt.md`, plus `dispatch/master_dispatch_command.md` containing a 1-click copyable instruction for **any AI app** (Claude Code / Cursor / Codex / Gemini / ChatGPT / etc.):
  > *"请读取 `D:\FateOps\workspaces\<task_id>\dispatch\` 下的 3 个独立工位指令文件（`slot_1..._prompt.md` 等），严格按各自独立人格与隔离视角分别完成，不要互相参考，并将 3 份结果分别写入 `agents/slot_1_<MBTI>.md`、`agents/slot_2_<MBTI>.md`、`agents/slot_3_<MBTI>.md`。"*
- The Frontend polls `GET /api/tasks/[id]` every 3 seconds (plus a manual **Refresh** button). As soon as an external agent writes files into `agents/` or `referee_report.json`, the UI immediately updates slot statuses from `dispatched` to `completed` and unlocks the **Racing Diff View** and **Decision Gate**.

---

## 6. UI / UX Specification (Orca-Style 3-Pane Geek Console)

- **Aesthetic**: Dark-mode developer IDE (`#0B0F17` background, `#111827` panels, `1px` slate borders, monospace tags for MBTI/Bazi/Planets, emerald for Pass/Consensus, rose/crimson for Fail/Fire, amber/gold for SSR Stars & Synergies).
- **Top Mode Pill & Agents Drawer**: Displays `App-Bridge (Any AI · $0)` or `BYOM API Mode` plus a `⚙️ Agents` button to manage local OpenAI-compatible providers (`config/providers.local.json`, gitignored).
- **Left Pane (276px)**: `+ New Task` (with Golden Presets), Task list, Active Agent Slots (showing MBTI + Rarity badge + Star count + Provider badge + Reroll button + status), and **SSR 金牌员工库** (with JSON export/import).
- **Center Pane (Flex-1)**: Tabs for `Single Slot View` | `Racing Diff View` | `Brief & Handoffs` | `Dispatch Prompts` | `Final Merged` (with Multi-Slot Section Merge Editor).
- **Right Pane (340px)**: Objective Referee Rubric Checklist (Pass/Fail per slot + fatal flaws + standout insight) + Sticky `[⭐ 采纳并升星 / Promote]` and `[🔥 裁员并重抽 / FIRE]` buttons.
