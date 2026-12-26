'use client';

import {
  FlaskConical,
  Globe,
  PlayCircle,
  Radio,
  RefreshCw,
  RotateCcw,
  Settings,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AgentsDrawer } from '@/components/AgentsDrawer';
import { ArenaModal } from '@/components/ArenaModal';
import { CenterWorkbench, type CenterTab } from '@/components/CenterWorkbench';
import { CreateTwinModal } from '@/components/CreateTwinModal';
import { GachaCardModal, type RecruitSlotConfig } from '@/components/GachaCardModal';
import { LeftSidebar } from '@/components/LeftSidebar';
import { NewTaskModal } from '@/components/NewTaskModal';
import { RightRefereePanel } from '@/components/RightRefereePanel';
import { TalentDirectory } from '@/components/TalentDirectory';
import { TeamRaceModal } from '@/components/TeamRaceModal';
import { TwinHirePanel } from '@/components/TwinHirePanel';
import { TwinPackageModal } from '@/components/TwinPackageModal';
import { UI_COPY } from '@/lib/i18n';
import type {
  AgentSlot,
  ArenaBenchmarkCase,
  EngineStatus,
  Locale,
  PublicAgentTwinSummary,
  PublicProviderSummary,
  RosterEmployee,
  TaskDetailResponse,
  TaskSummary,
  TraitsDB,
} from '@/lib/types';

