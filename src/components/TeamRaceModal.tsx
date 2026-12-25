'use client';

import { FlaskConical, GitBranch, Loader2, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CAPABILITY_TIERS, UI_COPY } from '@/lib/i18n';
import type { Locale, PublicAgentTwinSummary } from '@/lib/types';

interface TeamRaceModalProps {
  open: boolean;
  twins: PublicAgentTwinSummary[];
  locale: Locale;
  onClose: () => void;
  onLaunched: (taskId: string) => void;
  onNotify: (msg: string, kind?: 'ok' | 'err' | 'info') => void;
}

export function TeamRaceModal({
  open,
  twins,
  locale,
  onClose,
  onLaunched,
  onNotify,
}: TeamRaceModalProps) {
  const t = UI_COPY[locale];
  const [title, setTitle] = useState('');
  const [briefText, setBriefText] = useState('');
  const [mode, setMode] = useState<'race' | 'orchestrate'>('race');
  const [autoExecute, setAutoExecute] = useState(true);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode('race');
    setError(null);
    setLaunching(false);
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !briefText.trim()) return;
    setLaunching(true);
    setError(null);
    try {
      const res = await fetch('/api/twins/team-race', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          briefText: briefText.trim(),
          twinIds: twins.map((tw) => tw.id),
          mode,
          autoExecute,
          locale,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to launch team race');
      setTitle('');
      setBriefText('');
      onNotify(
        mode === 'orchestrate'
          ? locale === 'zh'
            ? `已创建 Orca 多专家 DAG ${data.taskId}（首层 ${data.executedCount} 个节点已就绪待审）`
            : `Created Orca DAG ${data.taskId} (${data.executedCount} ready node(s) in REVIEW)`
          : locale === 'zh'
            ? `已创建多专家赛马 ${data.taskId}（${data.executedCount} 位专家已完成四段式交付）`
            : `Created team race ${data.taskId} (${data.executedCount} twins completed 4-section drafts)`,
        'ok'
      );
      onLaunched(String(data.taskId));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to launch team race');
    } finally {
      setLaunching(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl border border-amber-500/35 bg-[#101725] shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between bg-[#0B101B]">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-slate-100">{t.teamRaceModalTitle}</h2>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          {/* Selected Squad */}
          <div className="rounded-xl border border-slate-800 bg-[#0B101B] p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-amber-300">
              <Users className="w-3.5 h-3.5" />
              <span>
                {t.teamBarSelected} ({twins.length}/4)
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {twins.map((tw) => (
                <div
                  key={tw.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100"
                >
                  <span className="font-semibold">{tw.name}</span>
                  <span className="font-mono text-[10px] text-sky-300">
                    {CAPABILITY_TIERS[tw.capabilityLevel][locale].split('·')[0].trim()}
                  </span>
                  {tw.currentMbti && (
                    <span className="font-mono text-[10px] text-violet-300">{tw.currentMbti}</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode('race')}
              className={`text-left rounded-xl border p-3 transition-colors space-y-1 ${
                mode === 'race'
                  ? 'border-amber-400/60 bg-amber-500/15'
                  : 'border-slate-800 bg-[#0B101B] hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                <FlaskConical className="w-3.5 h-3.5 text-amber-400" />
                {locale === 'zh' ? '同题对抗赛马 (Race)' : 'Same-Task Race'}
              </div>
              <p className="text-[10px] text-slate-400">
                {locale === 'zh'
                  ? '全部专家并行独立作答四段式方案，适合红绿分歧 Diff 与终稿融合。'
                  : 'All twins answer independently in parallel for Diff & Final Fusion.'}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setMode('orchestrate')}
              className={`text-left rounded-xl border p-3 transition-colors space-y-1 ${
                mode === 'orchestrate'
                  ? 'border-emerald-400/60 bg-emerald-500/15'
                  : 'border-slate-800 bg-[#0B101B] hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-200">
                <GitBranch className="w-3.5 h-3.5 text-emerald-400" />
                {locale === 'zh' ? 'Orca 多专家 DAG 流水线' : 'Orca Coordinator DAG'}
              </div>
              <p className="text-[10px] text-slate-400">
                {locale === 'zh'
                  ? '按专家顺序构建串行依赖节点，每阶段人工 Approve 后接力执行。'
                  : 'Chain selected twins as staged DAG nodes with human Approve gates.'}
              </p>
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {t.teamRaceTaskTitle}
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.teamRaceTaskTitlePlaceholder}
              className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {t.teamRaceBrief}
            </label>
            <textarea
              required
              rows={5}
              value={briefText}
              onChange={(e) => setBriefText(e.target.value)}
              placeholder={t.teamRaceBriefPlaceholder}
              className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoExecute}
              onChange={(e) => setAutoExecute(e.target.checked)}
              className="accent-amber-400"
            />
            <span>{t.teamRaceAutoExec}</span>
          </label>

          <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={launching || twins.length < 2}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs disabled:opacity-50"
            >
              {launching ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FlaskConical className="w-3.5 h-3.5" />
              )}
              {launching ? t.teamRaceLaunching : t.teamRaceLaunchBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
