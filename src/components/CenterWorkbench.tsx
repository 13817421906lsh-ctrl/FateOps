'use client';

import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  ClipboardCopy,
  FileCode2,
  FileText,
  Flame,
  GitCompare,
  Layers,
  PlayCircle,
  Radio,
  Save,
  Sparkles,
  User,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { OrchestrationBoard } from '@/components/OrchestrationBoard';
import { parseStructuredSections } from '@/lib/markdown-sections';
import type { EngineStatus, PublicAgentTwinSummary, PublicProviderSummary, TaskDetailResponse, TraitsDB } from '@/lib/types';

export type CenterTab = 'single' | 'diff' | 'brief' | 'dispatch' | 'final';

interface CenterWorkbenchProps {
  task: TaskDetailResponse | null;
  engineStatus: EngineStatus | null;
  providers: PublicProviderSummary[];
  twins?: PublicAgentTwinSummary[];
  traits: TraitsDB | null;
  selectedSlotId: string | null;
  activeTab: CenterTab;
  busyAction: string | null;
  onChangeTab: (tab: CenterTab) => void;
  onSelectSlot: (slotId: string) => void;
  onCopyText: (text: string, label: string) => void;
  onRunBridgeDispatch: () => void;
  onRunByokRace: () => void;
  onOpenRecruit: () => void;
  onDemoLoad: () => void;
  onUpdateSlotProvider: (slotId: string, providerId: string) => void;
  onPromoteMerged: (slotId: string, customContent: string) => Promise<void> | void;
}

const SECTION_META: Array<{
  key: 'conclusion' | 'evidence' | 'risks' | 'actions';
  title: string;
  accent: string;
}> = [
  { key: 'conclusion', title: '1. 核心结论', accent: 'text-sky-300 border-sky-500/30 bg-sky-500/5' },
  { key: 'evidence', title: '2. 支撑论据', accent: 'text-slate-200 border-slate-700/70 bg-slate-900/50' },
  { key: 'risks', title: '3. 最大风险', accent: 'text-rose-300 border-rose-500/30 bg-rose-500/5' },
  { key: 'actions', title: '4. 行动项', accent: 'text-emerald-300 border-emerald-500/30 bg-emerald-500/5' },
];

