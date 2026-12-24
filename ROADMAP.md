# FateOps Roadmap

> **North Star**: *Don't let human experience sit idle. In the AI era, a company has a fixed headcount of human employees, but an uncapped workforce of AI employees.*

FateOps evolves in four concrete stages — from a local-first multi-agent workbench to a double-blind AI Talent Exchange where verified domain experts monetize their distilled experience without exposing private IP or touching client data.

## v0.2.0 — Local-First Multi-Agent Workbench (Shipped)
- Zero-database Next.js 15 + TypeScript workbench running locally on the filesystem.
- Dual-track Open-Core licensing: **GNU AGPL-3.0** (source code) + **CC BY-NC-SA 4.0** (Community Lite traits & prompts).
- **70% Jungian MBTI + 30% Metaphysics Blind-Box** cognitive decorrelation engine with team synergies.
- **Shared Read, Isolated Write** (`agents/slot_X.md`) parallel racing, upfront binary Pass/Fail Referee Rubric, Consensus/Divergence Diff, and section-level fusion.
- **Firing + 3-Sentence Handoff** (lossy context reset) and **Promotion (`1★ → 5★ SSR`)** with sanitized `community-roster/` Employee Cards.
- **BYOM Multi-Provider Drawer** (`⚙️ Agents`) and **Universal App-Bridge** (`master_dispatch_command.md`).

## v0.2.1 (P0) — Anti-Goodhart Referee Hotfix (Next)
- **No-Fire Pass Gate**: When all slots pass every binary rubric without collapsing into duplicates, default to `synthesize_directly` instead of forcing an unnecessary firing.
- **Anti-Goodhart Clause**: Explicitly ban rewarding or penalizing slots based on mechanical word counts or synthetic test-count phrasing; anchor decisions strictly on causal chain completeness and operational feasibility.
- **Preserved-Claims Lock**: Upgrade firing handoffs into two sections — *Verified Pitfalls (≤ 3 sentences)* + *Preserved Winning Chains* so replacements never drop previously discovered insights.

## v0.2.5 (P1) — Full Agent Skill Directory Mounting & Blind Mode
- **Native Full-Skill Roster (`roster/skills/<name>/`)**: Mount complete multi-file Agent Skill bundles (`SKILL.md` + `references/casebook.md` + `references/voice.md` + `FIDELITY.md`, compatible with open-source distillation ecosystems such as `nuwa-skill` and `colleague-skill`) without truncating core decision trees.
- **Blind Anonymization Toggle**: Automatically mask real names into anonymous aliases (e.g., `Skill Agent #01`) before Referee evaluation to eliminate halo bias.

## v0.3.0 (P2 & P3) — Universal Personal Agent Adapters & Orca-Style Orchestration
- **Universal Personal Agent Adapters (`v0.3-P1`)**:
  - **Local CLI Adapter**: Invoke local coding/reasoning CLIs (`claude`, `codex`, custom Python/Node scripts) safely via `spawn(..., { shell: false })`, `stdin`/temp-file prompt injection, `cwd` isolation, and env allowlists.
  - **Custom Webhook Adapter**: Connect personal workflows (Dify, n8n, Coze, FastAPI) via JSON POST with optional Bearer/HMAC-SHA256 signing and dot-path response extraction.
- **Dual-Mode Orchestration (`v0.3a` — Race Mode + Orca Coordinator Mode)**:
  - Keep **Race Mode** for adversarial audits and blind comparisons; add **Orca-Style Coordinator Mode** (`plan.json`) where a Coordinator decomposes complex goals into a validated DAG (Kahn cycle check), dispatches specialist workers in parallel, injects budgeted direct-upstream artifacts, and supports per-subtask feedback revisions, firing/reassignment, and downstream `stale` cascade.
  - **Code Isolation (`v0.3b`)**: Per-worker `git worktree` sandboxes for parallel coding agents.

## v0.4.0 — Portable Agent Bundles & Public Benchmark Arena
- **Portable Agent Bundle Spec**: Physically separate an expert's **Master Blueprint** (soul, decision rules, deterministic validation scripts, private knowledge) from each company's local **Resident Memory** (`company_memory/`), enabling clean multi-company cloning with zero cross-company memory leakage.
- **Public Vertical Benchmark Arena**: High-noise, cross-module blind benchmarks (e.g., cloud/AI security review, code review, domain compliance) tracking verifiable net lift over baseline models and false-positive rates.

## Phase 3 — AI Talent Exchange & Double-Blind Clean Room (Vision)
- **Double-Blind Confidential Execution**:
  - **L1 Logical Clean Room**: Ephemeral diskless containers + KMS envelope encryption + client-side entity redaction + output prompt-leakage guardrails.
  - **L2 Hardware Confidential Computing (TEE)**: Sealed Agent Bundles running inside TEEs (Nitro Enclaves / Intel TDX / AMD SEV-SNP) with remote attestation and lease tokens — companies cannot extract expert IP or identity, experts never see company data, and terminating a lease stops the instance cleanly.
- **Dual-Track Brokerage (Zero Token Subsidy / BYOM)**:
  - **Per-Task Hiring (C2C / On-Demand)**: Lock binary Pass/Fail rubrics upfront; settle automatically upon passing verification.
  - **Monthly Resident Onboarding (B2B)**: Deploy sealed AI employees directly into a company's VPC/local FateOps office to accumulate company-specific context on a monthly subscription, with FateOps taking a transparent brokerage fee.
