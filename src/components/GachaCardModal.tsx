'use client';

import {
  Check,
  ClipboardCopy,
  Download,
  RefreshCw,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AgentSlot, PlanetKey, PublicProviderSummary, RosterEmployee, TraitsDB } from '@/lib/types';

export interface RecruitSlotConfig {
  slotId: string;
  mode: 'random' | 'lock' | 'roster';
  mbti: string;
  employeeId: string;
  providerId: string;
}

interface GachaCardModalProps {
  mode: 'recruit' | 'inspect' | 'import' | null;
  slotCount: number;
  recommendedMbti?: string[];
  traits: TraitsDB | null;
  roster: RosterEmployee[];
  providers: PublicProviderSummary[];
  busy: boolean;
  rerollingSlotId: string | null;
  revealedSlots: AgentSlot[] | null;
  revealedDispatchCommand: string | null;
  inspectedEmployee: RosterEmployee | null;
  onClose: () => void;
  onRecruit: (configs: RecruitSlotConfig[], singleSignMode: boolean) => void;
  onRerollMetaphysics: (slotId: string, singleSignMode: boolean) => void;
  onImportJson: (jsonText: string) => void;
  onDeleteEmployee: (id: string) => void;
  onCopyText: (text: string, label: string) => void;
}

const PLANET_META: Array<{ key: PlanetKey; symbol: string; label: string }> = [
  { key: 'sun', symbol: '☉', label: '太阳' },
  { key: 'moon', symbol: '☽', label: '月亮' },
  { key: 'rising', symbol: '↑', label: '上升' },
  { key: 'mercury', symbol: '☿', label: '水星' },
  { key: 'mars', symbol: '♂', label: '火星' },
];

function rarityBadgeClass(rarity: string) {
  if (rarity === 'SSR') {
    return 'bg-amber-500/20 text-amber-200 border-amber-400/60 shadow-sm shadow-amber-900/40';
  }
  if (rarity === 'SR') {
    return 'bg-purple-500/20 text-purple-200 border-purple-400/50';
  }
  return 'bg-slate-800/90 text-slate-300 border-slate-600/80';
}

function cardBorderClass(rarity: string) {
  if (rarity === 'SSR') return 'border-amber-400/55 from-amber-950/30 via-[#162033] to-[#0B0F17]';
  if (rarity === 'SR') return 'border-purple-400/45 from-purple-950/25 via-[#162033] to-[#0B0F17]';
  return 'border-slate-700/80 from-[#162033] to-[#0B0F17]';
}

const DEFAULT_STARTER_MBTIS = ['INTJ', 'ISTJ', 'ENTP', 'ENTJ'];

