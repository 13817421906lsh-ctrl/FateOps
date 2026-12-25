import fs from 'node:fs';
import path from 'node:path';
import type { SubtaskFeedback } from './types';
import { DATA_ROOT } from './data-root';

export interface RetroRuleCandidate {
  id: string;
  rule: string;
  category: 'pitfall' | 'preserved_claim' | 'revision_feedback';
  frequency: number;
  sources: string[];
}

export interface GardenerRetroReport {
  scannedTasks: number;
  scannedHandoffs: number;
  scannedFeedbackFiles: number;
  generatedAt: string;
  candidates: RetroRuleCandidate[];
}

function normalizeRuleKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/^[-*•\d.)\s]+/, '')
    .replace(/\s+/g, ' ')
    .replace(/[。.!！?？;；,，:："'`]/g, '')
    .trim();
}

function cleanRuleText(text: string): string {
  return text
    .replace(/^[-*•\d.)\s]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractLinesFromHandoff(
  content: string
): Array<{ text: string; category: 'pitfall' | 'preserved_claim' }> {
  const results: Array<{ text: string; category: 'pitfall' | 'preserved_claim' }> = [];
  const lines = content.split(/\r?\n/);
  let currentCategory: 'pitfall' | 'preserved_claim' = 'pitfall';

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (/^#{1,4}\s*/.test(line)) {
      const heading = line.toLowerCase();
      if (heading.includes('preserved') || heading.includes('保留') || heading.includes('已验证')) {
        currentCategory = 'preserved_claim';
      } else {
        currentCategory = 'pitfall';
      }
      continue;
    }

    if (/^[-*•]\s+/.test(line) || /^\d+[.)]\s+/.test(line)) {
      const cleaned = cleanRuleText(line);
      if (cleaned.length >= 8 && cleaned.length <= 240) {
        results.push({ text: cleaned, category: currentCategory });
      }
      continue;
    }

    // Also capture explicit pitfall / reason lines like "裁员原因：..." or "Pitfall: ..."
    const kvMatch = line.match(/^(?:裁员原因|致命缺陷|教训|避坑|pitfall|failure|reason)\s*[:：]\s*(.+)$/i);
    if (kvMatch && kvMatch[1]) {
      const cleaned = cleanRuleText(kvMatch[1]);
      if (cleaned.length >= 8 && cleaned.length <= 240) {
        results.push({ text: cleaned, category: 'pitfall' });
      }
    }
  }

  return results;
}

export function runGardenerRetro(options: {
  workspacesDir?: string;
  maxRules?: number;
} = {}): GardenerRetroReport {
  const workspacesDir = path.resolve(options.workspacesDir ?? path.join(DATA_ROOT, 'workspaces'));
  const maxRules = Math.max(1, Math.min(10, options.maxRules ?? 5));

  const bucket = new Map<
    string,
    {
      rule: string;
      category: 'pitfall' | 'preserved_claim' | 'revision_feedback';
      frequency: number;
      sources: Set<string>;
    }
  >();

  let scannedTasks = 0;
  let scannedHandoffs = 0;
  let scannedFeedbackFiles = 0;

  const recordItem = (
    text: string,
    category: 'pitfall' | 'preserved_claim' | 'revision_feedback',
    source: string
  ) => {
    const cleaned = cleanRuleText(text);
    const key = normalizeRuleKey(cleaned);
    if (!key || key.length < 6) return;
    const existing = bucket.get(key);
    if (existing) {
      existing.frequency += 1;
      existing.sources.add(source);
    } else {
      bucket.set(key, {
        rule: cleaned,
        category,
        frequency: 1,
        sources: new Set([source]),
      });
    }
  };

  if (fs.existsSync(workspacesDir)) {
    const taskEntries = fs
      .readdirSync(workspacesDir, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const taskEntry of taskEntries) {
      scannedTasks += 1;
      const taskDir = path.join(workspacesDir, taskEntry.name);

      // 1. Scan handoffs/*.md
      const handoffsDir = path.join(taskDir, 'handoffs');
      if (fs.existsSync(handoffsDir) && fs.statSync(handoffsDir).isDirectory()) {
        const files = fs
          .readdirSync(handoffsDir, { withFileTypes: true })
          .filter((f) => f.isFile() && f.name.endsWith('.md'))
          .sort((a, b) => a.name.localeCompare(b.name));
        for (const f of files) {
          scannedHandoffs += 1;
          const content = fs
            .readFileSync(path.join(handoffsDir, f.name), 'utf-8')
            .replace(/^\uFEFF/, '');
          const items = extractLinesFromHandoff(content);
          for (const item of items) {
            recordItem(item.text, item.category, `${taskEntry.name}/handoffs/${f.name}`);
          }
        }
      }

      // 2. Scan subtasks/*/feedback.json
      const subtasksDir = path.join(taskDir, 'subtasks');
      if (fs.existsSync(subtasksDir) && fs.statSync(subtasksDir).isDirectory()) {
        const subEntries = fs
          .readdirSync(subtasksDir, { withFileTypes: true })
          .filter((s) => s.isDirectory())
          .sort((a, b) => a.name.localeCompare(b.name));
        for (const sub of subEntries) {
          const fbPath = path.join(subtasksDir, sub.name, 'feedback.json');
          if (!fs.existsSync(fbPath)) continue;
          scannedFeedbackFiles += 1;
          try {
            const raw = JSON.parse(fs.readFileSync(fbPath, 'utf-8').replace(/^\uFEFF/, ''));
            if (Array.isArray(raw)) {
              for (const fb of raw as SubtaskFeedback[]) {
                if (fb && typeof fb.comment === 'string' && fb.comment.trim()) {
                  recordItem(
                    fb.comment,
                    'revision_feedback',
                    `${taskEntry.name}/subtasks/${sub.name}/feedback.json`
                  );
                }
              }
            }
          } catch {
            // skip malformed feedback json
          }
        }
      }
    }
  }

  const ranked = Array.from(bucket.values()).sort((a, b) => {
    if (b.frequency !== a.frequency) return b.frequency - a.frequency;
    if (b.sources.size !== a.sources.size) return b.sources.size - a.sources.size;
    return a.rule.localeCompare(b.rule);
  });

  const candidates: RetroRuleCandidate[] = ranked.slice(0, maxRules).map((item, idx) => ({
    id: `retro_${idx + 1}`,
    rule: item.rule,
    category: item.category,
    frequency: item.frequency,
    sources: Array.from(item.sources).sort(),
  }));

  return {
    scannedTasks,
    scannedHandoffs,
    scannedFeedbackFiles,
    generatedAt: new Date().toISOString(),
    candidates,
  };
}
