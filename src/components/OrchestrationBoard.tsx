'use client';

import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Flame,
  GitBranch,
  GitMerge,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type {
  OrchestrationPlan,
  PublicAgentTwinSummary,
  PublicProviderSummary,
  SubtaskFeedback,
  SubtaskNode,
  SubtaskStatus,
  TaskDetailResponse,
} from '@/lib/types';

interface OrchestrationBoardProps {
  task: TaskDetailResponse;
  providers: PublicProviderSummary[];
  twins?: PublicAgentTwinSummary[];
}

interface PlanSnapshotResponse {
  plan: OrchestrationPlan | null;
  outputs: Record<string, string>;
  summaries: Record<string, string>;
  handoffs: Record<string, string>;
  feedbacks: Record<string, SubtaskFeedback[]>;
  finalOutput: string | null;
}

const STATUS_STYLE: Record<SubtaskStatus, { label: string; cls: string }> = {
  queued: { label: 'QUEUED', cls: 'bg-slate-800 text-slate-300 border-slate-700' },
  working: { label: 'WORKING', cls: 'bg-sky-500/20 text-sky-300 border-sky-400/40' },
  review: { label: 'REVIEW', cls: 'bg-amber-500/20 text-amber-300 border-amber-400/40' },
  revise_requested: { label: 'REVISE', cls: 'bg-orange-500/20 text-orange-300 border-orange-400/40' },
  done: { label: 'DONE', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' },
  stale: { label: 'STALE', cls: 'bg-purple-500/20 text-purple-300 border-purple-400/40' },
  failed: { label: 'FAILED', cls: 'bg-rose-500/20 text-rose-300 border-rose-400/40' },
};

export function OrchestrationBoard({ task, providers, twins = [] }: OrchestrationBoardProps) {
  const [snapshot, setSnapshot] = useState<PlanSnapshotResponse>({
    plan: null,
    outputs: {},
    summaries: {},
    handoffs: {},
    feedbacks: {},
    finalOutput: null,
  });
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [showFinal, setShowFinal] = useState(false);

  const taskId = task.meta.id;

  const fetchPlan = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/tasks/${encodeURIComponent(taskId)}/plan`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '加载 DAG 失败');
      setSnapshot({
        plan: data.plan ?? null,
        outputs: data.outputs ?? {},
        summaries: data.summaries ?? {},
        handoffs: data.handoffs ?? {},
        feedbacks: data.feedbacks ?? {},
        finalOutput: data.finalOutput ?? null,
      });
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '加载 DAG 失败');
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    void fetchPlan();
    setPreviewId(null);
    setShowFinal(false);
  }, [fetchPlan]);

  const handleGeneratePlan = async () => {
    setBusyKey('generate');
    setNotice(null);
    try {
      const res = await fetch(`/api/tasks/${encodeURIComponent(taskId)}/plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '生成 DAG 计划失败');
      await fetchPlan();
      setNotice(`已生成 DAG 计划（来源：${data.source ?? 'local'}）`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '生成 DAG 计划失败');
    } finally {
      setBusyKey(null);
    }
  };

  const handleOrchestrate = async (action: 'tick' | 'synthesize') => {
    setBusyKey(action);
    setNotice(null);
    try {
      const res = await fetch(`/api/tasks/${encodeURIComponent(taskId)}/orchestrate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '编排执行失败');
      await fetchPlan();
      if (action === 'synthesize') {
        setShowFinal(true);
        setNotice('已完成 Coordinator 最终融合（final_output.md）。');
      } else {
        setNotice(
          `Tick 完成：启动 ${(data.launchedIds ?? []).length} 个，待审 ${(data.completedIds ?? []).length} 个，失败 ${(data.failedIds ?? []).length} 个。`
        );
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '编排执行失败');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSubtaskAction = async (
    node: SubtaskNode,
    action: 'run' | 'approve' | 'revise' | 'fire' | 'rerun_stale' | 'assign_twin',
    extra?: Record<string, unknown>
  ) => {
    setBusyKey(`${node.id}:${action}`);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/tasks/${encodeURIComponent(taskId)}/subtasks/${encodeURIComponent(node.id)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, ...extra }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `操作 ${action} 失败`);
      if (action === 'revise' || action === 'fire') {
        setFeedbackDrafts((prev) => ({ ...prev, [node.id]: '' }));
      }
      await fetchPlan();
      const staleNote =
        Array.isArray(data.staleMarked) && data.staleMarked.length > 0
          ? `（下游已标记 stale：${data.staleMarked.join(', ')}）`
          : '';
      setNotice(`子任务 ${node.id} 已执行 ${action}${staleNote}`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '子任务操作失败');
    } finally {
      setBusyKey(null);
    }
  };

  const handleAutoAssignTwins = async () => {
    if (!plan || twins.length === 0) return;
    setBusyKey('auto-assign');
    setNotice(null);
    let assigned = 0;
    try {
      for (const node of plan.subtasks) {
        if (node.twinId) continue;
        const targetMbti = node.suggestedMbti?.toUpperCase();
        const match =
          (targetMbti && twins.find((tw) => (tw.currentMbti ?? '').toUpperCase() === targetMbti)) ||
          twins[assigned % twins.length];
        if (!match) continue;
        const res = await fetch(
          `/api/tasks/${encodeURIComponent(taskId)}/subtasks/${encodeURIComponent(node.id)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'assign_twin', twinId: match.id }),
          }
        );
        if (res.ok) assigned += 1;
      }
      await fetchPlan();
      setNotice(`已自动为 ${assigned} 个子任务节点指派人才库数字分身。`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '自动指派分身失败');
    } finally {
      setBusyKey(null);
    }
  };

  const plan = snapshot.plan;
  const allDone = Boolean(plan && plan.subtasks.length > 0 && plan.subtasks.every((s) => s.status === 'done'));
  const previewNode = plan?.subtasks.find((s) => s.id === previewId) ?? null;

  return (
    <main className="flex-1 flex flex-col min-w-0 bg-[#0B0F17] overflow-hidden">
      {/* Top Bar */}
      <div className="px-4 py-3 border-b border-slate-800/90 bg-[#0E1420] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <GitBranch className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-sm font-semibold text-slate-100 truncate">
            Orca Coordinator DAG · {task.meta.title}
          </span>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            orchestrate
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchPlan()}
            disabled={loading}
            className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 flex items-center gap-1"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            刷新
          </button>
          <button
            type="button"
            onClick={() => void handleGeneratePlan()}
            disabled={busyKey !== null}
            className="px-3 py-1.5 rounded-md bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-xs font-medium text-sky-200 flex items-center gap-1.5 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {plan ? '重新拆解 DAG' : '生成 DAG 计划'}
          </button>
          {plan && (
            <>
              {twins.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleAutoAssignTwins()}
                  disabled={busyKey !== null}
                  className="px-2.5 py-1.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-xs text-emerald-200 flex items-center gap-1 disabled:opacity-50"
                >
                  按 MBTI 自动指派分身
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleOrchestrate('tick')}
                disabled={busyKey !== null}
                className="px-3 py-1.5 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-xs font-semibold text-amber-200 flex items-center gap-1.5 disabled:opacity-50"
              >
                {busyKey === 'tick' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                Tick 调度就绪节点
              </button>
              <button
                type="button"
                onClick={() => void handleOrchestrate('synthesize')}
                disabled={busyKey !== null}
                className={`px-3 py-1.5 rounded-md border text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 ${
                  allDone
                    ? 'bg-emerald-500/25 hover:bg-emerald-500/35 border-emerald-400/60 text-emerald-100'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
                }`}
              >
                <GitMerge className="w-3.5 h-3.5" />
                Synthesize Final
              </button>
            </>
          )}
        </div>
      </div>

      {notice && (
        <div className="px-4 py-2 bg-slate-900/90 border-b border-slate-800 text-xs text-sky-200 flex items-center justify-between">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-slate-400 hover:text-slate-200"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {!plan ? (
          <div className="rounded-xl border border-dashed border-slate-700/90 bg-[#111827] p-8 text-center space-y-3">
            <GitBranch className="w-8 h-8 text-emerald-400 mx-auto" />
            <div className="text-sm font-semibold text-slate-100">尚未生成 Orca DAG 编排计划</div>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              点击上方「生成 DAG 计划」，Coordinator 将根据 brief.md 拆解无环子任务图与二元验收清单（最多 12 个节点）。
            </p>
          </div>
        ) : (
          <>
            {plan.coordinatorNotes && (
              <div className="rounded-lg border border-slate-800 bg-[#111827] px-3.5 py-2.5 text-xs text-slate-300">
                <span className="font-mono text-emerald-300 mr-2">[Coordinator]</span>
                {plan.coordinatorNotes}
              </div>
            )}

            {showFinal && snapshot.finalOutput && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/15 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-200">
                    final_output.md（Coordinator 最终融合交付）
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowFinal(false)}
                    className="text-xs text-slate-400 hover:text-slate-200"
                  >
                    收起
                  </button>
                </div>
                <pre className="whitespace-pre-wrap text-xs text-slate-200 font-sans leading-relaxed max-h-80 overflow-y-auto">
                  {snapshot.finalOutput}
                </pre>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {plan.subtasks.map((node) => {
                const st = STATUS_STYLE[node.status] ?? STATUS_STYLE.queued;
                const draft = feedbackDrafts[node.id] ?? '';
                const suggestFire = node.revisionCount >= (node.maxRevisions || 2);
                const hasOutput = Boolean(snapshot.outputs[node.id]);

                return (
                  <div
                    key={node.id}
                    className="rounded-xl border border-slate-800 bg-[#111827] p-3.5 flex flex-col gap-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-[11px] text-sky-300">{node.id}</span>
                          <span className="text-xs font-semibold text-slate-100">{node.title}</span>
                          <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded border ${st.cls}`}>
                            {st.label}
                          </span>
                          {node.suggestedMbti && (
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                              {node.suggestedMbti}
                            </span>
                          )}
                          {node.twinName && (
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-200 border border-emerald-400/40">
                              Twin · {node.twinName}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                          {node.objective}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewId(previewId === node.id ? null : node.id)}
                        className="p-1.5 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-300 shrink-0"
                        title="预览产出与交接记录"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Dependencies & counters */}
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-slate-400">
                      <span>deps:</span>
                      {node.dependsOn.length === 0 ? (
                        <span className="px-1.5 py-0.5 rounded bg-slate-800/70 text-slate-500">root</span>
                      ) : (
                        node.dependsOn.map((dep) => (
                          <span
                            key={dep}
                            className="px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-300 border border-sky-500/30"
                          >
                            {dep}
                          </span>
                        ))
                      )}
                      <span className="ml-auto text-slate-500">
                        attempt #{node.attempt} · rev {node.revisionCount}/{node.maxRevisions || 2}
                      </span>
                    </div>

                    {suggestFire && node.status !== 'done' && (
                      <div className="rounded-md bg-rose-950/30 border border-rose-500/30 px-2.5 py-1.5 text-[11px] text-rose-200 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        <span>修订次数已达上限，建议直接 Fire 换代理并生成交接单。</span>
                      </div>
                    )}

                    {node.lastError && (
                      <div className="rounded-md bg-rose-950/40 border border-rose-500/40 px-2.5 py-1.5 text-[11px] text-rose-200 font-mono">
                        {node.lastError}
                      </div>
                    )}

                    {/* Digital Twin Assignment */}
                    {twins.length > 0 && (
                      <div className="flex items-center gap-2 text-[10px]">
                        <span className="font-mono text-slate-400 shrink-0">指派分身:</span>
                        <select
                          value={node.twinId ?? ''}
                          onChange={(e) =>
                            void handleSubtaskAction(node, 'assign_twin', {
                              twinId: e.target.value,
                            })
                          }
                          disabled={busyKey !== null}
                          className="flex-1 min-w-0 rounded bg-[#090D14] border border-slate-800 px-2 py-1 text-[11px] text-slate-200 focus:outline-none focus:border-emerald-400"
                        >
                          <option value="">（默认使用通用执行器 / BYOM）</option>
                          {twins.map((tw) => (
                            <option key={tw.id} value={tw.id}>
                              {tw.name} · {tw.capabilityLevel}
                              {tw.currentMbti ? ` · ${tw.currentMbti}` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Inline feedback input */}
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) =>
                        setFeedbackDrafts((prev) => ({ ...prev, [node.id]: e.target.value }))
                      }
                      placeholder="输入修订意见（Revise）或裁员原因（Fire）…"
                      className="w-full rounded-md bg-[#090D14] border border-slate-800 px-2.5 py-1.5 text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                    />

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleSubtaskAction(node, 'run')}
                        disabled={busyKey !== null || (!node.twinId && providers.length === 0)}
                        className="px-2.5 py-1 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-[11px] text-sky-200 flex items-center gap-1 disabled:opacity-40"
                      >
                        <Play className="w-3 h-3" />
                        Run
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSubtaskAction(node, 'approve')}
                        disabled={busyKey !== null || (!hasOutput && node.status !== 'review')}
                        className="px-2.5 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-[11px] text-emerald-200 flex items-center gap-1 disabled:opacity-40"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleSubtaskAction(node, 'revise', {
                            comment: draft.trim() || '请根据验收标准补充细节并修正逻辑漏洞。',
                          })
                        }
                        disabled={busyKey !== null}
                        className="px-2.5 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-[11px] text-amber-200 flex items-center gap-1 disabled:opacity-40"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Revise
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleSubtaskAction(node, 'fire', {
                            reason: draft.trim() || '未满足子任务验收标准，换将重做。',
                          })
                        }
                        disabled={busyKey !== null}
                        className="px-2.5 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-[11px] text-rose-200 flex items-center gap-1 disabled:opacity-40"
                      >
                        <Flame className="w-3 h-3" />
                        Fire
                      </button>
                      {node.status === 'stale' && (
                        <button
                          type="button"
                          onClick={() => void handleSubtaskAction(node, 'rerun_stale')}
                          disabled={busyKey !== null}
                          className="px-2.5 py-1 rounded bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/40 text-[11px] text-purple-200 flex items-center gap-1 disabled:opacity-40"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Rerun Stale
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Output Preview Drawer */}
      {previewNode && (
        <div className="border-t border-slate-800 bg-[#0E1420] p-4 max-h-72 overflow-y-auto shrink-0 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">
              产出预览 · {previewNode.id}（{previewNode.title}）
            </span>
            <button
              type="button"
              onClick={() => setPreviewId(null)}
              className="text-slate-400 hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {snapshot.handoffs[previewNode.id] && (
            <div className="rounded bg-rose-950/20 border border-rose-500/30 p-2.5 text-[11px] text-rose-100 whitespace-pre-wrap">
              {snapshot.handoffs[previewNode.id]}
            </div>
          )}
          <pre className="whitespace-pre-wrap text-xs text-slate-200 font-sans leading-relaxed">
            {snapshot.outputs[previewNode.id] || '（该子任务尚未产出 output.md）'}
          </pre>
          {snapshot.summaries[previewNode.id] && (
            <div className="rounded bg-emerald-950/20 border border-emerald-500/30 p-2.5 text-[11px] text-emerald-100 whitespace-pre-wrap">
              <div className="font-mono text-[10px] text-emerald-300 mb-1">summary.md</div>
              {snapshot.summaries[previewNode.id]}
            </div>
          )}
        </div>
      )}
    </main>
  );
}
