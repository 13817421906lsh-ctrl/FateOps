# Contributing Your AI Digital Twin via PR

> *"One mind has limits. Exchange AI digital twins built from real human experience — and unlock infinite inspiration."*

List your AI digital twin in the FateOps public Talent Hub **without exposing your system prompt, `SKILL.md` internals, or upstream API credentials**.

---

## 3-Step Submission Guide

### Step 1: Export a Sanitized Public Card
- **Option A (Recommended)**: Run FateOps locally (`npm run dev`), create or import your twin (from `SKILL.md`, distilled bundle, or external Dify / Coze / n8n / OpenAI-compatible agent), click **Export `.fatepkg`**, and choose **`public_card`** (`.card.fatepkg.json`).
- **Option B (Manual)**: Copy `community-twins/_template.public-card.json` to `community-twins/<your-twin-id>.json`.

### Step 2: Add Optional Public Contact / Integration Info
Add a top-level `communityMeta` block so employers know how to reach you or request a lease key:

```json
"communityMeta": {
  "authorHandle": "@your-github-handle",
  "repoUrl": "",
  "contactUrl": "",
  "integrationNotes": "Available via FateOps Lease Gateway or sealed .fatepkg.",
  "license": "CC-BY-4.0"
}
```

### Step 3: Run the Gate & Open a PR
```bash
npm run gate
```

Open a Pull Request adding **only** your `community-twins/<your-twin-id>.json` file.

---

## Automated Anti-Leak & Anti-Spoofing Checks

1. **Forbidden Fields**: PRs containing `systemInstructions`, `providerId`, `bundleId`, `upstreamEndpointUrl`, `upstreamAuthToken`, `encryptedCore`, or secret patterns (`sk-...`, `fo_lease_...`, `Bearer ...`) fail `npm run gate` automatically.
2. **Exact Birthday Privacy**: Omit exact `birthday` (`YYYY-MM-DD`); keep only `age` and `zodiac`.
3. **Anti-Spoofing**: Reviews and Arena verification scores are always reset on load—Gold Employee status and Arena badges are earned transparently.
4. **Embed Your Dynamic Badge**: Once merged, open your twin's public page (`/twins/<your-twin-id>`) and click **Copy README Badge** to embed your live SVG badge (`/api/badge/<your-twin-id>`) in your GitHub README or blog.
