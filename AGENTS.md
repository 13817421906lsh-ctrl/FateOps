# AGENTS.md — FateOps Coding Agent Constitution

## 1. One-Command Verification Gate
- Always run `npm run gate` (`git status` hygiene + `npm test` + `npx tsc --noEmit`).
- Run `npm run build` (or `npm run gate -- --build`) before release.

## 2. Active Docs & Archive Rule
- Active source-of-truth docs: `README.md`, `ROADMAP.md`, `docs/feature-map.md`.
- Ignore `docs/archive/` by default unless explicitly requested by the user.

## 3. Hard Constraints
- **Zero new npm dependencies**: use Node.js built-ins and existing packages only.
- **100% backward compatible**: legacy `meta.json` / `providers.local.json` missing new fields must keep working.
- **Windows-safe**: use `spawn(..., { shell: false })`, UTF-8, and scoped `-c safe.directory=<path>`.

## 4. Open-Core Privacy & Repo Hygiene
- Never touch, read secrets from, or stage: `.env.local`, `*.pro.json`, `*.local.json`, `HANDOFF_*.md`, `roster/private_*.json`, `roster/skills/*/`, `roster/bundles/*/`, `arena/results.local.json`, `.worktrees/`.
- Keep `workspaces/task_000_demo/` clean; delete stray `Microsoft/` dirs if PowerShell creates one.

## 5. Git Stop Rule
- **NEVER run `git push`** unless the user explicitly authorizes pushing in the current turn.
- Stop at the Verification Gate and report changed files, test/tsc/build exit codes, and raw `git status --short`.
