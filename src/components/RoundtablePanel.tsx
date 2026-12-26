'use client';

import {
  Compass,
  Loader2,
  MessageSquare,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Swords,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { CAPABILITY_TIERS, UI_COPY } from '@/lib/i18n';
import type { RoundtableStarterTopic } from '@/lib/roundtable-topics';
import type { RoundtableRoundResult, RoundtableTurn } from '@/lib/roundtable';
import type { Locale, PublicAgentTwinSummary } from '@/lib/types';
import { SimpleMarkdown } from './SimpleMarkdown';

interface RoundtablePanelProps {
  twins: PublicAgentTwinSummary[];
  locale: Locale;
  initialSelectedIds?: string[];
  onNotify: (msg: string, kind?: 'ok' | 'err' | 'info') => void;
}

export function RoundtablePanel({
  twins,
  locale,
  initialSelectedIds,
  onNotify,
}: RoundtablePanelProps) {
  const t = UI_COPY[locale];

  const [topics, setTopics] = useState<RoundtableStarterTopic[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (initialSelectedIds && initialSelectedIds.length >= 2) {
      return initialSelectedIds.slice(0, 4);
    }
    return twins.slice(0, 3).map((tw) => tw.id);
  });
  const [topicText, setTopicText] = useState('');
  const [rounds, setRounds] = useState<RoundtableRoundResult[]>([]);
  const [followUpText, setFollowUpText] = useState('');
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (initialSelectedIds && initialSelectedIds.length >= 2) {
      setSelectedIds(initialSelectedIds.slice(0, 4));
    }
  }, [initialSelectedIds]);

  useEffect(() => {
    setSelectedIds((prev) => {
      const valid = prev.filter((id) => twins.some((tw) => tw.id === id));
      if (valid.length >= 2) return valid;
      return twins.slice(0, Math.min(3, twins.length)).map((tw) => tw.id);
    });
  }, [twins]);

  useEffect(() => {
    fetch('/api/topics', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { topics: [] }))
      .then((d: { topics?: RoundtableStarterTopic[] }) => {
        setTopics(d.topics ?? []);
      })
      .catch(() => setTopics([]));
  }, []);

  const toggleGuest = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  };

  const applyStarterTopic = (starter: RoundtableStarterTopic) => {
    setTopicText(starter.prompt[locale]);
    const validSuggested = starter.suggestedTwinIds.filter((id) =>
      twins.some((tw) => tw.id === id)
    );
    if (validSuggested.length >= 2) {
      setSelectedIds(validSuggested.slice(0, 4));
    }
    onNotify(
      locale === 'zh'
        ? `已填入议题「${starter.title.zh}」并匹配嘉宾`
        : `Loaded topic "${starter.title.en}" with suggested guests`,
      'info'
    );
  };

  const runRound = async (params: {
    topic: string;
    followUpPrompt?: string;
    priorTurns?: RoundtableTurn[];
    roundNumber: number;
  }) => {
    if (selectedIds.length < 2) {
      onNotify(
        locale === 'zh' ? '请至少选择 2 位圆桌嘉宾' : 'Please select at least 2 guests',
        'err'
      );
      return;
    }
    setRunning(true);
    try {
      const res = await fetch('/api/roundtable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: params.topic,
          twinIds: selectedIds,
          followUpPrompt: params.followUpPrompt,
          priorTurns: params.priorTurns?.map((turn) => ({
            twinId: turn.twinId,
            twinName: turn.twinName,
            content: turn.content,
          })),
          round: params.roundNumber,
          locale,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Roundtable execution failed');
      }
      const nextRound: RoundtableRoundResult = {
        round: Number(data.round ?? params.roundNumber),
        topic: String(data.topic ?? params.topic),
        followUpPrompt: data.followUpPrompt ? String(data.followUpPrompt) : undefined,
        turns: Array.isArray(data.turns) ? (data.turns as RoundtableTurn[]) : [],
      };
      setRounds((prev) =>
        params.roundNumber === 1 ? [nextRound] : [...prev, nextRound]
      );
      setFollowUpText('');
      onNotify(
        locale === 'zh'
          ? `第 ${nextRound.round} 轮圆桌碰撞完成`
          : `Round ${nextRound.round} complete`,
        'ok'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Roundtable failed', 'err');
    } finally {
      setRunning(false);
    }
  };

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicText.trim()) return;
    void runRound({
      topic: topicText.trim(),
      roundNumber: 1,
    });
  };

  const handleFollowUp = (customChallenge?: string) => {
    if (rounds.length === 0) return;
    const latest = rounds[rounds.length - 1];
    const prompt = (customChallenge ?? followUpText).trim();
    void runRound({
      topic: rounds[0].topic,
      followUpPrompt: prompt || undefined,
      priorTurns: latest.turns,
      roundNumber: rounds.length + 1,
    });
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#0B0F17]">
      <div className="max-w-6xl mx-auto p-6 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-lg font-bold text-slate-50 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              {t.roundtableTitle}
            </h1>
            <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
              {t.roundtableSubtitle}
            </p>
          </div>
          {rounds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setRounds([]);
                setFollowUpText('');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.roundtableResetBtn}
            </button>
          )}
        </div>

        {/* Starter Topics (Downgraded from old Arena benchmarks) */}
        {topics.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-sky-300">
              <Compass className="w-3.5 h-3.5" />
              <span>{t.starterTopicsTitle}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {topics.map((starter) => (
                <button
                  key={starter.id}
                  type="button"
                  onClick={() => applyStarterTopic(starter)}
                  className="text-left rounded-xl border border-slate-800 hover:border-sky-400/50 bg-[#101725] hover:bg-[#131D2E] p-3 transition-colors space-y-1.5"
                >
                  <span className="inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
                    {starter.category[locale]}
                  </span>
                  <div className="text-xs font-medium text-slate-100 leading-snug line-clamp-2">
                    {starter.title[locale]}
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Guest Picker + Topic Form */}
        <form
          onSubmit={handleStart}
          className="rounded-xl border border-slate-800 bg-[#0E1420] p-5 space-y-4"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-400" />
                {t.roundtablePickGuests} ({selectedIds.length}/4)
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {twins.map((tw) => {
                const active = selectedIds.includes(tw.id);
                return (
                  <button
                    key={tw.id}
                    type="button"
                    disabled={!active && selectedIds.length >= 4}
                    onClick={() => toggleGuest(tw.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs transition-colors disabled:opacity-40 ${
                      active
                        ? 'bg-amber-500/20 border-amber-400/55 text-amber-100'
                        : 'bg-[#090D14] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <span className="font-medium truncate max-w-[200px]">{tw.name}</span>
                    {tw.currentMbti && (
                      <span className="font-mono text-[10px] text-sky-300">{tw.currentMbti}</span>
                    )}
                    {tw.age !== undefined && (
                      <span className="font-mono text-[10px] text-slate-400">
                        {tw.age}
                        {t.ageUnit}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-200">
              {t.roundtableTopicLabel}
            </label>
            <textarea
              required
              rows={3}
              value={topicText}
              onChange={(e) => setTopicText(e.target.value)}
              placeholder={t.roundtableTopicPlaceholder}
              className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="submit"
              disabled={running || selectedIds.length < 2 || !topicText.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs disabled:opacity-50"
            >
              {running ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <MessageSquare className="w-3.5 h-3.5" />
              )}
              {running ? t.roundtableRunningBtn : t.roundtableStartBtn}
            </button>
          </div>
        </form>

        {/* Roundtable Thread */}
        {rounds.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 py-14 px-6 text-center text-xs text-slate-400">
            {t.roundtableEmpty}
          </div>
        ) : (
          <div className="space-y-6">
            {rounds.map((r) => (
              <section key={r.round} className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40">
                    Round {r.round}
                  </span>
                  <span className="text-xs text-slate-300">
                    {r.followUpPrompt ? r.followUpPrompt : r.topic}
                  </span>
                </div>
                <div
                  className={`grid grid-cols-1 gap-4 ${
                    r.turns.length >= 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
                  }`}
                >
                  {r.turns.map((turn) => (
                    <article
                      key={`${r.round}-${turn.twinId}`}
                      className="rounded-xl border border-slate-800 bg-[#101725] p-4 space-y-3 flex flex-col"
                    >
                      <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-800/80">
                        <div className="min-w-0">
                          <h3 className="text-xs font-semibold text-slate-100 truncate">
                            {turn.twinName}
                          </h3>
                          <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                            {CAPABILITY_TIERS[turn.capabilityLevel][locale].split('·')[0].trim()}
                            {turn.currentMbti ? ` · ${turn.currentMbti}` : ''}
                            {turn.age !== undefined ? ` · ${turn.age}${t.ageUnit}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {turn.leakBlocked && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40">
                              <ShieldAlert className="w-2.5 h-2.5" />
                              IP Guard
                            </span>
                          )}
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900 text-slate-400 border border-slate-800">
                            {turn.adapterKind}
                          </span>
                        </div>
                      </div>
                      <div className="flex-1 text-xs">
                        <SimpleMarkdown content={turn.content} />
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ))}

            {/* Follow-Up / Cross-Challenge Controls */}
            <div className="rounded-xl border border-violet-500/30 bg-[#0E1422] p-4 space-y-3">
              <label className="block text-xs font-semibold text-violet-200">
                {t.roundtableFollowUpLabel}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  value={followUpText}
                  onChange={(e) => setFollowUpText(e.target.value)}
                  placeholder={t.roundtableFollowUpPlaceholder}
                  className="flex-1 rounded-lg bg-[#090D14] border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                />
                <button
                  type="button"
                  disabled={running}
                  onClick={() => handleFollowUp()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/50 text-xs font-semibold text-violet-100 disabled:opacity-50"
                >
                  {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <MessageSquare className="w-3.5 h-3.5" />}
                  {t.roundtableFollowUpBtn}
                </button>
                <button
                  type="button"
                  disabled={running}
                  onClick={() =>
                    handleFollowUp(
                      locale === 'zh'
                        ? '请各位直接指出彼此假设里最危险的盲区，允许直接反驳对方。'
                        : 'Directly challenge the riskiest blind spot in each other’s reasoning.'
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-xs font-semibold text-amber-100 disabled:opacity-50"
                >
                  <Swords className="w-3.5 h-3.5" />
                  {t.roundtableChallengeBtn}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
