'use client';

import {
  Check,
  CheckCircle2,
  ClipboardCopy,
  FlaskConical,
  Loader2,
  PlayCircle,
  RefreshCw,
  ShieldAlert,
  Sprout,
  Trophy,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { GardenerRetroReport } from '@/lib/gardener-retro';
import type { ArenaBenchmarkCase, ArenaRunRecord } from '@/lib/types';

interface ArenaModalProps {
  open: boolean;
  onClose: () => void;
  onLaunchCase: (caseDef: ArenaBenchmarkCase) => Promise<void> | void;
  onSelectTwin?: (twinId: string) => void;
}

function resolveLeaderboardTwinId(row: ArenaRunRecord): string | null {
  if (row.twinId && row.twinId.trim()) return row.twinId.trim();
  const match = row.agentAlias.match(/\((demo_[a-zA-Z0-9_-]+|twin_[a-zA-Z0-9_-]+)\)\s*$/);
  return match ? match[1] : null;
}

export function ArenaModal({ open, onClose, onLaunchCase, onSelectTwin }: ArenaModalProps) {
  const [cases, setCases] = useState<ArenaBenchmarkCase[]>([]);
  const [leaderboard, setLeaderboard] = useState<ArenaRunRecord[]>([]);
  const [retro, setRetro] = useState<GardenerRetroReport | null>(null);
  const [retroLoading, setRetroLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'cases' | 'leaderboard' | 'retro'>('cases');
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadArena = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/arena', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '读取 Arena 数据失败');
      const loadedCases = Array.isArray(data.cases) ? (data.cases as ArenaBenchmarkCase[]) : [];
      setCases(loadedCases);
      setLeaderboard(Array.isArray(data.leaderboard) ? (data.leaderboard as ArenaRunRecord[]) : []);
      setSelectedCaseId((prev) => prev ?? loadedCases[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载 Arena 失败');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadRetro = useCallback(async () => {
    setRetroLoading(true);
    try {
      const res = await fetch('/api/retro?maxRules=5', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok) setRetro(data as GardenerRetroReport);
    } catch {
      // ignore
    } finally {
      setRetroLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void loadArena();
      void loadRetro();
    }
  }, [open, loadArena, loadRetro]);

  if (!open) return null;

  const activeCase = cases.find((c) => c.id === selectedCaseId) ?? cases[0] ?? null;

  const handleLaunch = async (caseDef: ArenaBenchmarkCase) => {
    setLaunchingId(caseDef.id);
    try {
      await onLaunchCase(caseDef);
      onClose();
    } finally {
      setLaunchingId(null);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // fallback ignored
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl max-h-[86vh] flex flex-col rounded-xl border border-slate-700/90 bg-[#0D131F] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between bg-[#0A0F18]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-400/35 flex items-center justify-center">
              <Trophy className="w-4 h-4 text-amber-300" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Public Benchmark Arena & Gardener Retro
              </h2>
              <p className="text-[11px] text-slate-400">
                可复现盲测基准 · 本地 SSR 排行榜 · 一键园丁复盘提炼规则
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-800 bg-slate-900/70 p-0.5 text-[11px] font-mono">
              <button
                onClick={() => setActiveTab('cases')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  activeTab === 'cases'
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                基准用例 ({cases.length})
              </button>
              <button
                onClick={() => setActiveTab('leaderboard')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  activeTab === 'leaderboard'
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                本地榜单 ({leaderboard.length})
              </button>
              <button
                onClick={() => setActiveTab('retro')}
                className={`px-2.5 py-1 rounded-md transition-colors inline-flex items-center gap-1 ${
                  activeTab === 'retro'
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sprout className="w-3 h-3" />
                园丁复盘 ({retro?.candidates.length ?? 0})
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-200 hover:bg-slate-800/80"
              aria-label="关闭 Arena"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5">
          {loading && activeTab !== 'retro' ? (
            <div className="flex items-center justify-center gap-2 py-16 text-xs text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
              正在加载 Arena 基准与榜单…
            </div>
          ) : error && activeTab !== 'retro' ? (
            <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-4 text-xs text-rose-200">
              {error}
            </div>
          ) : activeTab === 'cases' ? (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* Left list */}
              <div className="md:col-span-4 space-y-2">
                {cases.length === 0 ? (
                  <div className="text-xs text-slate-500 border border-dashed border-slate-800 rounded-lg p-4 text-center">
                    arena/cases/ 中暂无基准用例
                  </div>
                ) : (
                  cases.map((c) => {
                    const selected = activeCase?.id === c.id;
                    const binaryCount = c.rubricChecks.filter((r) => r.checkType !== 'red_herring').length;
                    const rhCount = c.redHerringIds.length;
                    return (
                      <button
                        key={c.id}
                        onClick={() => setSelectedCaseId(c.id)}
                        className={`w-full text-left p-3 rounded-lg border transition-all ${
                          selected
                            ? 'bg-[#152033] border-sky-500/45'
                            : 'bg-slate-900/50 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-mono text-[10px] text-sky-300">{c.id}</span>
                          <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            {c.difficulty}
                          </span>
                        </div>
                        <div className="text-xs font-medium text-slate-100 line-clamp-2 mb-1.5">
                          {c.title}
                        </div>
                        <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400">
                          <span>{binaryCount} 检查项</span>
                          <span>·</span>
                          <span>{rhCount} 干扰陷阱</span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Right detail */}
              <div className="md:col-span-8">
                {activeCase && (
                  <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <FlaskConical className="w-4 h-4 text-sky-400" />
                          <h3 className="text-sm font-semibold text-slate-100">{activeCase.title}</h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-slate-400">
                          <span>v{activeCase.version}</span>
                          <span>·</span>
                          <span>领域: {activeCase.domain}</span>
                          <span>·</span>
                          <span>基线通过率: {Math.round(activeCase.baselinePassRate * 100)}%</span>
                        </div>
                      </div>

                      <button
                        onClick={() => void handleLaunch(activeCase)}
                        disabled={launchingId === activeCase.id}
                        className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-medium text-emerald-200 transition-colors disabled:opacity-50"
                      >
                        {launchingId === activeCase.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <PlayCircle className="w-3.5 h-3.5" />
                        )}
                        以此用例发起盲测
                      </button>
                    </div>

                    <div className="rounded-lg border border-slate-800 bg-[#0B101A] p-3 text-xs text-slate-300 whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
                      {activeCase.briefText}
                    </div>

                    <div>
                      <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-2">
                        评分 Rubric 与红鲱鱼陷阱
                      </div>
                      <div className="space-y-1.5">
                        {activeCase.rubricChecks.map((chk) => {
                          const isTrap = chk.checkType === 'red_herring';
                          return (
                            <div
                              key={chk.id}
                              className={`flex items-start gap-2 rounded-md border px-2.5 py-2 text-xs ${
                                isTrap
                                  ? 'border-rose-500/25 bg-rose-950/15 text-rose-200/90'
                                  : 'border-slate-800 bg-slate-900/60 text-slate-300'
                              }`}
                            >
                              {isTrap ? (
                                <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                              )}
                              <div className="min-w-0">
                                <span className="font-mono text-[10px] mr-1.5 opacity-80">
                                  [{chk.id}]
                                </span>
                                {chk.criterion}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === 'leaderboard' ? (
            <div className="space-y-3">
              {leaderboard.length === 0 ? (
                <div className="text-xs text-slate-500 border border-dashed border-slate-800 rounded-lg py-14 text-center">
                  本地尚无盲测记录（结果将保存在 gitignored 的 arena/results.local.json 中）
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-900/80 text-[10px] font-mono uppercase text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">Agent / 模型</th>
                        <th className="px-3 py-2">用例</th>
                        <th className="px-3 py-2">通过</th>
                        <th className="px-3 py-2">误报</th>
                        <th className="px-3 py-2">净增益</th>
                        <th className="px-3 py-2">哈希指纹</th>
                        {onSelectTwin && <th className="px-3 py-2 text-right">操作</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {leaderboard.map((row, idx) => {
                        const rowTwinId = resolveLeaderboardTwinId(row);
                        return (
                          <tr key={row.runId} className="hover:bg-slate-800/30">
                            <td className="px-3 py-2 font-mono text-amber-300">{idx + 1}</td>
                            <td className="px-3 py-2">
                              <div className="font-medium text-slate-200">{row.agentAlias}</div>
                              {row.modelLabel && (
                                <div className="text-[10px] font-mono text-slate-500">{row.modelLabel}</div>
                              )}
                            </td>
                            <td className="px-3 py-2 font-mono text-sky-300">{row.caseId}</td>
                            <td className="px-3 py-2 font-mono text-emerald-300">
                              {row.passedCount}/{row.totalChecks}
                            </td>
                            <td className="px-3 py-2 font-mono text-rose-300">
                              {row.falsePositiveCount}
                            </td>
                            <td className="px-3 py-2 font-mono text-slate-200">
                              {row.netGainVsBaseline >= 0 ? '+' : ''}
                              {(row.netGainVsBaseline * 100).toFixed(1)}%
                            </td>
                            <td className="px-3 py-2 font-mono text-[10px] text-slate-500">
                              {row.resultHash.slice(0, 10)}…
                            </td>
                            {onSelectTwin && (
                              <td className="px-3 py-2 text-right">
                                {rowTwinId ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onSelectTwin(rowTwinId);
                                      onClose();
                                    }}
                                    className="px-2 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-[10px] font-medium text-emerald-200 whitespace-nowrap"
                                  >
                                    雇佣分身
                                  </button>
                                ) : (
                                  <span className="text-[10px] text-slate-600">—</span>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs text-slate-400 font-mono">
                  {retro
                    ? `已扫描 ${retro.scannedTasks} 个工作区 · ${retro.scannedHandoffs} 份裁员交接单 · ${retro.scannedFeedbackFiles} 份修订反馈`
                    : '扫描本地 handoffs/ 与 subtasks/*/feedback.json 提炼高频避坑规则'}
                </div>
                <div className="flex items-center gap-2">
                  {retro && retro.candidates.length > 0 && (
                    <button
                      onClick={() =>
                        void handleCopy(
                          'all',
                          retro.candidates.map((c) => `- ${c.rule}`).join('\n')
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[11px] font-mono text-emerald-200"
                    >
                      {copiedId === 'all' ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <ClipboardCopy className="w-3 h-3" />
                      )}
                      {copiedId === 'all' ? '已复制全部' : '复制全部规则'}
                    </button>
                  )}
                  <button
                    onClick={() => void loadRetro()}
                    disabled={retroLoading}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-mono text-slate-200 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${retroLoading ? 'animate-spin' : ''}`} />
                    重新扫描
                  </button>
                </div>
              </div>

              {retroLoading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                  正在聚合高频避坑与保留规则…
                </div>
              ) : !retro || retro.candidates.length === 0 ? (
                <div className="text-xs text-slate-500 border border-dashed border-slate-800 rounded-lg py-12 text-center">
                  本地工作区暂无可提炼的裁员交接单或修订反馈记录。
                </div>
              ) : (
                <div className="space-y-2">
                  {retro.candidates.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-slate-800 bg-slate-900/50 p-3 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                          <span
                            className={`px-1.5 py-0.5 rounded border ${
                              item.category === 'preserved_claim'
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : item.category === 'revision_feedback'
                                  ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                                  : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                            }`}
                          >
                            {item.category}
                          </span>
                          <span className="text-slate-400">频次 ×{item.frequency}</span>
                          <span className="text-slate-500 truncate max-w-md">
                            来源: {item.sources.join(', ')}
                          </span>
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed">{item.rule}</p>
                      </div>
                      <button
                        onClick={() => void handleCopy(item.id, `- ${item.rule}`)}
                        className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-mono text-slate-300"
                      >
                        {copiedId === item.id ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <ClipboardCopy className="w-3 h-3" />
                        )}
                        {copiedId === item.id ? '已复制' : '复制'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