export default function FateOpsConsolePage() {
  const [locale, setLocale] = useState<Locale>('zh');
  const [viewMode, setViewMode] = useState<'talent' | 'lab'>('talent');
  const [twins, setTwins] = useState<PublicAgentTwinSummary[]>([]);
  const [twinsLoading, setTwinsLoading] = useState(true);
  const [createTwinOpen, setCreateTwinOpen] = useState(false);
  const [editingTwin, setEditingTwin] = useState<PublicAgentTwinSummary | null>(null);
  const [hiringTwin, setHiringTwin] = useState<PublicAgentTwinSummary | null>(null);
  const [pkgModalOpen, setPkgModalOpen] = useState(false);
  const [pkgModalMode, setPkgModalMode] = useState<'export' | 'import'>('import');
  const [pkgTargetTwin, setPkgTargetTwin] = useState<PublicAgentTwinSummary | null>(null);
  const [teamRaceTwins, setTeamRaceTwins] = useState<PublicAgentTwinSummary[] | null>(null);

  const [engineStatus, setEngineStatus] = useState<EngineStatus | null>(null);
  const [providers, setProviders] = useState<PublicProviderSummary[]>([]);
  const [agentsDrawerOpen, setAgentsDrawerOpen] = useState(false);
  const [traits, setTraits] = useState<TraitsDB | null>(null);
  const [roster, setRoster] = useState<RosterEmployee[]>([]);
  const [tasks, setTasks] = useState<TaskSummary[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [taskDetail, setTaskDetail] = useState<TaskDetailResponse | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<CenterTab>('single');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [shatteringSlotId, setShatteringSlotId] = useState<string | null>(null);
  const [rerollingSlotId, setRerollingSlotId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; kind: 'ok' | 'err' | 'info' } | null>(null);

  const [newTaskOpen, setNewTaskOpen] = useState(false);
  const [arenaOpen, setArenaOpen] = useState(false);
  const [gachaMode, setGachaMode] = useState<'recruit' | 'inspect' | 'import' | null>(null);
  const [revealedSlots, setRevealedSlots] = useState<AgentSlot[] | null>(null);
  const [revealedDispatchCommand, setRevealedDispatchCommand] = useState<string | null>(null);
  const [inspectedEmployee, setInspectedEmployee] = useState<RosterEmployee | null>(null);

  const showToast = useCallback((msg: string, kind: 'ok' | 'err' | 'info' = 'ok') => {
    setToast({ msg, kind });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3200);
  }, []);

  const copyText = useCallback(
    async (text: string, label: string) => {
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        showToast(`已复制 ${label}，可粘贴至任意 AI App`, 'ok');
      } catch {
        // Fallback for non-secure contexts
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast(`已复制 ${label}`, 'ok');
      }
    },
    [showToast]
  );

  const loadTasks = useCallback(async () => {
    try {
      const res = await fetch('/api/tasks', { cache: 'no-store' });
      if (!res.ok) return [];
      const data = (await res.json()) as { tasks: TaskSummary[] };
      setTasks(data.tasks ?? []);
      return data.tasks ?? [];
    } catch {
      return [];
    }
  }, []);

  const loadTaskDetail = useCallback(async (id: string, signal?: AbortSignal) => {
    try {
      const res = await fetch(`/api/tasks/${encodeURIComponent(id)}`, {
        cache: 'no-store',
        signal,
      });
      if (!res.ok) return;
      const data = (await res.json()) as TaskDetailResponse;
      if (signal?.aborted) return;
      setTaskDetail(data);
      setSelectedSlotId((prev) => {
        if (prev && data.meta.slots.some((s) => s.slotId === prev)) return prev;
        return data.meta.slots[0]?.slotId ?? null;
      });
    } catch {
      // Ignore transient network failures (unmount, dev HMR reload, or browser extensions)
    }
  }, []);

  const loadRoster = useCallback(async () => {
    try {
      const res = await fetch('/api/roster', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { employees: RosterEmployee[] };
      setRoster(data.employees ?? []);
    } catch {
      // Ignore transient network failures
    }
  }, []);

  const loadTwins = useCallback(async () => {
    setTwinsLoading(true);
    try {
      const res = await fetch('/api/twins', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { twins: PublicAgentTwinSummary[] };
      const list = data.twins ?? [];
      setTwins(list);
      setHiringTwin((prev) => {
        if (prev) return list.find((item) => item.id === prev.id) ?? prev;
        if (typeof window !== 'undefined') {
          const hireParam = new URLSearchParams(window.location.search).get('hire');
          if (hireParam) {
            return list.find((item) => item.id === hireParam) ?? null;
          }
        }
        return null;
      });
    } catch {
      // Ignore transient network failures
    } finally {
      setTwinsLoading(false);
    }
  }, []);

  // Restore persisted UI language
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('fateops_locale');
      if (saved === 'en' || saved === 'zh') setLocale(saved);
    } catch {
      // Ignore storage access failures
    }
  }, []);

  // Keep browser tab title aligned with active UI locale
  useEffect(() => {
    document.title =
      locale === 'zh'
        ? 'FateOps — 中英双语 AI 员工路由市场'
        : 'FateOps — AI Employee Routing Marketplace';
  }, [locale]);

  const handleToggleLocale = useCallback(() => {
    setLocale((prev) => {
      const next: Locale = prev === 'zh' ? 'en' : 'zh';
      try {
        window.localStorage.setItem('fateops_locale', next);
      } catch {
        // Ignore storage access failures
      }
      return next;
    });
  }, []);

  // Initial bootstrap
  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [statusRes, providersRes, traitsRes, rosterRes, taskList] = await Promise.all([
          fetch('/api/status', { cache: 'no-store' }).catch(() => null),
          fetch('/api/providers', { cache: 'no-store' }).catch(() => null),
          fetch('/api/traits', { cache: 'no-store' }).catch(() => null),
          fetch('/api/roster', { cache: 'no-store' }).catch(() => null),
          loadTasks(),
          loadTwins(),
        ]);

        if (cancelled) return;
        if (statusRes?.ok) setEngineStatus((await statusRes.json()) as EngineStatus);
        if (providersRes?.ok) {
          const pd = (await providersRes.json()) as { providers: PublicProviderSummary[] };
          setProviders(pd.providers ?? []);
        }
        if (traitsRes?.ok) setTraits((await traitsRes.json()) as TraitsDB);
        if (rosterRes?.ok) {
          const rd = (await rosterRes.json()) as { employees: RosterEmployee[] };
          setRoster(rd.employees ?? []);
        }

        const defaultTask =
          taskList.find((t) => t.id === 'task_000_demo')?.id ?? taskList[0]?.id ?? null;
        if (defaultTask && !cancelled) {
          setActiveTaskId(defaultTask);
          await loadTaskDetail(defaultTask);
        }
      } catch {
        // Ignore transient bootstrap fetch failures (dev HMR / offline tab)
      } finally {
        if (!cancelled) setInitialLoading(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, [loadTaskDetail, loadTasks, loadTwins]);

  // Live App-Bridge polling every 3s ONLY in Lab mode when a task is active and tab is visible
  useEffect(() => {
    if (viewMode !== 'lab' || !activeTaskId) return;
    const controller = new AbortController();
    const timer = window.setInterval(() => {
      if (document.hidden || controller.signal.aborted) return;
      void loadTaskDetail(activeTaskId, controller.signal);
    }, 3000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [viewMode, activeTaskId, loadTaskDetail]);

  const handleSelectTask = async (id: string) => {
    setActiveTaskId(id);
    setSelectedSlotId(null);
    await loadTaskDetail(id);
  };

  const handleManualSync = async () => {
    await Promise.all([loadTwins(), loadTasks(), loadRoster()]);
    if (activeTaskId) await loadTaskDetail(activeTaskId);
    showToast(
      locale === 'zh'
        ? '已同步本地 Agent 分身库、workspaces/ 与 roster/'
        : 'Synced local Agent Twins, workspaces/, and roster/',
      'info'
    );
  };

  const handleTwinSaved = (saved: PublicAgentTwinSummary) => {
    setTwins((prev) => {
      const idx = prev.findIndex((item) => item.id === saved.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = saved;
        return copy;
      }
      return [saved, ...prev];
    });
    setHiringTwin((prev) => (prev?.id === saved.id ? saved : prev));
    setCreateTwinOpen(false);
    setEditingTwin(null);
    showToast(
      locale === 'zh'
        ? `已保存分身：${saved.name}`
        : `Saved twin: ${saved.name}`,
      'ok'
    );
  };

  const handleTwinUpdated = (updated: PublicAgentTwinSummary) => {
    setTwins((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    setHiringTwin(updated);
  };

  const handleCreateTask = async (payload: {
    title: string;
    briefText: string;
    mode?: 'race' | 'orchestrate';
    slotCount: number;
    presetId?: string;
    customRubric: string;
    skillIds?: string[];
    anonymizeForReferee?: boolean;
    gateCommand?: string;
    regressionGuard?: string;
  }) => {
    setBusyAction('create-task');
    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '创建失败');
      setNewTaskOpen(false);
      await loadTasks();
      const createdId = data.task.meta.id as string;
      setActiveTaskId(createdId);
      setTaskDetail(data.task);
      setSelectedSlotId(null);
      setActiveTab('single');
      showToast(`已创建工作区 ${createdId}，并生成 Rubric`, 'ok');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '创建任务失败', 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleLaunchArenaCase = async (caseDef: ArenaBenchmarkCase) => {
    const customRubric = caseDef.rubricChecks
      .filter((c) => c.checkType !== 'red_herring')
      .map((c) => c.criterion)
      .join('\n');
    await handleCreateTask({
      title: `[Arena] ${caseDef.title}`,
      briefText: caseDef.briefText,
      mode: 'race',
      slotCount: 3,
      customRubric,
      anonymizeForReferee: true,
    });
    showToast(`已载入 Arena 基准 ${caseDef.id}（已自动开启 Blind Mode）`, 'ok');
  };

  const handleOpenRecruit = () => {
    setRevealedSlots(null);
    setRevealedDispatchCommand(null);
    setGachaMode('recruit');
  };

  const handleRecruit = async (configs: RecruitSlotConfig[], singleSignMode: boolean) => {
    if (!activeTaskId) return;
    setBusyAction('recruit');
    try {
      const res = await fetch(`/api/tasks/${encodeURIComponent(activeTaskId)}/recruit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slotCount: configs.length,
          singleSignMode,
          slots: configs,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '招募失败');
      setTaskDetail(data.task);
      setRevealedSlots(data.task.meta.slots);
      setRevealedDispatchCommand(data.dispatchCommand);
      setSelectedSlotId(data.task.meta.slots[0]?.slotId ?? null);
      await loadTasks();
      showToast(`已招募 ${configs.length} 名员工并生成 dispatch/ 派工包`, 'ok');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '盲盒招募失败', 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRerollMetaphysics = async (slotId: string, singleSignMode = false) => {
    if (!activeTaskId) return;
    setRerollingSlotId(slotId);
    try {
      const res = await fetch(`/api/tasks/${encodeURIComponent(activeTaskId)}/recruit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rerollSlotId: slotId,
          singleSignMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '重掷玄学命盘失败');
      setTaskDetail(data.task);
      setRevealedSlots((prev) => (prev ? data.task.meta.slots : prev));
      if (data.dispatchCommand) setRevealedDispatchCommand(data.dispatchCommand);
      await loadTasks();
      const s = data.rerolledSlot as AgentSlot;
      const synSuffix = s.synergy ? ` · 羁绊「${s.synergy.title}」` : '';
      showToast(`已重掷 ${slotId}（保留 ${s.mbti}）：${s.codename} [${s.rarity}]${synSuffix}`, 'ok');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '重掷玄学命盘失败', 'err');
    } finally {
      setRerollingSlotId(null);
    }
  };

  const handleUpdateSlotProvider = async (slotId: string, providerId: string) => {
    if (!activeTaskId) return;
    try {
      const res = await fetch(`/api/tasks/${encodeURIComponent(activeTaskId)}/recruit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updateProviderSlotId: slotId, providerId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '切换执行引擎失败');
      setTaskDetail(data.task);
      const label = providerId === 'bridge' ? 'App-Bridge (免 Key)' : data.updatedSlot?.providerLabel ?? providerId;
      showToast(`${slotId} 已切换至：${label}`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '切换执行引擎失败', 'err');
    }
  };

  const handleDemoAction = async (action: 'load' | 'reset') => {
    setBusyAction(action === 'load' ? 'demo-load' : 'demo-reset');
    try {
      const res = await fetch('/api/tasks/task_000_demo/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '演练操作失败');
      setActiveTaskId('task_000_demo');
      setTaskDetail(data.task);
      await loadTasks();
      if (action === 'load') {
        setSelectedSlotId(data.task.meta.slots[0]?.slotId ?? null);
        setActiveTab('diff');
        showToast('已载入 Demo 演练回放（含红绿 Diff 与 4/4 / 3/4 / 2/4 裁判报告）', 'ok');
      } else {
        setSelectedSlotId(null);
        setActiveTab('single');
        showToast('已重置 task_000_demo 至干净待招募状态', 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '演练操作失败', 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunBridgeDispatch = async () => {
    if (!activeTaskId) return;
    setBusyAction('run-bridge');
    try {
      const res = await fetch(`/api/tasks/${encodeURIComponent(activeTaskId)}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'bridge' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '派工准备失败');
      setTaskDetail(data.task);
      await loadTasks();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '派工失败', 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunByokRace = async () => {
    if (!activeTaskId) return;
    setBusyAction('run-byok');
    try {
      const res = await fetch(`/api/tasks/${encodeURIComponent(activeTaskId)}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'byok' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'BYOK 并发执行失败');
      setTaskDetail(data.task);
      await loadTasks();
      showToast('BYOK 并发执行已完成', 'ok');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'BYOK 执行失败', 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleJudgeBridge = async () => {
    if (!activeTaskId) return;
    setBusyAction('judge-bridge');
    try {
      const res = await fetch(`/api/tasks/${encodeURIComponent(activeTaskId)}/judge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'bridge' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '生成裁判指令失败');
      setTaskDetail(data.task);
      await copyText(data.dispatchCommand, '通用客观裁判盲审指令');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '裁判指令生成失败', 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleJudgeByok = async () => {
    if (!activeTaskId) return;
    setBusyAction('judge-byok');
    try {
      const res = await fetch(`/api/tasks/${encodeURIComponent(activeTaskId)}/judge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'byok' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '自动盲审失败');
      setTaskDetail(data.task);
      setActiveTab('diff');
      await loadTasks();
      showToast('裁判盲审完成，已更新分歧 Diff 视图', 'ok');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '自动盲审失败', 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleFireConfirm = async (
    slotId: string,
    reason: string,
    useLocalFallback: boolean,
    replacementMbti?: string
  ) => {
    if (!activeTaskId) return;
    setBusyAction('fire');
    setShatteringSlotId(slotId);
    try {
      await new Promise((r) => setTimeout(r, 380));
      const res = await fetch(`/api/tasks/${encodeURIComponent(activeTaskId)}/fire`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slotId,
          reason,
          useLocalFallback,
          replacementMbti,
          autoRun: Boolean(engineStatus?.hasByok),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '裁员重抽失败');
      setTaskDetail(data.task);
      await loadTasks();
      if (data.dispatchCommand) {
        await copyText(data.dispatchCommand, '裁员交接 + 继任者通用派工指令');
      } else {
        showToast(`已裁员并重抽为 ${data.replacement.codename}`, 'ok');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '裁员重抽失败', 'err');
    } finally {
      setShatteringSlotId(null);
      setBusyAction(null);
    }
  };

  const handlePromote = async (slotId: string, customContent?: string) => {
    if (!activeTaskId) return;
    setBusyAction('promote');
    try {
      const res = await fetch(`/api/tasks/${encodeURIComponent(activeTaskId)}/promote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          customContent !== undefined ? { slotId, customContent } : { slotId }
        ),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '采纳升星失败');
      setTaskDetail(data.task);
      setRoster(data.roster?.employees ?? []);
      setActiveTab('final');
      await loadTasks();
      showToast(
        `⭐ ${data.employee.codename} 已升至 ${data.employee.stars}★ 并写入 final_merged.md`,
        'ok'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '采纳升星失败', 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleImportRosterJson = async (jsonText: string) => {
    setBusyAction('import');
    try {
      const parsed = JSON.parse(jsonText);
      const res = await fetch('/api/roster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '导入失败');
      setRoster(data.roster.employees ?? []);
      setGachaMode(null);
      showToast(`已导入 SSR 员工：${data.employee.codename}`, 'ok');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'JSON 格式无效', 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteEmployee = async (id: string) => {
    const res = await fetch(`/api/roster?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || '删除失败', 'err');
      return;
    }
    setRoster(data.roster.employees ?? []);
    setGachaMode(null);
    showToast('已从 SSR 员工库移除', 'info');
  };

  const copy = UI_COPY[locale];
  // Lead-gen forms: only rendered when configured (official site), hidden in local OSS runs
  const creatorApplyUrl = process.env.NEXT_PUBLIC_CREATOR_APPLY_URL;
  const employerRequestUrl = process.env.NEXT_PUBLIC_EMPLOYER_REQUEST_URL;

  return (
    <div className="h-screen flex flex-col bg-[#0B0F17] text-slate-100 overflow-hidden">
      {/* Top Navigation & Status Bar */}
      <header className="h-12 shrink-0 px-4 border-b border-slate-800/90 bg-[#0A0E16] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
          {viewMode === 'talent' && creatorApplyUrl && (
            <a href={creatorApplyUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-[11px] font-semibold text-amber-200 transition-colors">
              {locale === 'zh' ? '专家入驻' : 'List Your Agent'}
            </a>
          )}
          {viewMode === 'talent' && employerRequestUrl && (
            <a href={employerRequestUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-[11px] font-semibold text-sky-200 transition-colors">
              {locale === 'zh' ? '发布需求' : 'Request a Twin'}
            </a>
          )}
            <div className="w-6 h-6 rounded-md bg-gradient-to-br from-amber-400/30 to-sky-500/30 border border-amber-400/40 flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            </div>
            <span className="font-mono font-bold text-sm tracking-tight text-slate-100">
              FateOps
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/35">
              v1.0
            </span>
          </div>

          {/* Primary View Mode Switcher: Talent Hub (default) vs Lab */}
          <div className="inline-flex items-center rounded-lg bg-slate-900/90 border border-slate-800 p-0.5 shrink-0">
            <button
              onClick={() => setViewMode('talent')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                viewMode === 'talent'
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              {copy.navTalentHub}
            </button>
            <button
              onClick={() => setViewMode('lab')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                viewMode === 'lab'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              {copy.navLab}
            </button>
          </div>

          <span className="hidden xl:inline text-xs text-slate-500 truncate">
            {copy.brandSubtitle}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {viewMode === 'lab' && activeTaskId === 'task_000_demo' && (
            <>
              <button
                onClick={() => handleDemoAction('load')}
                disabled={busyAction === 'demo-load'}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[11px] font-medium text-emerald-200 transition-colors disabled:opacity-50"
              >
                <PlayCircle className="w-3.5 h-3.5" />
                {busyAction === 'demo-load' ? '载入中…' : '载入演练回放'}
              </button>
              {(taskDetail?.meta.slots.length ?? 0) > 0 || taskDetail?.report ? (
                <button
                  onClick={() => handleDemoAction('reset')}
                  disabled={busyAction === 'demo-reset'}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-300 transition-colors disabled:opacity-50"
                >
                  <RotateCcw className="w-3 h-3" />
                  重置 Demo
                </button>
              ) : null}
            </>
          )}

          {engineStatus?.hasByok ? (
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-mono text-emerald-300">
              <Zap className="w-3 h-3" />
              BYOM
              {engineStatus.providerCount > 0 ? ` · ${engineStatus.providerCount}` : ''}
            </span>
          ) : (
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-500/35 text-[11px] font-mono text-sky-300">
              <Radio className="w-3 h-3 animate-pulse" />
              Local Preview · $0
            </span>
          )}

          {/* Prominent Bilingual ZH / EN Toggle */}
          <button
            onClick={handleToggleLocale}
            title={locale === 'zh' ? 'Switch to English' : '切换为中文'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/40 text-[11px] font-mono font-semibold text-indigo-200 transition-colors"
          >
            <Globe className="w-3.5 h-3.5 text-indigo-300" />
            {locale === 'zh' ? '中文 / EN' : 'EN / 中文'}
          </button>

          <button
            onClick={() => setAgentsDrawerOpen(true)}
            title={locale === 'zh' ? '配置 OpenAI / Claude / DeepSeek 兼容执行器' : 'Configure OpenAI-compatible providers'}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-[11px] font-mono text-slate-200 transition-colors"
          >
            <Settings className="w-3 h-3 text-sky-300" />
            {copy.agentsBtn}
            {providers.length > 0 && (
              <span className="px-1 rounded bg-emerald-500/20 text-emerald-300 text-[9px]">
                {providers.length}
              </span>
            )}
          </button>

          <button
            onClick={handleManualSync}
            title={locale === 'zh' ? '同步本地分身库与工作区' : 'Sync local twins & workspaces'}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-[11px] font-mono text-slate-300 transition-colors"
          >
            <RefreshCw className="w-3 h-3" />
            {copy.refreshBtn}
          </button>
        </div>
      </header>

      {/* Primary View: Talent Directory / 1-on-1 Hire Panel OR Legacy Lab Console */}
      {viewMode === 'talent' ? (
        hiringTwin ? (
          <TwinHirePanel
            twin={hiringTwin}
            locale={locale}
            onBack={() => setHiringTwin(null)}
            onTwinUpdated={handleTwinUpdated}
            onExportTwin={(twin) => {
              setPkgTargetTwin(twin);
              setPkgModalMode('export');
              setPkgModalOpen(true);
            }}
            onNotify={showToast}
          />
        ) : (
          <TalentDirectory
            twins={twins}
            locale={locale}
            loading={twinsLoading}
            onCreateTwin={() => {
              setEditingTwin(null);
              setCreateTwinOpen(true);
            }}
            onImportPackage={() => {
              setPkgTargetTwin(null);
              setPkgModalMode('import');
              setPkgModalOpen(true);
            }}
            onExportTwin={(twin) => {
              setPkgTargetTwin(twin);
              setPkgModalMode('export');
              setPkgModalOpen(true);
            }}
            onLaunchTeamRace={(selected) => setTeamRaceTwins(selected)}
            onEditTwin={(twin) => {
              setEditingTwin(twin);
              setCreateTwinOpen(true);
            }}
            onHireTwin={(twin) => setHiringTwin(twin)}
          />
        )
      ) : (
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <LeftSidebar
          tasks={tasks}
          initialLoading={initialLoading}
          activeTaskId={activeTaskId}
          activeMeta={taskDetail?.meta ?? null}
          report={taskDetail?.report ?? null}
          selectedSlotId={selectedSlotId}
          roster={roster}
          traits={traits}
          shatteringSlotId={shatteringSlotId}
          rerollingSlotId={rerollingSlotId}
          onSelectTask={handleSelectTask}
          onOpenNewTask={() => setNewTaskOpen(true)}
          onOpenArena={() => setArenaOpen(true)}
          onSelectSlot={(slotId) => {
            setSelectedSlotId(slotId);
            if (activeTab === 'final' || activeTab === 'brief') setActiveTab('single');
          }}
          onOpenRecruit={handleOpenRecruit}
          onRerollMetaphysics={(slotId) => handleRerollMetaphysics(slotId)}
          onInspectEmployee={(emp) => {
            setInspectedEmployee(emp);
            setGachaMode('inspect');
          }}
          onOpenImportRoster={() => setGachaMode('import')}
          onCopyText={copyText}
          handoffCommands={taskDetail?.dispatchCommands.handoffByFile ?? {}}
        />

        <CenterWorkbench
          task={taskDetail}
          engineStatus={engineStatus}
          providers={providers}
          twins={twins}
          traits={traits}
          selectedSlotId={selectedSlotId}
          activeTab={activeTab}
          busyAction={busyAction}
          onChangeTab={setActiveTab}
          onSelectSlot={setSelectedSlotId}
          onCopyText={copyText}
          onRunBridgeDispatch={handleRunBridgeDispatch}
          onRunByokRace={handleRunByokRace}
          onOpenRecruit={handleOpenRecruit}
          onDemoLoad={() => handleDemoAction('load')}
          onUpdateSlotProvider={handleUpdateSlotProvider}
          onPromoteMerged={handlePromote}
        />

        <RightRefereePanel
          task={taskDetail}
          engineStatus={engineStatus}
          traits={traits}
          selectedSlotId={selectedSlotId}
          busyAction={busyAction}
          onJudgeBridge={handleJudgeBridge}
          onJudgeByok={handleJudgeByok}
          onPromote={handlePromote}
          onFireConfirm={handleFireConfirm}
          onCopyText={copyText}
          onSynthesize={() => setActiveTab('final')}
        />
      </div>
      )}

      {/* Modals */}
      <CreateTwinModal
        open={createTwinOpen}
        locale={locale}
        editingTwin={editingTwin}
        providers={providers}
        onClose={() => {
          setCreateTwinOpen(false);
          setEditingTwin(null);
        }}
        onSaved={handleTwinSaved}
      />
      <TwinPackageModal
        open={pkgModalOpen}
        mode={pkgModalMode}
        twin={pkgTargetTwin}
        locale={locale}
        onClose={() => {
          setPkgModalOpen(false);
          setPkgTargetTwin(null);
        }}
        onImported={(imported) => {
          void loadTwins();
          showToast(
            locale === 'zh'
              ? `已导入分身：${imported.name}（评价已重置为 0）`
              : `Imported twin: ${imported.name} (reviews reset to 0)`,
            'ok'
          );
        }}
        onNotify={showToast}
      />
      <TeamRaceModal
        open={Boolean(teamRaceTwins && teamRaceTwins.length >= 2)}
        twins={teamRaceTwins ?? []}
        locale={locale}
        onClose={() => setTeamRaceTwins(null)}
        onLaunched={async (taskId) => {
          setViewMode('lab');
          setActiveTaskId(taskId);
          setActiveTab('single');
          await loadTasks();
          await loadTaskDetail(taskId);
        }}
        onNotify={showToast}
      />
      <NewTaskModal
        open={newTaskOpen}
        busy={busyAction === 'create-task'}
        traits={traits}
        onClose={() => setNewTaskOpen(false)}
        onSubmit={handleCreateTask}
      />

      <GachaCardModal
        mode={gachaMode}
        slotCount={taskDetail?.meta.slotCount ?? 3}
        recommendedMbti={taskDetail?.meta.recommendedMbti}
        traits={traits}
        roster={roster}
        providers={providers}
        busy={busyAction === 'recruit' || busyAction === 'import'}
        rerollingSlotId={rerollingSlotId}
        revealedSlots={revealedSlots}
        revealedDispatchCommand={revealedDispatchCommand}
        inspectedEmployee={inspectedEmployee}
        onClose={() => setGachaMode(null)}
        onRecruit={handleRecruit}
        onRerollMetaphysics={handleRerollMetaphysics}
        onImportJson={handleImportRosterJson}
        onDeleteEmployee={handleDeleteEmployee}
        onCopyText={copyText}
      />

      <AgentsDrawer
        open={agentsDrawerOpen}
        providers={providers}
        onClose={() => setAgentsDrawerOpen(false)}
        onProvidersChanged={(nextProviders, nextStatus) => {
          setProviders(nextProviders);
          if (nextStatus) setEngineStatus(nextStatus as EngineStatus);
        }}
        onNotify={showToast}
      />

      <ArenaModal
        open={arenaOpen}
        onClose={() => setArenaOpen(false)}
        onLaunchCase={handleLaunchArenaCase}
        onSelectTwin={(twinId) => {
          const found = twins.find((tw) => tw.id === twinId);
          if (found) {
            setViewMode('talent');
            setHiringTwin(found);
          } else {
            showToast(locale === 'zh' ? `未在当前列表找到分身：${twinId}` : `Twin not found: ${twinId}`, 'info');
          }
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg border text-xs font-medium shadow-xl backdrop-blur-md transition-all ${
            toast.kind === 'err'
              ? 'bg-rose-950/90 border-rose-500/50 text-rose-200'
              : toast.kind === 'info'
                ? 'bg-slate-900/95 border-slate-600 text-slate-200'
                : 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
