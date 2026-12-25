import fs from 'fs';
import path from 'path';
import type { SkillEmployeeBundle } from './types';
import { DATA_ROOT } from './data-root';

export const SKILLS_DIR = path.join(DATA_ROOT, 'roster', 'skills');

const GENERIC_WORDS = new Set([
  'skill',
  'skills',
  'agent',
  'colleague',
  'nuwa',
  'perspective',
  'persona',
  'distill',
  'the',
  'of',
]);

function readText(file: string): string {
  return fs.readFileSync(file, 'utf-8').replace(/^\uFEFF/, '');
}

function parseDisplayName(md: string, fallbackId: string): string {
  const fm = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (fm) {
    const m = fm[1].match(/^\s*(?:name|title)\s*:\s*(.+?)\s*$/im);
    if (m) {
      const v = m[1].replace(/^["']|["']$/g, '').trim();
      if (v) return v;
    }
  }
  const h1 = md.match(/^#\s+(.+?)\s*$/m);
  if (h1 && h1[1].trim()) return h1[1].trim();
  return fallbackId;
}

export function scanSkillRoster(rootDir: string = SKILLS_DIR): SkillEmployeeBundle[] {
  if (!fs.existsSync(rootDir)) return [];
  let names: string[] = [];
  try {
    names = fs
      .readdirSync(rootDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .filter((name) => fs.existsSync(path.join(rootDir, name, 'SKILL.md')))
      .sort((a, b) => a.localeCompare(b));
  } catch {
    return [];
  }

  const bundles: SkillEmployeeBundle[] = [];
  for (const id of names) {
    try {
      const dir = path.join(rootDir, id);
      const md = readText(path.join(dir, 'SKILL.md'));
      bundles.push({
        id,
        displayName: parseDisplayName(md, id),
        anonymousAlias: '',
        skillDir: `roster/skills/${id}`,
        hasCasebook: fs.existsSync(path.join(dir, 'references', 'casebook.md')),
        hasVoice: fs.existsSync(path.join(dir, 'references', 'voice.md')),
        hasFidelity: fs.existsSync(path.join(dir, 'FIDELITY.md')),
        skillCharCount: md.length,
      });
    } catch {
      // skip unreadable skill directories
    }
  }
  bundles.forEach((b, i) => {
    b.anonymousAlias = `Skill Agent #${String(i + 1).padStart(2, '0')}`;
  });
  return bundles;
}

export function getSkillNameKeywords(bundle: SkillEmployeeBundle): string[] {
  const set = new Set<string>();
  const add = (w: string) => {
    const t = w.trim();
    if (t.length < 2) return;
    if (GENERIC_WORDS.has(t.toLowerCase())) return;
    set.add(t);
  };
  add(bundle.displayName);
  bundle.displayName.split(/[\s\-_·]+/).forEach(add);
  bundle.id.split(/[-_]+/).forEach(add);
  return Array.from(set).sort((a, b) => b.length - a.length);
}

export function anonymizeSkillText(text: string, bundle: SkillEmployeeBundle): string {
  let out = text;
  for (const kw of getSkillNameKeywords(bundle)) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const isLatin = /^[A-Za-z0-9 ._'-]+$/.test(kw);
    const re = isLatin
      ? new RegExp(`(?<![A-Za-z])${escaped}(?![A-Za-z])`, 'gi')
      : new RegExp(escaped, 'g');
    out = out.replace(re, bundle.anonymousAlias);
  }
  return out;
}

export function assembleSkillSystemPrompt(
  skillId: string,
  options?: { anonymize?: boolean; maxReferenceChars?: number; rootDir?: string }
): string {
  const rootDir = options?.rootDir ?? SKILLS_DIR;
  const bundle = scanSkillRoster(rootDir).find((b) => b.id === skillId);
  if (!bundle) throw new Error(`未找到 Skill 员工：${skillId}`);

  const dir = path.join(rootDir, skillId);
  let result = readText(path.join(dir, 'SKILL.md'));
  let budget = options?.maxReferenceChars ?? 8000;

  for (const name of ['casebook.md', 'voice.md']) {
    if (budget <= 0) break;
    const file = path.join(dir, 'references', name);
    if (!fs.existsSync(file)) continue;
    let body: string;
    try {
      body = readText(file);
    } catch {
      continue;
    }
    let note = '';
    if (body.length > budget) {
      note = `\n…（references 超出 ${options?.maxReferenceChars ?? 8000} 字符预算已截断）`;
      body = body.slice(0, budget);
    }
    budget -= body.length;
    result += `\n\n---\n## 参考：${name}\n${body}${note}`;
  }

  return options?.anonymize ? anonymizeSkillText(result, bundle) : result;
}
