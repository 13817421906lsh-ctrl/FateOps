# Community Twins Directory (`community-twins/`)

[Contributing Guide](./CONTRIBUTING_TWIN.md) · [Public Card Template](./_template.public-card.json)

This directory hosts **public, sanitized AI Digital Twin cards** contributed by real domain experts and builders via GitHub Pull Requests.

Unlike the 4 built-in **Sample Templates** (`src/lib/demo-twins.ts`), every JSON card committed here (excluding `_*.json` templates) is automatically loaded by FateOps and displayed in the **Talent Hub** and on its dedicated SEO page (`/twins/<twinId>`) with a **`Community PR / 社区 PR 认证`** badge.

## Strict Zero-Secret Rule

**Never commit prompts, system instructions, upstream URLs, or API keys.**

Only public `public_card` metadata belongs here:
- Role, industry, capability tier (`L1`–`L5`), specialties, and dynamic persona traits (`age`, `ageStage`, `currentMbti`, `zodiac`, `bloodType`).
- Optional `communityMeta` (`authorHandle`, `repoUrl`, `contactUrl`, `integrationNotes`, `license`).
- Automated tests (`npm run gate`) reject any PR containing `systemInstructions`, `upstreamEndpointUrl`, `upstreamAuthToken`, `encryptedCore`, or API/Lease key patterns.

Read [CONTRIBUTING_TWIN.md](./CONTRIBUTING_TWIN.md) for the 3-step PR submission guide.