export function GachaCardModal({
  mode,
  slotCount,
  recommendedMbti,
  traits,
  roster,
  providers,
  busy,
  rerollingSlotId,
  revealedSlots,
  revealedDispatchCommand,
  inspectedEmployee,
  onClose,
  onRecruit,
  onRerollMetaphysics,
  onImportJson,
  onDeleteEmployee,
  onCopyText,
}: GachaCardModalProps) {
  const [configs, setConfigs] = useState<RecruitSlotConfig[]>([]);
  const [singleSignMode, setSingleSignMode] = useState(false);
  const [importText, setImportText] = useState('');
  const [copiedCmd, setCopiedCmd] = useState(false);

  useEffect(() => {
    if (mode === 'recruit') {
      const mbtis = traits ? Object.keys(traits.mbti) : DEFAULT_STARTER_MBTIS;
      setConfigs(
        Array.from({ length: slotCount }, (_, idx) => {
          const fallback = DEFAULT_STARTER_MBTIS[idx] ?? mbtis[idx % mbtis.length] ?? 'INTJ';
          const chosen = recommendedMbti?.[idx] ?? (traits?.mbti[fallback] ? fallback : mbtis[idx % mbtis.length] ?? 'INTJ');
          return {
            slotId: `slot_${idx + 1}`,
            mode: 'lock',
            mbti: chosen,
            employeeId: roster[0]?.id ?? '',
            providerId: 'bridge',
          };
        })
      );
      setSingleSignMode(false);
    }
  }, [mode, slotCount, recommendedMbti, traits, roster]);

  if (!mode) return null;

  const updateConfig = (idx: number, patch: Partial<RecruitSlotConfig>) => {
    setConfigs((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  };

  const applyPresetToConfigs = (mbtiList: string[]) => {
    setConfigs((prev) =>
      prev.map((c, i) => ({
        ...c,
        mode: 'lock',
        mbti: mbtiList[i] ?? c.mbti,
      }))
    );
  };

  const randomizeAllMbtis = () => {
    setConfigs((prev) => prev.map((c) => ({ ...c, mode: 'random' })));
  };

  const handleExportEmployee = (emp: RosterEmployee) => {
    const cardPayload: RosterEmployee = {
      cardVersion: emp.cardVersion ?? '0.1',
      id: emp.id,
      codename: emp.codename,
      mbti: emp.mbti,
      astrology: emp.astrology,
      bazi: emp.bazi,
      bloodType: emp.bloodType,
      rarity: emp.rarity ?? 'R',
      synergy: emp.synergy ?? null,
      stars: emp.stars,
      wins: emp.wins,
      tasksCompleted: emp.tasksCompleted,
      modelTier: emp.modelTier,
      ...(emp.domain ? { domain: emp.domain } : {}),
      ...(emp.author ? { author: emp.author } : {}),
      ...(emp.license ? { license: emp.license } : {}),
      memories: emp.memories.map(({ taskTitle, lesson, earnedAt }) => ({
        taskTitle,
        lesson,
        earnedAt,
      })),
      verifiedArena: emp.verifiedArena ?? null,
      createdAt: emp.createdAt,
    };
    const json = JSON.stringify(cardPayload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fateops_${emp.mbti}_${emp.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onCopyText(json, 'Employee Card v0.1 JSON（分享前请确认已脱敏）');
  };

  const signShort = (key: string) =>
    (traits?.astrology.signs[key]?.name ?? key).replace(/座$/, '');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl rounded-xl border border-slate-700/90 bg-[#111827] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            {mode === 'recruit' && <Sparkles className="w-4 h-4 text-amber-400" />}
            {mode === 'inspect' && <Star className="w-4 h-4 text-amber-400 fill-amber-400" />}
            {mode === 'import' && <Upload className="w-4 h-4 text-sky-400" />}
            <h2 className="text-sm font-semibold text-slate-100">
              {mode === 'recruit'
                ? revealedSlots
                  ? '招募命盘开箱结果 · 已生成 dispatch/ 派工包'
                  : '工位招募配置（70% 自主选 MBTI + 30% 玄学盲盒）'
                : mode === 'inspect'
                  ? 'SSR 完整命盘员工档案卡'
                  : '导入 V0.2 员工卡 (.json)'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 p-1 rounded hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Recruit Config View */}
          {mode === 'recruit' && !revealedSlots && (
            <>
              {/* Quick Preset Bar */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono text-slate-400">快捷阵型一键填入：</div>
                <div className="flex flex-wrap gap-1.5">
                  {traits?.taskPresets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPresetToConfigs(preset.recommendedMbti)}
                      className="text-[11px] px-2.5 py-1 rounded-md bg-slate-800/80 hover:bg-amber-500/20 border border-slate-700 hover:border-amber-400/50 text-slate-200 hover:text-amber-200 transition-colors"
                      title={preset.rationale}
                    >
                      {preset.name}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={randomizeAllMbtis}
                    className="text-[11px] px-2.5 py-1 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-200 transition-colors"
                  >
                    🎲 全员随机 MBTI
                  </button>
                </div>
              </div>

              {/* Layer 1: 70% User-Selected MBTI Cognitive Skeleton */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-sky-300">
                  <span>第 1 层 · 70% 自主选定 MBTI 认知骨架（决定分析方法论）</span>
                  <span className="text-[10px] font-mono text-slate-500">默认可自由点选</span>
                </div>

                <div className="space-y-2">
                  {configs.map((cfg, idx) => {
                    const selectedMbtiTrait =
                      cfg.mode === 'lock' ? traits?.mbti[cfg.mbti] : undefined;
                    return (
                      <div
                        key={cfg.slotId}
                        className="rounded-lg border border-slate-800 bg-[#0B0F17] p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono text-xs px-2 py-1 rounded bg-slate-800 text-slate-300">
                            {cfg.slotId}
                          </span>

                          <select
                            value={cfg.mode}
                            onChange={(e) =>
                              updateConfig(idx, {
                                mode: e.target.value as RecruitSlotConfig['mode'],
                              })
                            }
                            className="rounded bg-[#111827] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                          >
                            <option value="lock">🎯 自主选择 MBTI</option>
                            <option value="random">🎲 随机 MBTI（互不重复）</option>
                            <option value="roster" disabled={roster.length === 0}>
                              ⭐ 指派 SSR 员工{roster.length === 0 ? '（库为空）' : ''}
                            </option>
                          </select>

                          {cfg.mode === 'lock' && traits && (
                            <select
                              value={cfg.mbti}
                              onChange={(e) => updateConfig(idx, { mbti: e.target.value })}
                              className="flex-1 min-w-[210px] rounded bg-[#111827] border border-sky-500/40 px-2.5 py-1.5 text-xs font-mono text-sky-300 focus:outline-none focus:border-sky-400"
                            >
                              {Object.entries(traits.mbti).map(([code, t]) => (
                                <option key={code} value={code}>
                                  {code} · {t.name} ({t.dominantFunctions})
                                </option>
                              ))}
                            </select>
                          )}

                          {cfg.mode === 'roster' && roster.length > 0 && (
                            <select
                              value={cfg.employeeId}
                              onChange={(e) => updateConfig(idx, { employeeId: e.target.value })}
                              className="flex-1 min-w-[210px] rounded bg-[#111827] border border-amber-500/40 px-2.5 py-1.5 text-xs font-mono text-amber-200 focus:outline-none focus:border-amber-400"
                            >
                              {roster.map((emp) => (
                                <option key={emp.id} value={emp.id}>
                                  {emp.codename} ({emp.rarity} · {'★'.repeat(emp.stars)})
                                </option>
                              ))}
                            </select>
                          )}

                          <select
                            value={cfg.providerId}
                            onChange={(e) => updateConfig(idx, { providerId: e.target.value })}
                            title="为该工位选择执行引擎（支持混编赛马）"
                            className="rounded bg-[#111827] border border-emerald-500/35 px-2.5 py-1.5 text-[11px] font-mono text-emerald-200 focus:outline-none focus:border-emerald-400"
                          >
                            <option value="bridge">🔌 App-Bridge (免 Key)</option>
                            {providers.map((p) => (
                              <option key={p.id} value={p.id}>
                                ⚡ {p.name} ({p.model})
                              </option>
                            ))}
                          </select>
                        </div>

                        {selectedMbtiTrait && (
                          <div className="flex flex-wrap items-center gap-1.5 pl-1 text-[10px]">
                            <span className="text-slate-500 font-mono">擅长:</span>
                            {selectedMbtiTrait.bestFor.map((tag) => (
                              <span
                                key={tag}
                                className="px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-200 border border-sky-500/20"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Layer 2: 30% Metaphysics Blind-Box Zone */}
              <div className="rounded-xl border border-amber-500/30 bg-gradient-to-r from-amber-950/20 via-violet-950/15 to-[#0B0F17] p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>第 2 层 · 30% 玄学命盘盲盒区（确认后自动随机抽取）</span>
                  </div>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/30">
                    9 组 SR/SSR 隐藏羁绊
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-300">
                  系统将为每个工位随机盲盒叠加：<strong>五行星占星</strong>（太阳/月亮/上升/水星/火星）+{' '}
                  <strong>四维八字</strong>（十天干/十二地支/十神/旺衰）+ <strong>血型三态矩阵</strong>，
                  并与所选 MBTI 实时碰撞检测隐藏羁绊加成；确认后自动写入{' '}
                  <code className="font-mono text-sky-300">dispatch/slot_X_prompt.md</code> 与{' '}
                  <code className="font-mono text-sky-300">master_dispatch_command.md</code>（支持 Claude Code / Cursor / Codex / Gemini / ChatGPT / 任意 AI App）。
                </p>
                <label className="inline-flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer select-none pt-0.5">
                  <input
                    type="checkbox"
                    checked={singleSignMode}
                    onChange={(e) => setSingleSignMode(e.target.checked)}
                    className="rounded border-slate-600 bg-slate-900"
                  />
                  单星座简化模式（五行星全部同太阳星座）
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
                >
                  取消
                </button>
                <button
                  onClick={() => onRecruit(configs, singleSignMode)}
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-amber-500/25 hover:bg-amber-500/35 border border-amber-400/50 text-xs font-semibold text-amber-200 disabled:opacity-50"
                >
                  {busy ? '抽取玄学命盘中…' : '确认 MBTI 并抽取玄学盲盒'}
                </button>
              </div>
            </>
          )}

          {/* Recruit Reveal View — V0.2 Full Natal-Chart Cards */}
          {mode === 'recruit' && revealedSlots && (
            <>
              <div
                className="grid grid-cols-1 md:grid-cols-3 gap-3"
                style={{
                  gridTemplateColumns: `repeat(${Math.min(revealedSlots.length, 3)}, minmax(0, 1fr))`,
                }}
              >
                {revealedSlots.map((slot) => {
                  const mbti = traits?.mbti[slot.mbti];
                  const stem = traits?.bazi.stems[slot.bazi.stem];
                  const branch = traits?.bazi.branches[slot.bazi.branch];
                  const tenGod = traits?.bazi.tenGods[slot.bazi.tenGod];
                  const strength = traits?.bazi.strength[slot.bazi.strength];
                  const blood = traits?.bloodType[slot.bloodType];

                  return (
                    <div
                      key={slot.slotId}
                      className={`rounded-xl border bg-gradient-to-b p-3.5 space-y-2.5 ${cardBorderClass(slot.rarity)}`}
                    >
                      {/* Top row */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-900/80 text-slate-400 border border-slate-800">
                          {slot.slotId}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded border ${rarityBadgeClass(slot.rarity)}`}>
                            {slot.rarity}
                          </span>
                          <span className="font-mono text-[11px] text-amber-300">
                            {'★'.repeat(slot.stars)}
                          </span>
                        </div>
                      </div>

                      {/* MBTI Skeleton */}
                      <div>
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-lg font-bold text-sky-300">{slot.mbti}</span>
                          <span className="text-[11px] font-mono text-slate-400">
                            {mbti?.dominantFunctions}
                          </span>
                        </div>
                        <div className="text-xs text-slate-200">{mbti?.name}</div>
                      </div>

                      {/* Synergy banner */}
                      {slot.synergy && (
                        <div className={`rounded-md border px-2 py-1 text-[10px] leading-snug ${rarityBadgeClass(slot.synergy.rarity)}`}>
                          <div className="font-semibold">
                            羁绊解锁 · {slot.synergy.title}
                          </div>
                        </div>
                      )}

                      {/* 5-Planet Astrology */}
                      <div className="rounded-lg bg-[#090D14]/80 border border-slate-800/90 p-2 space-y-1">
                        <div className="text-[10px] font-mono text-violet-300/90">五行星占星</div>
                        <div className="flex flex-wrap gap-1">
                          {PLANET_META.map((p) => (
                            <span
                              key={p.key}
                              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-200 border border-violet-500/20"
                              title={p.label}
                            >
                              {p.symbol}{signShort(slot.astrology[p.key])}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* 4-Layer Bazi + Blood */}
                      <div className="rounded-lg bg-[#090D14]/80 border border-slate-800/90 p-2 space-y-1">
                        <div className="text-[10px] font-mono text-amber-300/90">四维八字 · 血型</div>
                        <div className="flex flex-wrap gap-1">
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-200 border border-amber-500/20">
                            日:{stem?.name ?? slot.bazi.stem}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-200 border border-amber-500/20">
                            令:{branch?.name ?? slot.bazi.branch}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-200 border border-amber-500/20">
                            神:{tenGod?.name ?? slot.bazi.tenGod}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-200 border border-amber-500/20">
                            {strength?.name ?? slot.bazi.strength}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-200 border border-rose-500/25">
                            {blood?.name ?? `${slot.bloodType}型`}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono text-slate-500 truncate">
                          T={slot.effectiveTemperature}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRerollMetaphysics(slot.slotId, singleSignMode)}
                          disabled={rerollingSlotId === slot.slotId}
                          title="保留当前 MBTI，仅重新抽取五行星/四维八字/血型与羁绊"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/35 text-[10px] font-medium text-violet-200 transition-colors disabled:opacity-50 shrink-0"
                        >
                          <RefreshCw
                            className={`w-2.5 h-2.5 ${rerollingSlotId === slot.slotId ? 'animate-spin' : ''}`}
                          />
                          重掷玄学
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {revealedDispatchCommand && (
                <div className="rounded-lg border border-sky-500/30 bg-[#090D14] p-3">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-mono text-sky-300">
                      通用 Agent 派工指令已就绪（dispatch/master_dispatch_command.md）
                    </span>
                    <button
                      onClick={() => {
                        onCopyText(revealedDispatchCommand, '通用 Agent 派工指令');
                        setCopiedCmd(true);
                        window.setTimeout(() => setCopiedCmd(false), 1800);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-xs text-sky-200 shrink-0"
                    >
                      {copiedCmd ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-300" />
                          已复制
                        </>
                      ) : (
                        <>
                          <ClipboardCopy className="w-3.5 h-3.5" />
                          一键复制通用 Agent 派工指令
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="text-[11px] font-mono text-slate-300 whitespace-pre-wrap max-h-40 overflow-y-auto">
                    {revealedDispatchCommand}
                  </pre>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-xs font-semibold text-sky-200"
                >
                  完成并进入调度台
                </button>
              </div>
            </>
          )}

          {/* SSR Employee Inspect View */}
          {mode === 'inspect' && inspectedEmployee && (
            <>
              <div className={`rounded-xl border bg-gradient-to-br p-5 space-y-3 ${cardBorderClass(inspectedEmployee.rarity ?? 'R')}`}>
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-lg font-bold text-amber-200">
                        {inspectedEmployee.codename}
                      </span>
                      <span className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded border ${rarityBadgeClass(inspectedEmployee.rarity ?? 'R')}`}>
                        {inspectedEmployee.rarity ?? 'R'}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-slate-400 mt-0.5">
                      ID: {inspectedEmployee.id} · {inspectedEmployee.wins} 胜 / {inspectedEmployee.tasksCompleted} 场
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-base text-amber-400">
                      {'★'.repeat(inspectedEmployee.stars)}
                      <span className="text-slate-700">{'★'.repeat(5 - inspectedEmployee.stars)}</span>
                    </div>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/30">
                      {inspectedEmployee.modelTier === 'strong' ? 'STRONG_MODEL (3★+)' : 'DEFAULT_MODEL'}
                    </span>
                  </div>
                </div>

                {inspectedEmployee.synergy && (
                  <div className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
                    <strong>隐藏羁绊：</strong>{inspectedEmployee.synergy.title}
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {PLANET_META.map((p) => (
                    <span
                      key={p.key}
                      className="text-[10px] font-mono px-2 py-0.5 rounded bg-violet-500/15 text-violet-200 border border-violet-500/25"
                    >
                      {p.symbol}{p.label}:{signShort(inspectedEmployee.astrology[p.key])}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap gap-1.5 text-[10px]">
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-200">
                    日主:{traits?.bazi.stems[inspectedEmployee.bazi.stem]?.name ?? inspectedEmployee.bazi.stem}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-200">
                    月令:{traits?.bazi.branches[inspectedEmployee.bazi.branch]?.name ?? inspectedEmployee.bazi.branch}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-200">
                    十神:{traits?.bazi.tenGods[inspectedEmployee.bazi.tenGod]?.name ?? inspectedEmployee.bazi.tenGod}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-200">
                    旺衰:{traits?.bazi.strength[inspectedEmployee.bazi.strength]?.name ?? inspectedEmployee.bazi.strength}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-200">
                    {traits?.bloodType[inspectedEmployee.bloodType]?.name ?? inspectedEmployee.bloodType}
                  </span>
                </div>

                <div className="pt-3 border-t border-slate-800/80">
                  <div className="text-xs font-mono text-amber-300 mb-2">
                    Few-Shot 升星肌肉记忆 ({inspectedEmployee.memories.length})
                  </div>
                  {inspectedEmployee.memories.length === 0 ? (
                    <div className="text-xs text-slate-500">暂无记忆</div>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {inspectedEmployee.memories.map((m, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg bg-[#090D14] border border-slate-800 px-3 py-2 text-xs"
                        >
                          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
                            <span>【{m.taskTitle}】</span>
                            {m.pendingRefine && (
                              <span className="text-amber-400">可由外部 Agent 精炼</span>
                            )}
                          </div>
                          <div className="text-slate-200 leading-relaxed">{m.lesson}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-amber-500/25 bg-amber-950/15 px-3 py-2 text-[11px] leading-relaxed text-amber-200/90">
                <strong>上传社区前脱敏自检：</strong>导出的 <code className="font-mono">cardVersion: &quot;0.1&quot;</code> JSON 卡片仅应包含抽象方法论；分享至 <code className="font-mono">community-roster/</code> 前请确认已移除公司名、人名、项目代号、金额及原文片段。
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                <button
                  onClick={() => onDeleteEmployee(inspectedEmployee.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs text-rose-300"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  移除员工
                </button>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleExportEmployee(inspectedEmployee)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-xs font-medium text-amber-200"
                  >
                    <Download className="w-3.5 h-3.5" />
                    导出 JSON 卡
                  </button>
                  <button
                    onClick={onClose}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
                  >
                    关闭
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Import SSR JSON View */}
          {mode === 'import' && (
            <>
              <div className="text-xs text-slate-400">
                粘贴从 GitHub 社区或其他 FateOps 工作台导出的 V0.2 员工卡 JSON：
              </div>
              <textarea
                rows={10}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={'{\n  "cardVersion": "0.1",\n  "mbti": "ISTJ",\n  "astrology": { "sun": "virgo", "moon": "scorpio", "rising": "virgo", "mercury": "virgo", "mars": "scorpio" },\n  "bazi": { "stem": "geng_metal", "branch": "xu", "tenGod": "zheng_guan", "strength": "strong" },\n  "bloodType": "A",\n  "stars": 2,\n  "memories": [],\n  "verifiedArena": null\n}'}
                className="w-full rounded-lg bg-[#090D14] border border-slate-700 p-3 text-xs font-mono text-slate-200 focus:outline-none focus:border-sky-400"
              />
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-xs text-slate-300"
                >
                  取消
                </button>
                <button
                  onClick={() => {
                    onImportJson(importText);
                    setImportText('');
                  }}
                  disabled={!importText.trim() || busy}
                  className="px-4 py-2 rounded-lg bg-sky-500/25 border border-sky-400/40 text-xs font-semibold text-sky-200 disabled:opacity-50"
                >
                  导入至 SSR 库
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
