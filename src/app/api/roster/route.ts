import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  formatCodename,
  matchSynergy,
  normalizeBaziProfile,
  normalizeNatalChart,
} from '@/lib/gacha-engine';
import { readRoster, readTraitsDb, writeRoster } from '@/lib/fs-store';
import type { RosterEmployee } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const roster = readRoster();
    return NextResponse.json(roster);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '读取 SSR 员工库失败' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { employee?: Partial<RosterEmployee> } & Partial<RosterEmployee>;
    const raw = body.employee ?? body;

    if (!raw.mbti) {
      return NextResponse.json({ error: '员工卡缺少必要字段：mbti' }, { status: 400 });
    }

    const traits = readTraitsDb();
    const roster = readRoster();
    const mbti = raw.mbti.toUpperCase();
    if (!traits.mbti[mbti]) {
      return NextResponse.json({ error: `无效的 MBTI 类型：${mbti}` }, { status: 400 });
    }

    const astrology = normalizeNatalChart(raw.astrology, traits);
    const bazi = normalizeBaziProfile(raw.bazi, traits);
    const bloodType =
      raw.bloodType && traits.bloodType[raw.bloodType]
        ? raw.bloodType
        : Object.keys(traits.bloodType)[0];
    const matched = raw.synergy
      ? { rarity: raw.rarity ?? raw.synergy.rarity, synergy: raw.synergy }
      : matchSynergy(mbti, astrology, bazi, traits);

    const stars = Math.max(1, Math.min(5, Number(raw.stars ?? 1)));
    const id =
      raw.id && typeof raw.id === 'string' && raw.id.trim().length > 0
        ? raw.id.trim()
        : `emp_${crypto.randomBytes(3).toString('hex')}`;

    const employee: RosterEmployee = {
      cardVersion:
        typeof raw.cardVersion === 'string' && raw.cardVersion.trim().length > 0
          ? raw.cardVersion.trim()
          : '0.1',
      id,
      codename:
        raw.codename && raw.codename.trim().length > 0
          ? raw.codename.trim()
          : formatCodename(mbti, astrology, bazi, bloodType, traits),
      mbti,
      astrology,
      bloodType,
      bazi,
      rarity: matched.rarity,
      synergy: matched.synergy,
      stars,
      wins: Number(raw.wins ?? 0),
      tasksCompleted: Number(raw.tasksCompleted ?? 0),
      modelTier: stars >= 3 ? 'strong' : 'default',
      ...(raw.domain ? { domain: raw.domain } : {}),
      ...(raw.author ? { author: raw.author } : {}),
      ...(raw.license ? { license: raw.license } : {}),
      memories: Array.isArray(raw.memories) ? raw.memories : [],
      verifiedArena: raw.verifiedArena ?? null,
      createdAt: raw.createdAt || new Date().toISOString(),
    };

    const existingIdx = roster.employees.findIndex((e) => e.id === employee.id);
    if (existingIdx >= 0) {
      roster.employees[existingIdx] = employee;
    } else {
      roster.employees.unshift(employee);
    }

    writeRoster(roster);
    return NextResponse.json({ employee, roster });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '导入 SSR 员工卡失败' },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get('id')?.trim();
    if (!id) {
      return NextResponse.json({ error: '缺少参数 id' }, { status: 400 });
    }
    const roster = readRoster();
    const next = roster.employees.filter((e) => e.id !== id);
    if (next.length === roster.employees.length) {
      return NextResponse.json({ error: '未找到指定员工' }, { status: 404 });
    }
    roster.employees = next;
    writeRoster(roster);
    return NextResponse.json({ deletedId: id, roster });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '删除员工失败' },
      { status: 500 }
    );
  }
}
