'use client';

import {
  CheckCircle2,
  Clock,
  Flame,
  FolderGit2,
  Loader2,
  Plus,
  Radio,
  RefreshCw,
  Sparkles,
  Star,
  Trophy,
  Upload,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  AgentSlot,
  RefereeReport,
  RosterEmployee,
  TaskMeta,
  TaskSummary,
  TraitsDB,
} from '@/lib/types';

interface LeftSidebarProps {
  tasks: TaskSummary[];
  initialLoading: boolean;
  activeTaskId: string | null;
  activeMeta: TaskMeta | null;
  report: RefereeReport | null;
  selectedSlotId: string | null;
  roster: RosterEmployee[];
  traits: TraitsDB | null;
  shatteringSlotId: string | null;
  rerollingSlotId: string | null;
  onSelectTask: (id: string) => void;
  onOpenNewTask: () => void;
  onOpenArena?: () => void;
  onSelectSlot: (slotId: string) => void;
  onOpenRecruit: () => void;
  onRerollMetaphysics: (slotId: string) => void;
  onInspectEmployee: (employee: RosterEmployee) => void;
  onOpenImportRoster: () => void;
  onCopyText: (text: string, label: string) => void;
  handoffCommands: Record<string, string>;
}

const TASK_STATUS_DOT: Record<string, string> = {
  created: 'bg-slate-500',
  recruited: 'bg-sky-400',
  dispatched: 'bg-amber-400 animate-pulse',
  running: 'bg-indigo-400 animate-pulse',
  completed: 'bg-emerald-400',
  judged: 'bg-purple-400',
  promoted: 'bg-amber-300',
};

const TASK_STATUS_LABEL: Record<string, string> = {
  created: '待招募',
  recruited: '已招募',
  dispatched: '等落盘',
  running: '运行中',
  completed: '已落盘',
  judged: '已裁决',
  promoted: '已采纳',
};

function renderSlotStatus(slot: AgentSlot) {
  switch (slot.status) {
    case 'completed':
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400">
          <CheckCircle2 className="w-3 h-3" /> 已落盘
        </span>
      );
    case 'dispatched':
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-amber-400">
          <Radio className="w-3 h-3 animate-pulse" /> 等待外部 Agent
        </span>
      );
    case 'running':
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-sky-400">
          <Loader2 className="w-3 h-3 animate-spin" /> 运行中
        </span>
      );
    case 'error':
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-rose-400">
          <XCircle className="w-3 h-3" /> 异常
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-400">
          <Clock className="w-3 h-3" /> 待派工
        </span>
      );
  }
}

