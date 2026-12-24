import fs from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';
import { scanSkillRoster, SKILLS_DIR } from '@/lib/fs-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return NextResponse.json({ skills: scanSkillRoster(), skillsDir: 'roster/skills' });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Skill scan failed' },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    const skills = scanSkillRoster();
    const checks = skills.map((s) => {
      try {
        fs.readFileSync(path.join(SKILLS_DIR, s.id, 'SKILL.md'), 'utf-8');
        return { id: s.id, readable: true };
      } catch (err) {
        return { id: s.id, readable: false, error: err instanceof Error ? err.message : String(err) };
      }
    });
    return NextResponse.json({ skills, checks, skillsDir: 'roster/skills' });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Skill rescan failed' },
      { status: 500 }
    );
  }
}
