# FateOps MCP Server Guide (v1.6.0)

FateOps ships a **zero-dependency Node.js stdio MCP Server** (`mcp/fateops-mcp.mjs`) built purely on Node.js built-ins (`node:readline`, `node:path`, `node:url`, and global `fetch`). No `npm install` or extra runtime packages are required — Node.js **18+** is enough.

---

## 1. Exposed MCP Tools

| Tool | Endpoint | Purpose |
| :--- | :--- | :--- |
| `list_twins` | `GET /api/twins` | Browse sanitized public digital twins (filters: `industry`, `level`, `mbti`, `goldOnly`, `arenaVerifiedOnly`, `q`). Returns `twinOrigin` and public `/twins/<id>` URLs. |
| `hire_twin` | `POST /api/v1/chat/completions` | Route a task prompt to `model: "fateops/<twinId>"` with a revocable `fo_lease_xxx` key (`args.leaseKey` or `FATEOPS_LEASE_KEY`). Passes through `401`/`403` lease errors cleanly while redacting all secrets. |
| `list_arena_cases` | `GET /api/arena` | Return an overview of the 5 vertical industry blind-benchmark Arena cases with check counts, leaderboard counts, and public `/arena/<caseId>` URLs. |

## 2. Environment Variables

| Variable | Default | Notes |
| :--- | :--- | :--- |
| `FATEOPS_BASE_URL` | `https://fate-ops.vercel.app` | Target FateOps instance URL (trailing `/` stripped automatically). |
| `FATEOPS_LEASE_KEY` | *(optional)* | Revocable `fo_lease_xxx` key minted in FateOps → **Deploy to My Agent**. Required when calling `hire_twin` without passing `args.leaseKey`. **Never logged or echoed in errors.** |

---

## 3. Quick Test Locally

```bash
npm run mcp
```

Or run against a local FateOps server:

```powershell
# Windows PowerShell
$env:FATEOPS_BASE_URL = "http://localhost:3000"
$env:FATEOPS_LEASE_KEY = "fo_lease_your_key_here"
npm run mcp
```

---

## 4. Client Configurations (Copy-Paste Ready)

Replace `D:/FateOps/mcp/fateops-mcp.mjs` with the absolute path to your local clone (on macOS/Linux use e.g. `/Users/you/FateOps/mcp/fateops-mcp.mjs`).

### A. Cursor (`~/.cursor/mcp.json` or `.cursor/mcp.json`)

**Hosted (`https://fate-ops.vercel.app`)**

```json
{
  "mcpServers": {
    "fateops": {
      "command": "node",
      "args": ["D:/FateOps/mcp/fateops-mcp.mjs"],
      "env": {
        "FATEOPS_BASE_URL": "https://fate-ops.vercel.app",
        "FATEOPS_LEASE_KEY": "fo_lease_your_key_here"
      }
    }
  }
}
```

**Local (`http://localhost:3000`)**

```json
{
  "mcpServers": {
    "fateops-local": {
      "command": "node",
      "args": ["D:/FateOps/mcp/fateops-mcp.mjs"],
      "env": {
        "FATEOPS_BASE_URL": "http://localhost:3000",
        "FATEOPS_LEASE_KEY": "fo_lease_your_key_here"
      }
    }
  }
}
```

### B. Claude Desktop (`claude_desktop_config.json`)

- **Windows**: `%APPDATA%\Claude\claude_desktop_config.json`
- **macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`

**Hosted (`https://fate-ops.vercel.app`)**

```json
{
  "mcpServers": {
    "fateops": {
      "command": "node",
      "args": ["D:/FateOps/mcp/fateops-mcp.mjs"],
      "env": {
        "FATEOPS_BASE_URL": "https://fate-ops.vercel.app",
        "FATEOPS_LEASE_KEY": "fo_lease_your_key_here"
      }
    }
  }
}
```

**Local (`http://localhost:3000`)**

```json
{
  "mcpServers": {
    "fateops-local": {
      "command": "node",
      "args": ["D:/FateOps/mcp/fateops-mcp.mjs"],
      "env": {
        "FATEOPS_BASE_URL": "http://localhost:3000",
        "FATEOPS_LEASE_KEY": "fo_lease_your_key_here"
      }
    }
  }
}
```

