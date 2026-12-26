'use client';

import {
  Globe,
  MessageSquare,
  RefreshCw,
  Settings,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AgentsDrawer } from '@/components/AgentsDrawer';
import { CreateTwinModal } from '@/components/CreateTwinModal';
import { RoundtablePanel } from '@/components/RoundtablePanel';
import { TalentDirectory } from '@/components/TalentDirectory';
import { TwinHirePanel } from '@/components/TwinHirePanel';
import { TwinPackageModal } from '@/components/TwinPackageModal';
import { UI_COPY } from '@/lib/i18n';
import type {
  EngineStatus,
  Locale,
  PublicAgentTwinSummary,
  PublicProviderSummary,
} from '@/lib/types';

export default function FateOpsConsolePage() {
  const [locale, setLocale] = useState<Locale>('zh');
  const [viewMode, setViewMode] = useState<'talent' | 'roundtable'>('talent');
  const [twins, setTwins] = useState<PublicAgentTwinSummary[]>([]);
  const [twinsLoading, setTwinsLoading] = useState(true);
  const [createTwinOpen, setCreateTwinOpen] = useState(false);
  const [editingTwin, setEditingTwin] = useState<PublicAgentTwinSummary | null>(null);
  const [hiringTwin, setHiringTwin] = useState<PublicAgentTwinSummary | null>(null);
  const [pkgModalOpen, setPkgModalOpen] = useState(false);
  const [pkgModalMode, setPkgModalMode] = useState<'export' | 'import'>('import');
  const [pkgTargetTwin, setPkgTargetTwin] = useState<PublicAgentTwinSummary | null>(null);
  const [roundtableInitialIds, setRoundtableInitialIds] = useState<string[] | undefined>(undefined);

  const [engineStatus, setEngineStatus] = useState<EngineStatus | null>(null);
  const [providers, setProviders] = useState<PublicProviderSummary[]>([]);
  const [agentsDrawerOpen, setAgentsDrawerOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; kind: 'ok' | 'err' | 'info' } | null>(null);

  const showToast = useCallback((msg: string, kind: 'ok' | 'err' | 'info' = 'ok') => {
    setToast({ msg, kind });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3200);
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

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('fateops_locale');
      if (saved === 'en' || saved === 'zh') setLocale(saved);
    } catch {
      // Ignore storage access failures
    }
  }, []);

  useEffect(() => {
    document.title =
      locale === 'zh'
        ? 'FateOps — AI 数字分身与无裁判圆桌'
        : 'FateOps — AI Digital Twins & Roundtable';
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

  useEffect(() => {
    let cancelled = false;
    async function init() {
      const [statusRes, providersRes] = await Promise.all([
        fetch('/api/status', { cache: 'no-store' }).catch(() => null),
        fetch('/api/providers', { cache: 'no-store' }).catch(() => null),
        loadTwins(),
      ]);
      if (cancelled) return;
      if (statusRes?.ok) setEngineStatus((await statusRes.json()) as EngineStatus);
      if (providersRes?.ok) {
        const pd = (await providersRes.json()) as { providers?: PublicProviderSummary[] };
        setProviders(pd.providers ?? []);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, [loadTwins]);

  const ui = UI_COPY[locale];
  const creatorApplyUrl = process.env.NEXT_PUBLIC_CREATOR_APPLY_URL?.trim() || '';
  const employerRequestUrl = process.env.NEXT_PUBLIC_EMPLOYER_REQUEST_URL?.trim() || '';

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0B0F17] text-slate-100 overflow-hidden">
      {/* Minimal Top Bar */}
      <header className="h-14 shrink-0 border-b border-slate-800/90 bg-[#0D131F] px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-500/30 to-violet-500/30 border border-sky-400/40 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-sky-300" />
          </div>
          <div className="min-w-0 hidden sm:block">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold tracking-tight text-slate-50">FateOps</span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 border border-slate-700">
                v2.0
              </span>
            </div>
            <p className="text-[10px] text-slate-400 truncate">{ui.brandSubtitle}</p>
          </div>
        </div>

        {/* Two Primary Modes: Talent Hub | Roundtable */}
        <nav className="inline-flex items-center rounded-lg bg-[#090D14] border border-slate-800 p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setViewMode('talent');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              viewMode === 'talent'
                ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            {ui.navTalentHub}
          </button>
          <button
            type="button"
            onClick={() => {
              setHiringTwin(null);
              setViewMode('roundtable');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              viewMode === 'roundtable'
                ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            {ui.navRoundtable}
          </button>
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {creatorApplyUrl && (
            <a
              href={creatorApplyUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden lg:inline-flex items-center px-2.5 py-1.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[11px] font-medium text-emerald-200"
            >
              {locale === 'zh' ? '创作者入驻' : 'List Twin'}
            </a>
          )}
          {employerRequestUrl && (
            <a
              href={employerRequestUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden lg:inline-flex items-center px-2.5 py-1.5 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-[11px] font-medium text-sky-200"
            >
              {locale === 'zh' ? '定制分身' : 'Request Twin'}
            </a>
          )}

          <button
            type="button"
            onClick={handleToggleLocale}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200"
          >
            <Globe className="w-3.5 h-3.5 text-sky-300" />
            <span>{locale === 'zh' ? 'EN' : '中文'}</span>
          </button>

          <button
            type="button"
            onClick={() => setAgentsDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200"
          >
            {engineStatus?.hasByok ? (
              <Zap className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Settings className="w-3.5 h-3.5 text-slate-400" />
            )}
            <span>{ui.agentsBtn}</span>
            <span className="font-mono text-[10px] text-slate-400">
              {engineStatus?.providerCount ?? 0}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void loadTwins()}
            title={ui.refreshBtn}
            className="p-1.5 rounded-md bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-300"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${twinsLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      {viewMode === 'talent' ? (
        hiringTwin ? (
          <TwinHirePanel
            twin={hiringTwin}
            locale={locale}
            onBack={() => setHiringTwin(null)}
            onTwinUpdated={(updated) => {
              setHiringTwin(updated);
              setTwins((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
            }}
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
            onLaunchRoundtable={(selectedTwins) => {
              setRoundtableInitialIds(selectedTwins.map((tw) => tw.id));
              setHiringTwin(null);
              setViewMode('roundtable');
            }}
            onEditTwin={(twin) => {
              setEditingTwin(twin);
              setCreateTwinOpen(true);
            }}
            onHireTwin={(twin) => setHiringTwin(twin)}
          />
        )
      ) : (
        <RoundtablePanel
          twins={twins}
          locale={locale}
          initialSelectedIds={roundtableInitialIds}
          onNotify={showToast}
        />
      )}

      {/* Drawers & Modals */}
      <AgentsDrawer
        open={agentsDrawerOpen}
        providers={providers}
        onClose={() => setAgentsDrawerOpen(false)}
        onProvidersChanged={(nextProviders, nextStatus) => {
          setProviders(nextProviders);
          if (nextStatus && typeof nextStatus === 'object') {
            setEngineStatus(nextStatus as EngineStatus);
          }
        }}
        onNotify={showToast}
      />

      <CreateTwinModal
        open={createTwinOpen}
        locale={locale}
        editingTwin={editingTwin}
        providers={providers}
        onClose={() => setCreateTwinOpen(false)}
        onSaved={(saved) => {
          setTwins((prev) => {
            const exists = prev.some((t) => t.id === saved.id);
            return exists ? prev.map((t) => (t.id === saved.id ? saved : t)) : [saved, ...prev];
          });
          setHiringTwin((prev) => (prev?.id === saved.id ? saved : prev));
          showToast(
            locale === 'zh' ? `已保存分身：${saved.name}` : `Saved twin: ${saved.name}`,
            'ok'
          );
        }}
      />

      <TwinPackageModal
        open={pkgModalOpen}
        mode={pkgModalMode}
        twin={pkgTargetTwin}
        locale={locale}
        onClose={() => setPkgModalOpen(false)}
        onImported={(imported) => {
          setTwins((prev) => [imported, ...prev.filter((t) => t.id !== imported.id)]);
          setHiringTwin(imported);
          setViewMode('talent');
        }}
        onNotify={showToast}
      />

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg border text-xs font-medium shadow-xl ${
            toast.kind === 'err'
              ? 'bg-rose-950/95 border-rose-500/50 text-rose-100'
              : toast.kind === 'info'
                ? 'bg-sky-950/95 border-sky-500/50 text-sky-100'
                : 'bg-emerald-950/95 border-emerald-500/50 text-emerald-100'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
