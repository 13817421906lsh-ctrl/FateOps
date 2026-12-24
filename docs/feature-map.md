# FateOps Feature Map (User Perspective · v0.4.x)

This map documents the 5 core user-facing workflows, their exact UI entry points, and the concrete runtime evidence required to verify each workflow.

---

## 1. Same-Task Race + Blind Judging
- **UI Entry**: Left sidebar `新建任务` → choose **Same-Task Race (Race)** → `盲盒招募` → `App-Bridge` or `BYOK` run → Right panel `客观裁判盲审` → `采纳升星` / `裁员交接`.
- **Optional Harness Gate**: Set `gateCommand` (e.g. `npm test`) or structured 3-field dispatch (`Goal` / `Done Criteria` / `Regression Guard`) in `NewTaskModal`; mechanical gate runs before LLM judging.
- **Verification Evidence**:
  - `workspaces/<taskId>/agents/slot_*.md` landed on disk.
  - `workspaces/<taskId>/referee_report.json` contains `evaluations`, `recommendedAction` (`synthesize_directly` or `fire_and_retry`), and optional `gateResult`.
  - On firing, `handoffs/fired_*.md` preserves verified `preservedClaims`.

## 2. Native Skill Directory Mounting (`roster/skills/`)
- **UI Entry**: Left sidebar bottom `Skill 员工 N` scan button → `NewTaskModal` checkbox list to bind `roster/skills/<folder>` + toggle `匿名盲跑模式（Blind Mode）`.
- **Verification Evidence**:
  - `GET /api/roster/skills` returns scanned skills with stable `anonymousAlias` (`Skill-A`, `Skill-B`, ...).
  - Full `SKILL.md` is mounted intact; only `references/` are truncated to budget.
  - With Blind Mode enabled, real skill/author names are masked to `anonymousAlias` before reaching the referee.

## 3. Agents Drawer (API Model / Local CLI / Webhook + Probe)
- **UI Entry**: Top bar `⚙️ Agents` button → `AgentsDrawer` → add/edit `openai_compatible`, `local_cli`, or `webhook` providers → click `Probe` to test connectivity.
- **Verification Evidence**:
  - Saved privately in gitignored `config/providers.local.json` with masked secrets in `GET /api/providers`.
  - `local_cli` passes prompts via `stdin` or temporary `{{prompt_file}}` with `shell: false`.
  - `webhook` sends optional `Authorization` + `X-FateOps-Signature: sha256=<hex>` HMAC header.

## 4. Coordinator DAG (`orchestrate`) + `git worktree` Sandbox
- **UI Entry**: `NewTaskModal` → choose **Coordinator DAG (Orca)** → center workbench switches to `OrchestrationBoard` → `生成 DAG 计划` → `Tick` / per-node `Run` / `Approve` / `Revise` / `Fire` / `Synthesize Final`.
- **Verification Evidence**:
  - `workspaces/<taskId>/plan.json` passes Kahn acyclic validation (`1..12` nodes) and serializes writes via `withPlanLock`.
  - Direct upstream injection uses full output when `<= 12,000` chars and falls back to `summary.md` (`<= 1,500` chars) otherwise.
  - `POST /api/tasks/[id]/worktree` creates isolated `.worktrees/<taskId>/<slotId>` with scoped `-c safe.directory=<path>`, exports `.patch`, runs `git apply --check`, and cleans up without dirtying the main repo.

## 5. Portable Agent Bundles + Public Benchmark Arena (`ArenaModal`)
- **UI Entry**: Left sidebar `Arena` button → `ArenaModal` (tabs: `基准用例` / `本地榜单` / `园丁复盘`) → click `以此用例发起盲测` (auto-enables Blind Mode).
- **Bundle API**: `GET / POST /api/bundles` (`validate`, `import`, `assemble`, `purge_memory`).
- **Verification Evidence**:
  - `roster/bundles/<id>/blueprint/` is validated via deterministic SHA-256 checksum and isolated from `workspaces/<clientScopeId>/company_memory.md`; `purge_memory` deletes client memory without touching `blueprint/`.
  - `arena/cases/cloud_ai_sec_01.json` scores binary checks + red-herring false positives + `netGainVsBaseline` + deterministic `resultHash`, storing local records in gitignored `arena/results.local.json`.
