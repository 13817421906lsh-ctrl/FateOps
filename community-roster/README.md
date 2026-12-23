# FateOps Community Roster — Employee Card (`.json`) v0.1

Welcome to the open **FateOps Employee Card** directory!  
Here you can share, inspect, and import de-identified AI employee cards trained inside FateOps via GitHub Pull Requests.

---

## 1. Open Field Specification (`cardVersion: "0.1"`)

Every card in `community-roster/*.json` MUST conform to the following V0.2-compatible schema (imported/exported seamlessly by `GachaCardModal` and `POST /api/roster`):

| Field | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `cardVersion` | `"0.1"` | ✅ | Open Employee Card spec version. |
| `id` | `string` | ✅ | Unique card identifier (e.g. `emp_comm_contract_001`). |
| `codename` | `string` | ✅ | Display label (`MBTI·Sun·StemTenGod·Blood`). |
| `mbti` | `string` | ✅ | One of the 16 Jungian MBTI keys in `config/traits_db.json`. |
| `astrology` | `object` | ✅ | 5-Planet signs: `{ sun, moon, rising, mercury, mars }`. |
| `bazi` | `object` | ✅ | 4-Layer Bazi keys: `{ stem, branch, tenGod, strength }`. |
| `bloodType` | `"A" \| "B" \| "O" \| "AB"` | ✅ | 3-Mode Blood Type key. |
| `rarity` | `"R" \| "SR" \| "SSR"` | ✅ | Matched synergy rarity tier. |
| `synergy` | `object \| null` | ✅ | Matched synergy `{ id, title, rarity, bonusPrompt }` or `null`. |
| `stars` | `1..5` | ✅ | Current employee star level (`3★+` enables `strong` tier in BYOK mode). |
| `wins` | `number` | ✅ | Recorded wins count (for community cards, keep realistic). |
| `tasksCompleted` | `number` | ✅ | Recorded completed tasks count. |
| `modelTier` | `"default" \| "strong"` | ✅ | `"strong"` when `stars >= 3`, else `"default"`. |
| `memories` | `Array<EmployeeMemory>` | ✅ | De-identified Few-Shot rules: `{ taskTitle, lesson, earnedAt }`. |
| `verifiedArena` | `VerifiedArenaMeta \| null` | ✅ | Reserved for **Phase 2** official blind Arena benchmarks; set to `null` for self-submitted cards. |
| `domain` | `string` | Optional | Recommended domain tag (e.g. `"contract-risk"`, `"product-launch"`). |
| `author` | `string` | Optional | Contributor handle or alias. |
| `license` | `string` | Optional | Card license (e.g. `"MIT"` or `"CC-BY-4.0"`). |
| `createdAt` | `string` | ✅ | ISO-8601 timestamp. |

### `verifiedArena` Reserved Shape (Phase 2)
```json
{
  "benchmarkVersion": "arena_v0.1",
  "winRate": 0.78,
  "fireRate": 0.12,
  "sampleSize": 50,
  "verifiedAt": "2026-12-23T00:00:00Z"
}
```

---

## 2. 上传前脱敏自检清单 / Pre-PR Sanitization Checklist

> [!CAUTION]
> **严禁上传任何商业机密、个人隐私或客户原文。** FateOps Phase 3B 内置了脱敏指令与本地正则过滤，但提交 PR 前仍请人工逐项核对：

- [ ] **无公司名 / 客户名 / 机构名**：已替换为泛称（如「甲方」「供应商」「某企业」）。
- [ ] **无真实人名 / 内部花名 / 联系方式**：无邮箱、手机号、微信号、飞书/Slack 链接或内网地址。
- [ ] **无内部项目代号 / 未公开产品名**：`taskTitle` 与 `memories[].lesson` 均为通用任务场景描述。
- [ ] **无具体合同金额 / 报价数字 / 财务敏感指标**：已剥离所有价格、折扣、薪资或估值数据。
- [ ] **无原始合同/文档/代码片段摘抄**：`lesson` 仅保留抽象可迁移的方法论、风控规则或检查动作（单条建议 ≤ 80 字）。
- [ ] **已本地导入验证**：打开 FateOps → 左栏 `SSR 金牌员工库` → `导入` → 粘贴 JSON 确认能正常渲染并显示命盘与记忆。

---

## 3. How to Contribute / 提交步骤

1. Fork this repository and create a branch (e.g. `card/add-contract-auditor`).
2. Add your de-identified `.json` card under `community-roster/` (use `example_contract_auditor.json` as reference).
3. Run `npm test` locally to verify schema integrity.
4. Open a PR with the completed sanitization checklist in the PR description.