### C. Claude Code (CLI & `.mcp.json`)

**Hosted (`https://fate-ops.vercel.app`)**

```bash
claude mcp add fateops \
  -e FATEOPS_BASE_URL=https://fate-ops.vercel.app \
  -e FATEOPS_LEASE_KEY=fo_lease_your_key_here \
  -- node /absolute/path/to/FateOps/mcp/fateops-mcp.mjs
```

**Local (`http://localhost:3000`)**

```bash
claude mcp add fateops-local \
  -e FATEOPS_BASE_URL=http://localhost:3000 \
  -e FATEOPS_LEASE_KEY=fo_lease_your_key_here \
  -- node /absolute/path/to/FateOps/mcp/fateops-mcp.mjs
```

Or check a project-level `.mcp.json` (omit `FATEOPS_LEASE_KEY` when committing):

```json
{
  "mcpServers": {
    "fateops": {
      "command": "node",
      "args": ["D:/FateOps/mcp/fateops-mcp.mjs"],
      "env": {
        "FATEOPS_BASE_URL": "https://fate-ops.vercel.app"
      }
    }
  }
}
```

---

## 5. Security Guarantees

- **Zero Secrets in Errors**: `redactSecret()` strips `FATEOPS_LEASE_KEY`, `args.leaseKey`, any `fo_lease_*` token, and any `Bearer <token>` substring before returning tool errors or writing to `stderr`.
- **Server-Side Lease Enforcement**: `hire_twin` delegates auth, expiry, quota (`maxCalls`), revocation, and `[FATEOPS_IP_GUARD_V1]` leak blocking to `POST /api/v1/chat/completions`.
- **Zero-Content Audit**: Lease calls are recorded in the server's zero-content audit log (HTTP status, latency, masked key prefix, `leakBlocked`).

---

## 6. Zero-Social Ecosystem Distribution Kit

Submit FateOps to developer directories without social-media noise.

### Submission Checklist

- [ ] **Smithery.ai** — Submit GitHub repo `https://github.com/13817421906lsh-ctrl/FateOps`, entry command `node mcp/fateops-mcp.mjs`, env vars `FATEOPS_BASE_URL` (optional) and `FATEOPS_LEASE_KEY` (optional).
- [ ] **Glama.ai** — Register under MCP Servers (`stdio` transport, zero npm deps, Node 18+), link to `docs/mcp-guide.md` and live demo `https://fate-ops.vercel.app`.
- [ ] **`punkpeye/awesome-mcp-servers`** — Open a PR adding a single alphabetical bullet under the **Marketplaces / AI Agents / Routing** section.
- [ ] **`e2b-dev/awesome-ai-agents`** (or similar awesome lists) — Open a PR adding FateOps under **Multi-Agent Frameworks / Marketplaces** highlighting zero-database local-first deployment, `.fatepkg` AES-256-GCM cards, and the OpenAI-compatible + MCP lease gateway.

### Copy-Paste Listing / PR Description Template (English)

```markdown
- [FateOps](https://github.com/13817421906lsh-ctrl/FateOps) - Open-core bilingual AI digital twin routing marketplace and zero-dependency Node.js stdio MCP server (`list_twins`, `hire_twin`, `list_arena_cases`). Wrap `SKILL.md` blueprints or external Dify/Coze/n8n agents behind revocable `fo_lease_` API keys, anti-extraction IP guards, OpenAI-compatible SSE streaming, and 5-industry blind Arena benchmarks. Live demo: https://fate-ops.vercel.app
```

**PR Body Template**

```markdown
## Summary
Adds **FateOps** — an open-core AI digital twin routing marketplace with a zero-dependency Node.js `stdio` MCP server (`mcp/fateops-mcp.mjs`).

- **Repository**: https://github.com/13817421906lsh-ctrl/FateOps
- **Live Demo**: https://fate-ops.vercel.app
- **MCP Guide**: https://github.com/13817421906lsh-ctrl/FateOps/blob/main/docs/mcp-guide.md
- **Tools**: `list_twins`, `hire_twin`, `list_arena_cases`
- **Transport**: `stdio` (JSON-RPC 2.0, Node.js 18+ built-ins only, zero external dependencies)
- **License**: AGPL-3.0 (source code) / CC BY-NC-SA 4.0 (content templates)
```