export function CenterWorkbench({
  task,
  engineStatus,
  providers,
  twins = [],
  traits,
  selectedSlotId,
  activeTab,
  busyAction,
  onChangeTab,
  onSelectSlot,
  onCopyText,
  onRunBridgeDispatch,
  onRunByokRace,
  onOpenRecruit,
  onDemoLoad,
  onUpdateSlotProvider,
  onPromoteMerged,
}: CenterWorkbenchProps) {
  const [selectedDispatchName, setSelectedDispatchName] = useState<string>('');
  const [justCopiedKey, setJustCopiedKey] = useState<string | null>(null);
  const [mergeMode, setMergeMode] = useState<boolean>(false);
  const [primarySlotId, setPrimarySlotId] = useState<string>('');
  const [sectionSources, setSectionSources] = useState<
    Record<'conclusion' | 'evidence' | 'risks' | 'actions', string>
  >({
    conclusion: '',
    evidence: '',
    risks: '',
    actions: '',
  });
  const [mergeDraft, setMergeDraft] = useState<string>('');

  const completedSlotList = useMemo(() => {
    if (!task) return [];
    return task.meta.slots.filter((s) => Boolean(task.slotOutputs[s.slotId]));
  }, [task]);

  const assembleMergeDraft = useCallback(
    (sources: Record<'conclusion' | 'evidence' | 'risks' | 'actions', string>) => {
      if (!task) return '';
      return SECTION_META.map((sec) => {
        const chosenId = sources[sec.key];
        const chosenSlot = task.meta.slots.find((s) => s.slotId === chosenId);
        const raw = chosenId ? task.slotOutputs[chosenId] ?? '' : '';
        const parsed = parseStructuredSections(raw);
        const body =
          parsed[sec.key] ||
          (sec.key === 'conclusion' ? parsed.rawFallback : '') ||
          '（该工位未提供本节内容）';
        const originLabel = chosenSlot
          ? `> 来源：\`${chosenSlot.slotId}\` · \`${chosenSlot.mbti}\``
          : '';
        return [`## ${sec.title}`, originLabel, '', body].filter(Boolean).join('\n');
      }).join('\n\n');
    },
    [task]
  );

  const recommendedSlotId = useMemo(() => {
    if (!task) return '';
    const promoteEv = task.report?.evaluations.find(
      (e) => e.verdict === 'RECOMMEND_PROMOTE' && Boolean(task.slotOutputs[e.slotId])
    );
    return promoteEv?.slotId ?? completedSlotList[0]?.slotId ?? '';
  }, [task, completedSlotList]);

  useEffect(() => {
    if (!task) {
      setMergeDraft('');
      setPrimarySlotId('');
      setMergeMode(false);
      return;
    }
    if (completedSlotList.length === 0) {
      setMergeDraft('');
      setPrimarySlotId('');
      setMergeMode(false);
      return;
    }
    const defaultId = recommendedSlotId || completedSlotList[0].slotId;
    const validIds = new Set(completedSlotList.map((s) => s.slotId));
    const nextPrimary = validIds.has(primarySlotId) ? primarySlotId : defaultId;
    const nextSources = {
      conclusion: validIds.has(sectionSources.conclusion) ? sectionSources.conclusion : defaultId,
      evidence: validIds.has(sectionSources.evidence) ? sectionSources.evidence : defaultId,
      risks: validIds.has(sectionSources.risks) ? sectionSources.risks : defaultId,
      actions: validIds.has(sectionSources.actions) ? sectionSources.actions : defaultId,
    };
    setPrimarySlotId(nextPrimary);
    setSectionSources(nextSources);
    setMergeDraft((prev) => (prev.trim().length > 0 ? prev : assembleMergeDraft(nextSources)));
    if (!task.finalMerged) {
      setMergeMode(true);
    }
    // Intentionally scoped to task identity / completion count / finalMerged transitions
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task?.meta.id, completedSlotList.length, task?.finalMerged]);

  const triggerCopy = (text: string, label: string, key: string) => {
    onCopyText(text, label);
    setJustCopiedKey(key);
    window.setTimeout(() => setJustCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const selectedSlot = useMemo(() => {
    if (!task) return null;
    return task.meta.slots.find((s) => s.slotId === selectedSlotId) ?? task.meta.slots[0] ?? null;
  }, [task, selectedSlotId]);

  const activeDispatch = useMemo(() => {
    if (!task || task.dispatchFiles.length === 0) return null;
    return (
      task.dispatchFiles.find((f) => f.filename === selectedDispatchName) ??
      task.dispatchFiles[0]
    );
  }, [task, selectedDispatchName]);

  if (!task) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center bg-[#0B0F17] text-slate-400 p-8">
        <Sparkles className="w-8 h-8 text-amber-400/60 mb-3" />
        <p className="text-sm">请在左侧选择任务工作区，或点击「新建任务」开始调度。</p>
      </main>
    );
  }

  if (task.meta.mode === 'orchestrate') {
    return <OrchestrationBoard task={task} providers={providers} twins={twins} />;
  }

  const totalSlots = task.meta.slots.length;
  const completedSlots = task.meta.slots.filter((s) => s.status === 'completed').length;
  const hasAllSlots = totalSlots > 0;
  const slotMarkdown = selectedSlot ? task.slotOutputs[selectedSlot.slotId] ?? '' : '';
  const slotSections = parseStructuredSections(slotMarkdown);

  const tabs: Array<{ id: CenterTab; label: string; icon: React.ReactNode; badge?: string }> = [
    { id: 'single', label: '单人视图', icon: <User className="w-3.5 h-3.5" /> },
    {
      id: 'diff',
      label: '赛马分歧 Diff',
      icon: <GitCompare className="w-3.5 h-3.5" />,
      badge: task.report ? `${task.report.divergenceMatrix.length}` : undefined,
    },
    {
      id: 'brief',
      label: '简报与交接单',
      icon: <FileText className="w-3.5 h-3.5" />,
      badge: task.handoffs.length > 0 ? `${task.handoffs.length}` : undefined,
    },
    {
      id: 'dispatch',
      label: '派工提示词',
      icon: <FileCode2 className="w-3.5 h-3.5" />,
      badge: task.dispatchFiles.length > 0 ? `${task.dispatchFiles.length}` : undefined,
    },
    {
      id: 'final',
      label: '最终采纳',
      icon: <Award className="w-3.5 h-3.5" />,
      badge: task.finalMerged ? '★' : undefined,
    },
  ];

  return (
    <main className="flex-1 min-w-0 flex flex-col bg-[#0B0F17] overflow-hidden">
      {/* Top Tab Bar */}
      <div className="flex items-center justify-between px-3 border-b border-slate-800/90 bg-[#0F1522] shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onChangeTab(tab.id)}
                className={`relative flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  active ? 'text-sky-300' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge && (
                  <span className="font-mono text-[10px] px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                    {tab.badge}
                  </span>
                )}
                {active && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-sky-400 rounded-t" />
                )}
              </button>
            );
          })}
        </div>
        <span className="hidden xl:inline-block font-mono text-[10px] text-slate-500 pl-2 truncate">
          {task.taskDir}
        </span>
      </div>

      {/* App-Bridge / Dual-Mode Dispatch Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-slate-800/80 bg-[#111827]/90 shrink-0">
        <div className="flex items-center gap-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-emerald-300">
            <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
            {hasAllSlots ? `已落盘 ${completedSlots}/${totalSlots}` : '待招募工位'}
          </span>
          <span className="text-slate-700">|</span>
          <span className="text-[11px] text-slate-400">
            派工包：<span className="font-mono text-slate-300">dispatch/ ({task.dispatchFiles.length})</span>
          </span>
          {task.meta.slots.some((s) => s.status === 'dispatched') && (
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
              监听 agents/ 中…
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!hasAllSlots ? (
            <button
              onClick={onOpenRecruit}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-xs font-medium text-amber-200 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              选 MBTI 并抽玄学盲盒
            </button>
          ) : (
            <>
              <button
                onClick={() => {
                  onRunBridgeDispatch();
                  triggerCopy(
                    completedSlots < totalSlots ? task.dispatchCommands.pendingSlots : task.dispatchCommands.allSlots,
                    '通用 Agent 派工指令',
                    'top-dispatch'
                  );
                }}
                disabled={busyAction === 'run-bridge'}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-xs font-medium text-sky-200 transition-colors disabled:opacity-50"
              >
                {justCopiedKey === 'top-dispatch' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                    已复制派工指令
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    一键复制通用 Agent 派工指令
                  </>
                )}
              </button>

              {engineStatus?.hasByok && (
                <button
                  onClick={onRunByokRace}
                  disabled={busyAction === 'run-byok'}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-medium text-emerald-200 transition-colors disabled:opacity-50"
                >
                  <Zap className="w-3.5 h-3.5" />
                  {busyAction === 'run-byok' ? '并发执行中…' : '一键自动并发跑'}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-4">
        {/* TAB 1: Single Slot View */}
        {activeTab === 'single' && (
          <div className="max-w-4xl mx-auto space-y-4">
            {!selectedSlot ? (
              <div className="rounded-xl border border-dashed border-slate-700/80 bg-[#111827]/70 p-8 text-center">
                <Sparkles className="w-7 h-7 text-amber-400 mx-auto mb-3" />
                <h3 className="text-base font-semibold text-slate-100 mb-1">
                  {task.meta.title}
                </h3>
                <p className="text-xs text-slate-400 max-w-lg mx-auto mb-5">
                  当前工作区已准备就绪。点击下方按钮为每个工位自主选择 MBTI（70% 骨架），系统自动盲盒抽取五行星/四维八字/血型（30% 扰动）并生成完整提示词到 <code className="text-sky-300 font-mono">dispatch/</code>，可一键复制给 Claude Code / Cursor / Codex / Gemini / ChatGPT / 任意 AI App 独立执行。
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    onClick={onOpenRecruit}
                    className="px-4 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-sm font-medium text-amber-200 transition-colors"
                  >
                    招募 {task.meta.slotCount} 名员工（选 MBTI + 抽玄学）
                  </button>
                  {task.meta.id === 'task_000_demo' && (
                    <button
                      onClick={onDemoLoad}
                      disabled={busyAction === 'demo-load'}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-sm font-medium text-emerald-200 transition-colors disabled:opacity-50"
                    >
                      <PlayCircle className="w-4 h-4" />
                      {busyAction === 'demo-load' ? '载入中…' : '载入演练回放'}
                    </button>
                  )}
                  <button
                    onClick={() => onChangeTab('brief')}
                    className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sm text-slate-200 transition-colors"
                  >
                    查看任务简报
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Employee Profile Header */}
                <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200">
                          {selectedSlot.slotId}
                        </span>
                        <span className="font-mono text-sm font-bold text-sky-300">
                          {selectedSlot.codename}
                        </span>
                        <span
                          className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                            selectedSlot.rarity === 'SSR'
                              ? 'bg-amber-500/20 text-amber-200 border-amber-400/50'
                              : selectedSlot.rarity === 'SR'
                                ? 'bg-purple-500/20 text-purple-200 border-purple-400/40'
                                : 'bg-slate-800 text-slate-400 border-slate-700'
                          }`}
                        >
                          {selectedSlot.rarity ?? 'R'}
                        </span>
                        <span className="font-mono text-xs text-amber-300">
                          {'★'.repeat(selectedSlot.stars)}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-400">
                        <span className="px-2 py-0.5 rounded bg-sky-500/10 text-sky-300 border border-sky-500/25">
                          70% 骨架：{selectedSlot.mbti} · {traits?.mbti[selectedSlot.mbti]?.name ?? ''} ({traits?.mbti[selectedSlot.mbti]?.dominantFunctions ?? ''})
                        </span>
                        <span className="px-2 py-0.5 rounded bg-violet-500/10 text-violet-200 border border-violet-500/25 font-mono text-[10px]">
                          ☉{(traits?.astrology.signs[selectedSlot.astrology?.sun]?.name ?? '').replace(/座$/, '')}{' '}
                          ☽{(traits?.astrology.signs[selectedSlot.astrology?.moon]?.name ?? '').replace(/座$/, '')}{' '}
                          ↑{(traits?.astrology.signs[selectedSlot.astrology?.rising]?.name ?? '').replace(/座$/, '')}{' '}
                          ☿{(traits?.astrology.signs[selectedSlot.astrology?.mercury]?.name ?? '').replace(/座$/, '')}{' '}
                          ♂{(traits?.astrology.signs[selectedSlot.astrology?.mars]?.name ?? '').replace(/座$/, '')}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-200 border border-amber-500/25">
                          {traits?.bazi.stems[selectedSlot.bazi?.stem]?.name ?? ''}·{traits?.bazi.branches[selectedSlot.bazi?.branch]?.name ?? ''}·{traits?.bazi.tenGods[selectedSlot.bazi?.tenGod]?.name ?? ''}·{traits?.bazi.strength[selectedSlot.bazi?.strength]?.name ?? ''}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-300 border border-rose-500/25">
                          {traits?.bloodType[selectedSlot.bloodType]?.name ?? `${selectedSlot.bloodType}型`} · {traits?.bloodType[selectedSlot.bloodType]?.perkName ?? ''}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                          T={selectedSlot.effectiveTemperature}
                        </span>
                      </div>
                      {selectedSlot.synergy && (
                        <div className="mt-2 rounded-md border border-amber-400/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                          <span className="font-mono font-bold mr-1.5">[{selectedSlot.synergy.rarity} 羁绊]</span>
                          <strong>{selectedSlot.synergy.title}</strong>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={selectedSlot.executionMode === 'provider' && selectedSlot.providerId ? selectedSlot.providerId : 'bridge'}
                        onChange={(e) => onUpdateSlotProvider(selectedSlot.slotId, e.target.value)}
                        title="切换该工位执行引擎（支持混编赛马）"
                        className="rounded-md bg-[#090D14] border border-emerald-500/35 px-2 py-1.5 text-[11px] font-mono text-emerald-200 focus:outline-none focus:border-emerald-400"
                      >
                        <option value="bridge">🔌 App-Bridge (免 Key)</option>
                        {providers.map((p) => (
                          <option key={p.id} value={p.id}>
                            ⚡ {p.name} ({p.model})
                          </option>
                        ))}
                      </select>

                      <button
                        onClick={() =>
                          triggerCopy(
                            task.dispatchCommands.bySlot[selectedSlot.slotId] ?? '',
                            `${selectedSlot.slotId} 通用派工指令`,
                            `slot-${selectedSlot.slotId}`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 transition-colors"
                      >
                        {justCopiedKey === `slot-${selectedSlot.slotId}` ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            已复制
                          </>
                        ) : (
                          <>
                            <ClipboardCopy className="w-3.5 h-3.5" />
                            复制本工位派工指令
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="mt-2.5 pt-2.5 border-t border-slate-800/80 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-mono text-slate-500">
                    <span>派工包：{selectedSlot.dispatchFile}</span>
                    <span>目标产出：{selectedSlot.outputFile}</span>
                    {selectedSlot.tokenUsage && (
                      <span>
                        Tokens: {selectedSlot.tokenUsage.prompt}→{selectedSlot.tokenUsage.completion}
                      </span>
                    )}
                  </div>
                </div>

                {/* Slot Output or Waiting State */}
                {!slotMarkdown ? (
                  <div className="rounded-xl border border-amber-500/25 bg-[#111827] p-6">
                    <div className="flex items-start gap-3">
                      <Radio className="w-5 h-5 text-amber-400 animate-pulse mt-0.5 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <h4 className="text-sm font-semibold text-amber-200 mb-1">
                          等待外部 Agent 将产出写入 <span className="font-mono">{selectedSlot.outputFile}</span>
                        </h4>
                        <p className="text-xs text-slate-400 mb-3">
                          支持 Claude Code / Cursor / Codex / Gemini / ChatGPT / 任意 AI App。后台每 3 秒自动扫描 <code className="font-mono text-slate-300">agents/</code> 目录，文件落盘后自动点亮刷新。
                        </p>
                        <div className="flex flex-wrap gap-2 mb-3">
                          <button
                            onClick={() =>
                              triggerCopy(
                                task.dispatchCommands.bySlot[selectedSlot.slotId] ?? '',
                                `${selectedSlot.slotId} 通用派工指令`,
                                'wait-copy'
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-xs font-medium text-sky-200"
                          >
                            <ClipboardCopy className="w-3.5 h-3.5" />
                            复制该工位通用派工指令
                          </button>
                          <button
                            onClick={() => {
                              setSelectedDispatchName(selectedSlot.dispatchFile.replace(/^dispatch\//, ''));
                              onChangeTab('dispatch');
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-300"
                          >
                            <FileCode2 className="w-3.5 h-3.5" />
                            预览完整提示词
                          </button>
                        </div>
                        <pre className="text-[11px] font-mono text-slate-300 bg-[#090D14] border border-slate-800 rounded-lg p-3 overflow-x-auto whitespace-pre-wrap">
                          {task.dispatchCommands.bySlot[selectedSlot.slotId]}
                        </pre>
                      </div>
                    </div>
                  </div>
                ) : slotSections.hasAllFour ? (
                  <div className="space-y-3">
                    {SECTION_META.map((sec) => (
                      <section
                        key={sec.key}
                        className={`rounded-xl border p-4 ${sec.accent}`}
                      >
                        <h3 className="text-xs font-mono font-semibold uppercase tracking-wider mb-2">
                          {sec.title}
                        </h3>
                        <div className="markdown-prose whitespace-pre-wrap">
                          {slotSections[sec.key] || '（空）'}
                        </div>
                      </section>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                    <div className="text-[11px] font-mono text-amber-300 mb-2">
                      提示：该输出未完全匹配 4 段式二级标题协议，展示原始 Markdown 内容。
                    </div>
                    <div className="markdown-prose whitespace-pre-wrap">{slotMarkdown}</div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 2: Racing Diff View */}
        {activeTab === 'diff' && (
          <div className="space-y-4">
            {/* Green Consensus Banner */}
            {task.report && task.report.consensusPoints.length > 0 && (
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/25 p-4">
                <div className="flex items-center gap-2 text-xs font-mono font-semibold text-emerald-300 uppercase tracking-wider mb-2">
                  <CheckCircle2 className="w-4 h-4" />
                  共识点 Consensus ({task.report.consensusPoints.length})
                </div>
                <ul className="space-y-1.5 text-sm text-emerald-100/90">
                  {task.report.consensusPoints.map((pt, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-emerald-400 font-mono text-xs mt-0.5">✓</span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Red Divergence Matrix */}
            {task.report && task.report.divergenceMatrix.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-mono font-semibold text-rose-300 uppercase tracking-wider">
                  <AlertTriangle className="w-4 h-4" />
                  核心分歧矩阵 Divergence ({task.report.divergenceMatrix.length})
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {task.report.divergenceMatrix.map((div, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-rose-500/35 bg-rose-950/20 p-3.5"
                    >
                      <div className="text-sm font-semibold text-rose-200 mb-2">
                        {div.dimension}
                      </div>
                      <div className="space-y-1.5 mb-2.5">
                        {Object.entries(div.positions).map(([slotId, pos]) => {
                          const s = task.meta.slots.find((item) => item.slotId === slotId);
                          return (
                            <div
                              key={slotId}
                              className="flex items-start gap-2 text-xs rounded bg-[#0B0F17]/70 border border-rose-900/40 px-2.5 py-1.5"
                            >
                              <span className="font-mono text-sky-300 shrink-0">
                                {slotId}{s ? `·${s.mbti}` : ''}
                              </span>
                              <span className="text-slate-200">{pos}</span>
                            </div>
                          );
                        })}
                      </div>
                      <div className="text-[11px] text-amber-300/90 flex items-start gap-1.5">
                        <span className="font-mono shrink-0">裁判注:</span>
                        <span>{div.refereeNote}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!task.report && (
              <div className="rounded-lg border border-slate-800 bg-[#111827]/70 px-4 py-3 text-xs text-slate-400 flex items-center justify-between gap-2">
                <span>尚未检测到 <code className="font-mono text-slate-300">referee_report.json</code>，下方仅展示工位结构化并排对照。</span>
                <span className="font-mono text-[11px] text-purple-300 shrink-0">可在右侧生成裁判打分指令 →</span>
              </div>
            )}

            {/* Side-by-side 4-Section Comparison Grid */}
            {task.meta.slots.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-400">
                请先招募工位后再使用赛马分歧 Diff 视图。
              </div>
            ) : (
              <div className="space-y-4">
                {SECTION_META.map((sec) => (
                  <div key={sec.key} className="rounded-xl border border-slate-800 bg-[#0F1522] overflow-hidden">
                    <div className="px-4 py-2 border-b border-slate-800 bg-[#141C2B] text-xs font-mono font-semibold text-slate-300">
                      {sec.title}
                    </div>
                    <div
                      className="grid divide-y lg:divide-y-0 lg:divide-x divide-slate-800"
                      style={{
                        gridTemplateColumns: `repeat(${Math.max(1, task.meta.slots.length)}, minmax(0, 1fr))`,
                      }}
                    >
                      {task.meta.slots.map((slot) => {
                        const raw = task.slotOutputs[slot.slotId] ?? '';
                        const parsed = parseStructuredSections(raw);
                        const ev = task.report?.evaluations.find((e) => e.slotId === slot.slotId);
                        const text = parsed[sec.key] || (raw ? (sec.key === 'conclusion' ? parsed.rawFallback : '（未分节）') : '');
                        return (
                          <div
                            key={slot.slotId}
                            onClick={() => onSelectSlot(slot.slotId)}
                            className={`p-3 cursor-pointer transition-colors ${
                              slot.slotId === selectedSlotId
                                ? 'bg-sky-950/15'
                                : 'hover:bg-slate-800/30'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 mb-2 pb-1.5 border-b border-slate-800/60">
                              <span className="font-mono text-[11px] font-semibold text-sky-300">
                                {slot.slotId} · {slot.mbti}
                              </span>
                              {ev && (
                                <span
                                  className={`font-mono text-[10px] px-1 rounded ${
                                    ev.verdict === 'RECOMMEND_PROMOTE'
                                      ? 'text-emerald-300 bg-emerald-500/15'
                                      : ev.verdict === 'RECOMMEND_FIRE'
                                        ? 'text-rose-300 bg-rose-500/15'
                                        : 'text-amber-300 bg-amber-500/15'
                                  }`}
                                >
                                  {ev.passedCount}/{ev.totalCount}
                                </span>
                              )}
                            </div>
                            {text ? (
                              <div className="text-xs leading-relaxed text-slate-300 whitespace-pre-wrap max-h-64 overflow-y-auto pr-1">
                                {text}
                              </div>
                            ) : (
                              <div className="text-xs text-slate-500 italic py-4">
                                等待 {slot.outputFile} 落盘…
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Brief & Handoffs */}
        {activeTab === 'brief' && (
          <div className="max-w-4xl mx-auto space-y-4">
            <section className="rounded-xl border border-slate-800 bg-[#111827] p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-sky-300">
                  brief.md（共享只读任务简报）
                </h3>
                {task.dispatchCommands.rubric && (
                  <button
                    onClick={() =>
                      triggerCopy(task.dispatchCommands.rubric ?? '', '通用 Rubric 精炼指令', 'rubric-cmd')
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-mono text-purple-300 hover:text-purple-200 px-2 py-1 rounded bg-purple-500/10 border border-purple-500/30"
                  >
                    <ClipboardCopy className="w-3 h-3" />
                    {justCopiedKey === 'rubric-cmd' ? '已复制' : '复制通用精炼 Rubric 指令'}
                  </button>
                )}
              </div>
              <pre className="text-xs leading-relaxed font-sans text-slate-200 whitespace-pre-wrap bg-[#090D14] border border-slate-800/80 rounded-lg p-4">
                {task.briefContent}
              </pre>
            </section>

            <section className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-mono font-semibold uppercase tracking-wider text-rose-300">
                <Flame className="w-4 h-4" />
                离职交接单 handoffs/ ({task.handoffs.length})
              </div>
              {task.handoffs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 bg-[#111827]/50 p-5 text-xs text-slate-500 text-center">
                  尚无裁员交接记录。当员工被裁员重抽时，交接单会自动落盘到这里并注入下一任提示词。
                </div>
              ) : (
                task.handoffs.map((h) => (
                  <div
                    key={h.filename}
                    className="rounded-xl border border-rose-500/35 bg-rose-950/20 p-4"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono text-rose-300 mb-2">
                      <span>{h.relativePath}</span>
                      <span className="text-slate-500">{new Date(h.updatedAt).toLocaleString()}</span>
                    </div>
                    <div className="text-sm leading-relaxed text-rose-100/90 whitespace-pre-wrap">
                      {h.content}
                    </div>
                  </div>
                ))
              )}

              {/* Pending handoff commands */}
              {task.meta.firedHistory
                .filter((r) => !r.handoffReady && task.dispatchCommands.handoffByFile[r.handoffFile])
                .map((r) => (
                  <div
                    key={r.handoffFile}
                    className="rounded-xl border border-amber-500/30 bg-amber-950/15 p-4 flex items-center justify-between gap-3"
                  >
                    <div className="text-xs text-amber-200">
                      <div className="font-mono font-semibold">{r.handoffFile} 待外部 Agent 写入</div>
                      <div className="text-slate-400 mt-0.5">{r.codename} — {r.reason}</div>
                    </div>
                    <button
                      onClick={() =>
                        triggerCopy(
                          task.dispatchCommands.handoffByFile[r.handoffFile],
                          '交接单 + 继任者派工指令',
                          `ho-${r.handoffFile}`
                        )
                      }
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-amber-500/20 border border-amber-400/40 text-xs text-amber-200"
                    >
                      <ClipboardCopy className="w-3.5 h-3.5" />
                      {justCopiedKey === `ho-${r.handoffFile}` ? '已复制' : '复制指令'}
                    </button>
                  </div>
                ))}
            </section>
          </div>
        )}

        {/* TAB 4: Dispatch Prompts Inspector */}
        {activeTab === 'dispatch' && (
          <div className="max-w-5xl mx-auto space-y-3">
            {task.dispatchFiles.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-400">
                <p className="mb-3">当前任务尚未生成 <code className="font-mono">dispatch/</code> 派工文件。</p>
                <button
                  onClick={onOpenRecruit}
                  className="px-4 py-2 rounded-lg bg-amber-500/20 border border-amber-400/40 text-xs font-medium text-amber-200"
                >
                  🎲 立即盲盒招募生成派工包
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {task.dispatchFiles.map((file) => {
                    const active = activeDispatch?.filename === file.filename;
                    return (
                      <button
                        key={file.filename}
                        onClick={() => setSelectedDispatchName(file.filename)}
                        className={`font-mono text-[11px] px-2.5 py-1.5 rounded-md border transition-colors ${
                          active
                            ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                            : 'bg-[#111827] border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {file.filename}
                      </button>
                    );
                  })}
                </div>

                {activeDispatch && (
                  <div className="rounded-xl border border-slate-800 bg-[#0F1522] overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-800 bg-[#141C2B]">
                      <div className="text-[11px] font-mono text-slate-300 truncate">
                        {activeDispatch.absolutePath}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() =>
                            triggerCopy(activeDispatch.content, '原始提示词内容', 'disp-raw')
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-200"
                        >
                          <ClipboardCopy className="w-3 h-3" />
                          {justCopiedKey === 'disp-raw' ? '已复制' : '复制全文'}
                        </button>
                        <button
                          onClick={() => {
                            let cmd = task.dispatchCommands.allSlots;
                            if (activeDispatch.category === 'slot') {
                              const match = task.meta.slots.find((s) =>
                                activeDispatch.filename.startsWith(`${s.slotId}_`)
                              );
                              if (match && task.dispatchCommands.bySlot[match.slotId]) {
                                cmd = task.dispatchCommands.bySlot[match.slotId];
                              }
                            } else if (activeDispatch.category === 'referee' && task.dispatchCommands.judge) {
                              cmd = task.dispatchCommands.judge;
                            } else if (activeDispatch.category === 'rubric' && task.dispatchCommands.rubric) {
                              cmd = task.dispatchCommands.rubric;
                            } else if (activeDispatch.category === 'promote' && task.dispatchCommands.promote) {
                              cmd = task.dispatchCommands.promote;
                            } else if (activeDispatch.category === 'handoff') {
                              const rec = task.meta.firedHistory.find(
                                (r) => r.handoffDispatchFile === activeDispatch.relativePath
                              );
                              if (rec && task.dispatchCommands.handoffByFile[rec.handoffFile]) {
                                cmd = task.dispatchCommands.handoffByFile[rec.handoffFile];
                              }
                            }
                            triggerCopy(cmd, '通用 Agent 派工指令', 'disp-cmd');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-[11px] text-sky-200"
                        >
                          <ClipboardCopy className="w-3 h-3" />
                          {justCopiedKey === 'disp-cmd' ? '已复制' : '复制派工指令'}
                        </button>
                      </div>
                    </div>
                    <pre className="p-4 text-[11px] leading-relaxed font-mono text-slate-300 whitespace-pre-wrap max-h-[65vh] overflow-y-auto">
                      {activeDispatch.content}
                    </pre>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 5: Final Merged */}
        {activeTab === 'final' && (
          <div className="max-w-4xl mx-auto space-y-4">
            {/* Mode Switch Header */}
            {completedSlotList.length > 0 && task.finalMerged && (
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-mono text-slate-400">
                  {mergeMode ? '多工位段落勾选融合编辑器' : '已保存的最终采纳方案 (final_merged.md)'}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!mergeMode && !mergeDraft.trim()) {
                      setMergeDraft(assembleMergeDraft(sectionSources));
                    }
                    setMergeMode((v) => !v);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 transition-colors"
                >
                  <Layers className="w-3.5 h-3.5 text-sky-300" />
                  {mergeMode ? '查看已采纳方案' : '多工位重新融合'}
                </button>
              </div>
            )}

            {/* Saved final_merged.md View */}
            {task.finalMerged && !mergeMode ? (
              <>
                <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-amber-300 uppercase tracking-wider mb-0.5">
                      final_merged.md · 最终采纳方案
                    </div>
                    <div className="text-xs text-slate-300">
                      获胜/主升星工位：<span className="font-mono text-amber-200">{task.meta.promotedSlotId}</span>
                      {task.meta.promotedAt && (
                        <span className="text-slate-500 ml-2">
                          {new Date(task.meta.promotedAt).toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>
                  {task.dispatchCommands.promote && (
                    <button
                      onClick={() =>
                        triggerCopy(
                          task.dispatchCommands.promote ?? '',
                          '通用升星记忆精炼指令',
                          'promote-mem'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-xs text-amber-200"
                    >
                      <ClipboardCopy className="w-3.5 h-3.5" />
                      {justCopiedKey === 'promote-mem' ? '已复制' : '复制升星记忆精炼指令'}
                    </button>
                  )}
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
                  <div className="markdown-prose whitespace-pre-wrap">{task.finalMerged}</div>
                </div>
              </>
            ) : completedSlotList.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-700 bg-[#111827]/60 p-8 text-center">
                <Award className="w-7 h-7 text-amber-400/60 mx-auto mb-2" />
                <p className="text-sm text-slate-400">
                  尚无已落盘的工位产出。请先完成派工（或在 <code className="font-mono text-sky-300">task_000_demo</code> 点击「载入演练回放」），即可使用多工位段落勾选融合编辑器。
                </p>
              </div>
            ) : (
              /* Multi-Slot Section Merge Editor */
              <div className="space-y-4">
                <div className="rounded-xl border border-sky-500/30 bg-[#111827] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                        <Layers className="w-4 h-4 text-sky-400" />
                        多工位段落勾选融合编辑器
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        按 4 段式结构分别从不同工位挑选最佳段落，一键拼装后可继续手工润色，保存时写入 <code className="font-mono text-sky-300">final_merged.md</code> 并为主升星工位记录记忆。
                      </p>
                    </div>
                  </div>

                  {/* 4 Section Pickers */}
                  <div className="space-y-2.5 pt-1">
                    {SECTION_META.map((sec) => {
                      const chosenId = sectionSources[sec.key];
                      const chosenRaw = chosenId ? task.slotOutputs[chosenId] ?? '' : '';
                      const previewText = parseStructuredSections(chosenRaw)[sec.key] || '';
                      return (
                        <div
                          key={sec.key}
                          className="rounded-lg border border-slate-800 bg-[#0B0F17] p-3 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-mono font-semibold text-slate-200">
                              {sec.title}
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {completedSlotList.map((slot) => {
                                const selected = chosenId === slot.slotId;
                                const ev = task.report?.evaluations.find(
                                  (e) => e.slotId === slot.slotId
                                );
                                return (
                                  <button
                                    key={slot.slotId}
                                    type="button"
                                    onClick={() =>
                                      setSectionSources((prev) => ({
                                        ...prev,
                                        [sec.key]: slot.slotId,
                                      }))
                                    }
                                    className={`px-2.5 py-1 rounded-md border text-[11px] font-mono transition-colors ${
                                      selected
                                        ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                                        : 'bg-slate-900 border-slate-700/80 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                                    }`}
                                  >
                                    {selected ? '● ' : '○ '}
                                    {slot.slotId} · {slot.mbti}
                                    {ev ? ` (${ev.passedCount}/${ev.totalCount})` : ''}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                          {previewText && (
                            <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                              {previewText.replace(/\n+/g, ' ')}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Assemble Control Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-slate-400 shrink-0">主升星工位：</span>
                      <select
                        value={primarySlotId}
                        onChange={(e) => setPrimarySlotId(e.target.value)}
                        className="rounded-md bg-[#090D14] border border-amber-500/40 px-2.5 py-1.5 text-xs font-mono text-amber-200 focus:outline-none focus:border-amber-400"
                      >
                        {completedSlotList.map((slot) => (
                          <option key={slot.slotId} value={slot.slotId}>
                            {slot.slotId} · {slot.codename}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => setMergeDraft(assembleMergeDraft(sectionSources))}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-xs font-medium text-sky-200 transition-colors"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      一键拼装到编辑器
                    </button>
                  </div>
                </div>

                {/* Editable Markdown Textarea + Save */}
                <div className="rounded-xl border border-slate-800 bg-[#111827] overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 bg-[#141C2B]">
                    <span className="text-xs font-mono text-slate-300">
                      融合方案 Markdown 编辑器（保存至 final_merged.md）
                    </span>
                    <button
                      type="button"
                      disabled={
                        !mergeDraft.trim() || !primarySlotId || busyAction === 'promote'
                      }
                      onClick={async () => {
                        await onPromoteMerged(primarySlotId, mergeDraft);
                        setMergeMode(false);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-gradient-to-r from-amber-500/30 to-yellow-500/25 hover:from-amber-500/40 hover:to-yellow-500/35 border border-amber-400/50 text-xs font-semibold text-amber-200 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {busyAction === 'promote' ? '保存升星中…' : '保存融合方案并升星'}
                    </button>
                  </div>
                  <textarea
                    rows={16}
                    value={mergeDraft}
                    onChange={(e) => setMergeDraft(e.target.value)}
                    placeholder="点击上方「一键拼装到编辑器」生成 4 段式融合草稿…"
                    className="w-full bg-[#090D14] p-4 text-xs font-mono leading-relaxed text-slate-200 focus:outline-none resize-y"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
