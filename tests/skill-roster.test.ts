import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import {
  anonymizeSkillText,
  assembleSkillSystemPrompt,
  scanSkillRoster,
  WORKSPACES_DIR,
} from '../src/lib/fs-store';

const ROOT = path.join(WORKSPACES_DIR, `__test_skills_${process.pid}`);
const SKILL_MD =
  '---\nname: Elon Musk\n---\n# Elon Musk Skill\n' + 'Elon Musk first-principles core doctrine. '.repeat(260);

after(() => {
  if (fs.existsSync(ROOT)) fs.rmSync(ROOT, { recursive: true, force: true });
});

function build() {
  fs.rmSync(ROOT, { recursive: true, force: true });
  const elon = path.join(ROOT, 'elon-musk-skill');
  fs.mkdirSync(path.join(elon, 'references'), { recursive: true });
  fs.writeFileSync(path.join(elon, 'SKILL.md'), SKILL_MD, 'utf-8');
  fs.writeFileSync(path.join(elon, 'references', 'casebook.md'), 'C'.repeat(6000), 'utf-8');
  fs.writeFileSync(path.join(elon, 'references', 'voice.md'), 'V'.repeat(6000), 'utf-8');
  fs.mkdirSync(path.join(ROOT, 'beta-skill'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'beta-skill', 'SKILL.md'), '# Beta\nbody', 'utf-8');
}

describe('skill roster', () => {
  it('scans skills with stable aliases and flags', () => {
    build();
    const skills = scanSkillRoster(ROOT);
    assert.equal(skills.length, 2);
    assert.equal(skills[0].id, 'beta-skill');
    assert.equal(skills[0].anonymousAlias, 'Skill Agent #01');
    assert.equal(skills[0].hasCasebook, false);
    assert.equal(skills[1].id, 'elon-musk-skill');
    assert.equal(skills[1].anonymousAlias, 'Skill Agent #02');
    assert.equal(skills[1].displayName, 'Elon Musk');
    assert.equal(skills[1].hasCasebook, true);
    assert.equal(skills[1].hasVoice, true);
    assert.equal(skills[1].hasFidelity, false);
  });

  it('keeps SKILL.md intact and truncates only references', () => {
    build();
    assert.ok(SKILL_MD.length > 9000);
    const prompt = assembleSkillSystemPrompt('elon-musk-skill', { rootDir: ROOT });
    assert.ok(prompt.startsWith(SKILL_MD));
    assert.ok(prompt.length < SKILL_MD.length + 8000 + 300);
    assert.ok(prompt.includes('已截断'));
    assert.throws(() => assembleSkillSystemPrompt('nope', { rootDir: ROOT }));
  });

  it('anonymizes real names to the alias', () => {
    build();
    const prompt = assembleSkillSystemPrompt('elon-musk-skill', { rootDir: ROOT, anonymize: true });
    assert.ok(!/elon/i.test(prompt));
    assert.ok(!/musk/i.test(prompt));
    assert.ok(prompt.includes('Skill Agent #02'));
    const bundle = scanSkillRoster(ROOT)[1];
    assert.equal(anonymizeSkillText('Musk said hi', bundle), 'Skill Agent #02 said hi');
  });
});
