'use client';

import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Flame,
  GitMerge,
  Scale,
  Sparkles,
  Star,
  XCircle,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import type { EngineStatus, TaskDetailResponse, TraitsDB } from '@/lib/types';

interface RightRefereePanelProps {
  task: TaskDetailResponse | null;
  engineStatus: EngineStatus | null;
  traits: TraitsDB | null;
  selectedSlotId: string | null;
  busyAction: string | null;
  onJudgeBridge: () => void;
  onJudgeByok: () => void;
  onPromote: (slotId: string) => void;
  onFireConfirm: (
    slotId: string,
    reason: string,
    useLocalFallback: boolean,
    replacementMbti?: string
  ) => void;
  onCopyText: (text: string, label: string) => void;
  onSynthesize?: () => void;
}

export function RightRefereePanel({
  task,
  engineStatus,
  traits,
  selectedSlotId,
  busyAction,
  onJudgeBridge,
  onJudgeByok,
  onPromote,
  onFireConfirm,
  onCopyText,
  onSynthesize,
}: RightRefereePanelProps) {
  const [fireModalOpen, setFireModalOpen] = useState(false);
  const [fireReason, setFireReason] = useState('');
  const [replacementMbti, setReplacementMbti] = useState('');
  const [useLocalFallback, setUseLocalFallback] = useState(false);
  const [copiedJudge, setCopiedJudge] = useState(false);

  const selectedSlot = task?.meta.slots.find((s) => s.slotId === selectedSlotId) ?? null;
  const evaluation = task?.report?.evaluations.find((e) => e.slotId === selectedSlotId) ?? null;
  const completedCount = task ? Object.keys(task.slotOutputs).length : 0;
  const directSynth = task?.report?.recommendedAction === 'synthesize_directly';

  const submitFire = () => {
    if (!selectedSlot) return;
    onFireConfirm(
      selectedSlot.slotId,
      fireReason.trim() || '未通过客观裁判验收标准，触发盲盒重抽。',
      useLocalFallback,
      replacementMbti || undefined
    );
    setFireModalOpen(false);
    setFireReason('');
    setReplacementMbti('');
    setUseLocalFallback(false);
  };

  return (
    <aside className="w-[348px] shrink-0 flex flex-col border-l border-slate-800/90 bg-[#0E1420] overflow-hidden">
      {/* Header */}
      <div className="p-3.5 border-b border-slate-800/80 shrink-0">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-purple-300">
            <Scale className="w-3.5 h-3.5" />
            <span>客观裁判 · 验收台</span>
          </div>
          {evaluation && (
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                evaluation.verdict === 'RECOMMEND_PROMOTE'
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : evaluation.verdict === 'RECOMMEND_FIRE'
                    ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
              }`}
            >
              {evaluation.verdict === 'RECOMMEND_PROMOTE'
                ? '建议升星'
                : evaluation.verdict === 'RECOMMEND_FIRE'
                  ? '建议裁员'
                  : '待权衡'}
            </span>
          )}
        </div>

        {/* Judge Dispatch Buttons */}
        <div className="flex flex-col gap-1.5">
          <button
            onClick={() => {
              onJudgeBridge();
              setCopiedJudge(true);
              window.setTimeout(() => setCopiedJudge(false), 1800);
            }}
            disabled={!task || completedCount === 0 || busyAction === 'judge-bridge'}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/35 text-xs font-medium text-purple-200 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {copiedJudge ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-300" />
                已生成并复制裁判指令
              </>
            ) : (
              <>
                <ClipboardCopy className="w-3.5 h-3.5" />
                复制通用裁判打分指令
              </>
            )}
          </button>

          {engineStatus?.hasByok && (
            <button
              onClick={onJudgeByok}
              disabled={!task || completedCount === 0 || busyAction === 'judge-byok'}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-purple-500/30 text-xs text-purple-200 transition-colors disabled:opacity-40"
            >
              <Zap className="w-3.5 h-3.5 text-purple-300" />
              {busyAction === 'judge-byok' ? '裁判盲审中…' : 'BYOK 自动盲审'}
            </button>
          )}
        </div>

        {task?.reportError && (
          <div className="mt-2 rounded bg-rose-950/40 border border-rose-500/40 px-2.5 py-1.5 text-[11px] text-rose-300">
            referee_report.json 解析失败：{task.reportError}
          </div>
        )}
      </div>

      {/* Scrollable Rubric & Findings */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {!task ? (
          <div className="text-xs text-slate-500 text-center py-8">未选中任务</div>
        ) : (
          <>
            {/* Rubric Checklist */}
            <div>
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-2">
                <span>硬性验收清单 (Rubric)</span>
                {evaluation && (
                  <span className="text-slate-300">
                    通过 {evaluation.passedCount}/{evaluation.totalCount}
                  </span>
                )}
              </div>

              <div className="space-y-2">
                {task.meta.rubric.map((item) => {
                  const check = evaluation?.checks.find((c) => c.rubricId === item.id);
                  return (
                    <div
                      key={item.id}
                      className={`rounded-lg border p-2.5 transition-colors ${
                        check
                          ? check.pass
                            ? 'bg-emerald-950/20 border-emerald-500/35'
                            : 'bg-rose-950/20 border-rose-500/35'
                          : 'bg-slate-900/60 border-slate-800/80'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        {check ? (
                          check.pass ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                          )
                        ) : (
                          <span className="w-4 h-4 rounded-full border border-slate-600 shrink-0 mt-0.5 flex items-center justify-center text-[9px] font-mono text-slate-400">
                            ·
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <span className="font-mono text-[11px] font-semibold text-slate-200">
                              {item.id}
                            </span>
                            <span className="text-[9px] font-mono px-1 rounded bg-slate-800 text-slate-400 uppercase">
                              {item.weight}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed text-slate-300">{item.criterion}</p>
                          {check?.note && (
                            <p
                              className={`mt-1.5 text-[11px] leading-snug ${
                                check.pass ? 'text-emerald-300/90' : 'text-rose-300/90'
                              }`}
                            >
                              {check.note}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Standout Insight */}
            {evaluation?.standoutInsight && (
              <div className="rounded-lg border border-amber-500/35 bg-amber-950/20 p-3">
                <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-amber-300 mb-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  独家亮点洞察
                </div>
                <p className="text-xs leading-relaxed text-amber-100/90">
                  {evaluation.standoutInsight}
                </p>
              </div>
            )}

            {/* Fatal Flaws */}
            {evaluation && evaluation.fatalFlaws.length > 0 && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-950/25 p-3">
                <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-rose-300 mb-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  致命硬伤 ({evaluation.fatalFlaws.length})
                </div>
                <ul className="space-y-1 text-xs text-rose-200/90">
                  {evaluation.fatalFlaws.map((flaw, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="text-rose-400">•</span>
                      <span>{flaw}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Report Quick Hint */}
            {!task.report && task.dispatchCommands.judge && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/40 p-2.5 text-[11px] text-slate-400">
                <div className="mb-1 text-slate-300 font-mono">App-Bridge 裁判落盘路径：</div>
                <code className="block text-[10px] font-mono text-purple-300 break-all mb-2">
                  workspaces/{task.meta.id}/referee_report.json
                </code>
                <button
                  onClick={() => onCopyText(task.dispatchCommands.judge ?? '', '通用裁判打分指令')}
                  className="text-[11px] font-mono text-sky-300 hover:underline"
                >
                  一键复制当前指令 →
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Sticky Bottom Decision Gate */}
      <div className="shrink-0 p-3.5 border-t border-slate-800/90 bg-[#0B101B] space-y-2.5">
        <div className="flex items-center justify-between text-[11px] font-mono">
          <span className="text-slate-400">决策门对象</span>
          <span className="text-sky-300 truncate max-w-[200px]">
            {selectedSlot ? `${selectedSlot.slotId} · ${selectedSlot.codename}` : '未选中工位'}
          </span>
        </div>

        {/* Inline Fire Confirm Panel */}
        {fireModalOpen && selectedSlot && (
          <div className="rounded-lg border border-rose-500/45 bg-rose-950/30 p-3 space-y-2">
            <div className="text-xs font-semibold text-rose-200 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-rose-400" />
              填写裁员原因（将浓缩为 3 句话交接单）
            </div>
            <textarea
              value={fireReason}
              onChange={(e) => setFireReason(e.target.value)}
              rows={2}
              placeholder="例如：未通过 R1，方案需要付费买量超出 0 元预算约束…"
              className="w-full rounded bg-[#090D14] border border-rose-900/60 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-400"
            />
            <div>
              <label className="block text-[10px] font-mono text-slate-400 mb-1">
                继任者 MBTI（玄学命盘仍盲盒抽取）
              </label>
              <select
                value={replacementMbti}
                onChange={(e) => setReplacementMbti(e.target.value)}
                className="w-full rounded bg-[#090D14] border border-rose-900/60 px-2 py-1.5 text-[11px] font-mono text-sky-300 focus:outline-none focus:border-rose-400"
              >
                <option value="">🎲 自动随机（避开前任与同事）</option>
                {traits &&
                  Object.entries(traits.mbti).map(([code, t]) => (
                    <option key={code} value={code}>
                      {code} · {t.name} ({t.dominantFunctions})
                    </option>
                  ))}
              </select>
            </div>
            {!engineStatus?.hasByok && (
              <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useLocalFallback}
                  onChange={(e) => setUseLocalFallback(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-900"
                />
                同时生成本地兜底交接单（不等外部 Agent 回写）
              </label>
            )}
            <div className="flex items-center gap-2">
              <button
                onClick={submitFire}
                disabled={busyAction === 'fire'}
                className="flex-1 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white transition-colors"
              >
                确认裁员并重抽
              </button>
              <button
                onClick={() => setFireModalOpen(false)}
                className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
              >
                取消
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2">
          {directSynth && (
            <>
              <button
                onClick={() => onSynthesize?.()}
                className="w-full py-2.5 px-3 rounded-lg bg-gradient-to-r from-emerald-500/30 to-teal-500/25 hover:from-emerald-500/40 hover:to-teal-500/35 border border-emerald-400/60 text-emerald-100 font-semibold text-sm flex items-center justify-center gap-2 transition-all shadow-sm shadow-emerald-950/40"
              >
                <GitMerge className="w-4 h-4 text-emerald-300" />
                全员达标 · 直接融合
              </button>
              <p className="text-[10px] text-emerald-300/80 leading-snug -mt-1">
                裁判判定全员通过硬性 Rubric，免裁门生效。
              </p>
            </>
          )}
          <button
            onClick={() => selectedSlot && onPromote(selectedSlot.slotId)}
            disabled={
              !selectedSlot ||
              !task?.slotOutputs[selectedSlot.slotId] ||
              busyAction === 'promote'
            }
            className="w-full py-2.5 px-3 rounded-lg bg-gradient-to-r from-amber-500/25 to-yellow-500/20 hover:from-amber-500/35 hover:to-yellow-500/30 border border-amber-400/50 text-amber-200 font-semibold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-sm shadow-amber-950/40"
          >
            <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
            {busyAction === 'promote' ? '升星入库中…' : '采纳并升星'}
          </button>

          <button
            onClick={() => setFireModalOpen((v) => !v)}
            disabled={!selectedSlot || busyAction === 'fire'}
            className={
              directSynth
                ? 'w-full py-1.5 px-3 rounded-lg bg-transparent hover:bg-slate-800/60 border border-slate-600/60 text-slate-400 text-xs flex items-center justify-center gap-1.5 transition-all disabled:opacity-40 disabled:cursor-not-allowed'
                : 'w-full py-2.5 px-3 rounded-lg bg-gradient-to-r from-rose-600/25 to-red-600/20 hover:from-rose-600/35 hover:to-red-600/30 border border-rose-500/50 text-rose-200 font-semibold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-40 disabled:cursor-not-allowed'
            }
          >
            <Flame className={directSynth ? 'w-3.5 h-3.5 text-slate-500' : 'w-4 h-4 text-rose-400'} />
            {busyAction === 'fire' ? '裁员重抽中…' : directSynth ? '手动裁员重抽（不推荐）' : '裁员并重抽'}
          </button>
        </div>
      </div>
    </aside>
  );
}