export function LeftSidebar({
  tasks,
  initialLoading,
  activeTaskId,
  activeMeta,
  report,
  selectedSlotId,
  roster,
  traits,
  shatteringSlotId,
  rerollingSlotId,
  onSelectTask,
  onOpenNewTask,
  onOpenArena,
  onSelectSlot,
  onOpenRecruit,
  onRerollMetaphysics,
  onInspectEmployee,
  onOpenImportRoster,
  onCopyText,
  handoffCommands,
}: LeftSidebarProps) {
  const [showFired, setShowFired] = useState(true);
  const [skillCount, setSkillCount] = useState(0);
  const [skillScanning, setSkillScanning] = useState(false);

  const scanSkills = async (method: 'GET' | 'POST') => {
    setSkillScanning(true);
    try {
      const res = await fetch('/api/roster/skills', { method, cache: 'no-store' });
      const data = await res.json();
      if (Array.isArray(data.skills)) setSkillCount(data.skills.length);
    } catch {
      // ignore
    } finally {
      setSkillScanning(false);
    }
  };

  useEffect(() => {
    void scanSkills('GET');
  }, []);

  return (
    <aside className="w-[276px] shrink-0 flex flex-col border-r border-slate-800/90 bg-[#0E1420] select-none overflow-hidden">
      {/* Top: Tasks Tree */}
      <div className="p-3 border-b border-slate-800/80">
        <div className="flex items-center justify-between gap-1.5 mb-2">
          <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-slate-400">
            <FolderGit2 className="w-3.5 h-3.5 text-sky-400" />
            <span>任务工作区</span>
          </div>
          <div className="flex items-center gap-1">
            {onOpenArena && (
              <button
                onClick={onOpenArena}
                title="Public Benchmark Arena 盲测基准与本地榜单"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-[11px] font-medium text-amber-200 transition-colors"
              >
                <Trophy className="w-3 h-3" />
                Arena
              </button>
            )}
            <button
              onClick={onOpenNewTask}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-[11px] font-medium text-sky-300 transition-colors"
            >
              <Plus className="w-3 h-3" />
              新建任务
            </button>
          </div>
        </div>

        <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
          {initialLoading ? (
            <div className="flex items-center justify-center gap-1.5 text-xs text-slate-500 py-4">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
              正在加载本地工作区…
            </div>
          ) : tasks.length === 0 ? (
            <div className="text-xs text-slate-500 py-3 text-center">暂无任务，点击右上角新建</div>
          ) : (
            tasks.map((t) => {
              const active = t.id === activeTaskId;
              return (
                <button
                  key={t.id}
                  onClick={() => onSelectTask(t.id)}
                  className={`w-full text-left px-2.5 py-2 rounded-lg border transition-all ${
                    active
                      ? 'bg-[#162033] border-sky-500/40 shadow-sm shadow-sky-950/50'
                      : 'bg-transparent border-transparent hover:bg-slate-800/50 hover:border-slate-700/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${TASK_STATUS_DOT[t.status] ?? 'bg-slate-500'}`} />
                      <span className="font-mono text-[11px] text-slate-300 truncate">{t.id}</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-500 shrink-0">
                      {TASK_STATUS_LABEL[t.status] ?? t.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-200 truncate pl-3.5">{t.title}</div>
                  {t.activeSlots > 0 && (
                    <div className="flex items-center justify-between pl-3.5 mt-1 text-[10px] font-mono text-slate-500">
                      <span>落盘 {t.completedSlots}/{t.activeSlots}</span>
                      {t.hasReport && <span className="text-purple-400">已审</span>}
                      {t.hasFinalMerged && <span className="text-amber-300">★ 结案</span>}
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Middle: Active Task Agent Slots */}
      <div className="flex-1 min-h-0 flex flex-col p-3 overflow-y-auto border-b border-slate-800/80">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-slate-400">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>盲盒工位</span>
            {activeMeta && (
              <span className="text-slate-500">({activeMeta.slots.length}/{activeMeta.slotCount})</span>
            )}
          </div>
          {activeMeta && (
            <button
              onClick={onOpenRecruit}
              className="text-[11px] font-medium text-amber-300 hover:text-amber-200 px-2 py-0.5 rounded bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 transition-colors"
            >
              {activeMeta.slots.length > 0 ? '重抽招募' : '盲盒招募'}
            </button>
          )}
        </div>

        {!activeMeta || activeMeta.slots.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-700/80 bg-slate-900/40 px-3 py-6 text-center">
            <Sparkles className="w-5 h-5 text-amber-400/70 mb-2" />
            <p className="text-xs text-slate-400 mb-3">
              当前任务尚未招募盲盒员工
            </p>
            {activeMeta && (
              <button
                onClick={onOpenRecruit}
                className="px-3 py-1.5 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-xs font-medium text-amber-200 transition-colors"
              >
                选 MBTI 并抽玄学盲盒
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-1.5">
            {activeMeta.slots.map((slot) => {
              const selected = slot.slotId === selectedSlotId;
              const isShattering = shatteringSlotId === slot.slotId;
              const ev = report?.evaluations.find((e) => e.slotId === slot.slotId);
              const sunName = (traits?.astrology.signs[slot.astrology?.sun]?.name ?? slot.astrology?.sun ?? '').replace(/座$/, '');
              const stemName = traits?.bazi.stems[slot.bazi?.stem]?.name ?? '';
              const tenGodName = traits?.bazi.tenGods[slot.bazi?.tenGod]?.name ?? '';

              return (
                <div
                  key={slot.slotId}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectSlot(slot.slotId)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectSlot(slot.slotId);
                    }
                  }}
                  className={`w-full text-left p-2.5 rounded-lg border cursor-pointer transition-all ${
                    isShattering ? 'animate-shatter border-rose-500/80 bg-rose-950/40' : ''
                  } ${
                    selected
                      ? 'bg-[#172235] border-emerald-500/40 shadow-sm'
                      : 'bg-slate-900/50 border-slate-800/80 hover:border-slate-700 hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                        {slot.slotId}
                      </span>
                      <span className="font-mono text-xs font-semibold text-sky-300">
                        {slot.mbti}
                      </span>
                      <span
                        className={`font-mono text-[9px] font-bold px-1 py-0.2 rounded border ${
                          slot.rarity === 'SSR'
                            ? 'bg-amber-500/20 text-amber-200 border-amber-400/50'
                            : slot.rarity === 'SR'
                              ? 'bg-purple-500/20 text-purple-200 border-purple-400/40'
                              : 'bg-slate-800 text-slate-400 border-slate-700'
                        }`}
                      >
                        {slot.rarity ?? 'R'}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-amber-300">
                      {slot.stars}
                      <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1 mb-1.5">
                    {sunName && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-200">
                        ☉{sunName}
                      </span>
                    )}
                    {(stemName || tenGodName) && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-200">
                        {stemName}{tenGodName}
                      </span>
                    )}
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-300">
                      {slot.bloodType}型
                    </span>
                    {slot.executionMode === 'provider' && slot.providerLabel && (
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 truncate max-w-[140px]">
                        ⚡ {slot.providerLabel}
                      </span>
                    )}
                    {slot.twinName && (
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 truncate max-w-[160px]">
                        Twin · {slot.twinName}
                      </span>
                    )}
                    {slot.skillAlias && (
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 truncate max-w-[140px]">
                        Skill · {activeMeta?.anonymizeForReferee ? slot.skillAlias : slot.skillDisplayName || slot.skillAlias}
                      </span>
                    )}
                    {slot.isFromRoster && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        入库
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-1.5">
                    {renderSlotStatus(slot)}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRerollMetaphysics(slot.slotId);
                        }}
                        disabled={rerollingSlotId === slot.slotId}
                        title="保留 MBTI，重掷玄学命盘与羁绊"
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-violet-500/10 hover:bg-violet-500/25 border border-violet-500/25 text-[10px] text-violet-200 transition-colors disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-2.5 h-2.5 ${rerollingSlotId === slot.slotId ? 'animate-spin' : ''}`}
                        />
                        重掷
                      </button>
                      {ev ? (
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                            ev.verdict === 'RECOMMEND_PROMOTE'
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : ev.verdict === 'RECOMMEND_FIRE'
                                ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                                : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          }`}
                        >
                          {ev.passedCount}/{ev.totalCount}
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono text-slate-500">
                          T={slot.effectiveTemperature}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Fired History Collapsible */}
        {activeMeta && activeMeta.firedHistory.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-slate-800/70">
            <button
              onClick={() => setShowFired((v) => !v)}
              className="w-full flex items-center justify-between text-[11px] font-mono text-rose-400/90 hover:text-rose-300 mb-1.5"
            >
              <span className="inline-flex items-center gap-1">
                <Flame className="w-3 h-3" />
                裁员交接单 ({activeMeta.firedHistory.length})
              </span>
              <span className="text-[10px] text-slate-500">{showFired ? '收起' : '展开'}</span>
            </button>
            {showFired && (
              <div className="space-y-1.5">
                {activeMeta.firedHistory.map((rec, idx) => (
                  <div
                    key={`${rec.handoffFile}-${idx}`}
                    className="rounded border border-rose-900/50 bg-rose-950/20 px-2 py-1.5 text-[10px]"
                  >
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className="font-mono text-rose-300 truncate">{rec.codename}</span>
                      <span
                        className={`shrink-0 font-mono ${
                          rec.handoffReady ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {rec.handoffReady ? '已落盘' : '待交接'}
                      </span>
                    </div>
                    <div className="text-slate-400 line-clamp-2 mb-1">{rec.reason}</div>
                    {!rec.handoffReady && handoffCommands[rec.handoffFile] && (
                      <button
                        onClick={() => onCopyText(handoffCommands[rec.handoffFile], '裁员交接指令')}
                        className="text-[10px] text-amber-300 hover:underline font-mono"
                      >
                        复制交接派工指令 →
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom: SSR Roster */}
      <div className="p-3 bg-[#0B101B] max-h-52 flex flex-col">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-amber-300/90">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            <span>SSR 金牌员工库</span>
            <span className="text-slate-500">({roster.length})</span>
            <button
              onClick={() => void scanSkills('POST')}
              title="重新扫描 roster/skills/"
              className="inline-flex items-center gap-1 text-[9px] font-mono normal-case px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-300 border border-sky-500/30 hover:bg-sky-500/20"
            >
              <RefreshCw className={`w-2.5 h-2.5 ${skillScanning ? 'animate-spin' : ''}`} />
              Skill 员工 {skillCount}
            </button>
          </div>
          <button
            onClick={onOpenImportRoster}
            title="导入 SSR JSON 员工卡"
            className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-400 hover:text-amber-300 px-1.5 py-0.5 rounded border border-slate-700/80 hover:border-amber-500/40 transition-colors"
          >
            <Upload className="w-2.5 h-2.5" /> 导入
          </button>
        </div>

        <div className="space-y-1 overflow-y-auto pr-0.5">
          {roster.length === 0 ? (
            <div className="text-[11px] text-slate-500 py-2 text-center border border-dashed border-slate-800 rounded-md">
              采纳获胜方案后，员工将升星入库
            </div>
          ) : (
            roster.map((emp) => (
              <button
                key={emp.id}
                onClick={() => onInspectEmployee(emp)}
                className="w-full text-left px-2.5 py-1.5 rounded-md border border-slate-800/80 bg-slate-900/60 hover:border-amber-500/40 hover:bg-amber-950/15 transition-colors"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-mono text-amber-200 truncate">{emp.codename}</span>
                  <span className="text-[10px] font-mono text-amber-400 shrink-0">
                    {'★'.repeat(emp.stars)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 mt-0.5">
                  <span>{emp.wins} 胜 · {emp.memories.length} 记忆</span>
                  {emp.modelTier === 'strong' && (
                    <span className="text-purple-300 bg-purple-500/15 px-1 rounded">STRONG</span>
                  )}
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </aside>
  );
}
