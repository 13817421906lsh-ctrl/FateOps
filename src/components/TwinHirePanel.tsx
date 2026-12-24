'use client';

import {
  ArrowLeft,
  Award,
  Clock,
  Loader2,
  Send,
  Star,
} from 'lucide-react';
import { useState } from 'react';
import {
  AGE_STAGES,
  CAPABILITY_TIERS,
  RATING_DIMENSIONS,
  UI_COPY,
  getIndustryLabel,
  getProfessionLabel,
  getZodiacLabel,
} from '@/lib/i18n';
import type { Locale, PublicAgentTwinSummary } from '@/lib/types';

interface TwinHirePanelProps {
  twin: PublicAgentTwinSummary;
  locale: Locale;
  onBack: () => void;
  onTwinUpdated: (twin: PublicAgentTwinSummary) => void;
  onNotify: (msg: string, kind?: 'ok' | 'err' | 'info') => void;
}

export function TwinHirePanel({
  twin,
  locale,
  onBack,
  onTwinUpdated,
  onNotify,
}: TwinHirePanelProps) {
  const t = UI_COPY[locale];

  const [taskPrompt, setTaskPrompt] = useState('');
  const [running, setRunning] = useState(false);
  const [deliverable, setDeliverable] = useState<string>('');
  const [executionMode, setExecutionMode] = useState<string>('');

  const [reviewerType, setReviewerType] = useState<'employer' | 'creator_self'>('employer');
  const [stars, setStars] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [dimensions, setDimensions] = useState<string[]>(['accuracy', 'actionable']);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskPrompt.trim()) return;
    setRunning(true);
    try {
      const res = await fetch(`/api/twins/${encodeURIComponent(twin.id)}/hire`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: taskPrompt.trim(), locale }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '派单执行失败');
      setDeliverable(String(data.content ?? ''));
      setExecutionMode(String(data.adapterKind ?? 'preview'));
      onNotify(locale === 'zh' ? '分身交付已完成，请在右侧提交真实评分' : 'Deliverable ready. Submit your real rating below.', 'ok');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '派单失败', 'err');
    } finally {
      setRunning(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/twins/${encodeURIComponent(twin.id)}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewerType,
          stars,
          dimensions,
          comment: comment.trim(),
          taskSummary: taskPrompt.trim().slice(0, 80) || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '提交评价失败');
      onTwinUpdated(data.twin as PublicAgentTwinSummary);
      setComment('');
      onNotify(
        locale === 'zh' ? '真实评价已记录，星级与金牌进度已更新' : 'Rating recorded and Gold progress updated',
        'ok'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '提交评价失败', 'err');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleDim = (id: string) => {
    setDimensions((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#0B0F17] overflow-hidden">
      {/* Sub-header */}
      <div className="px-6 py-3 border-b border-slate-800 bg-[#0E1420] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t.backToDir}
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-100 truncate">{twin.name}</h2>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
                {CAPABILITY_TIERS[twin.capabilityLevel][locale]}
              </span>
              {twin.stats.isGoldEmployee && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/50">
                  <Award className="w-3 h-3 text-amber-300" />
                  {t.goldBadge}
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {getIndustryLabel(twin.industryId, locale)} ·{' '}
              {getProfessionLabel(twin.industryId, twin.professionId, locale)}
              {twin.age !== undefined ? ` · ${twin.age}${t.ageUnit}` : ''}
              {twin.currentMbti ? ` · ${twin.currentMbti}` : ''}
              {twin.zodiac ? ` · ${getZodiacLabel(twin.zodiac, locale)}` : ''}
            </div>
          </div>
        </div>

        <div className="text-xs font-mono text-amber-300">
          {twin.stats.employerRatingAvg !== null
            ? `★ ${twin.stats.employerRatingAvg.toFixed(2)} (${twin.stats.employerReviewCount} ${t.employerReviews})`
            : t.noEmployerReviews}
        </div>
      </div>

      {/* Main 2-column Workbench */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Left: Dispatch + Deliverable */}
        <div className="lg:col-span-7 border-r border-slate-800/80 p-5 overflow-y-auto space-y-4">
          <form onSubmit={handleDispatch} className="space-y-3">
            <label className="block text-xs font-semibold text-slate-200">
              {t.taskPromptLabel}
            </label>
            <textarea
              required
              rows={4}
              value={taskPrompt}
              onChange={(e) => setTaskPrompt(e.target.value)}
              placeholder={t.taskPromptPlaceholder}
              className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-400">
                {twin.ageStage ? AGE_STAGES[twin.ageStage].label[locale] : ''}
              </span>
              <button
                type="submit"
                disabled={running}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-xs font-semibold text-emerald-100 disabled:opacity-50"
              >
                {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                {running ? t.runningHire : t.runHireBtn}
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-800 bg-[#0E1420] p-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-slate-200">{t.deliverableTitle}</h3>
              {executionMode && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-sky-300">
                  {executionMode}
                </span>
              )}
            </div>
            {deliverable ? (
              <div className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed font-sans">
                {deliverable}
              </div>
            ) : (
              <div className="text-xs text-slate-500 py-8 text-center">{t.deliverableEmpty}</div>
            )}
          </div>
        </div>

        {/* Right: Real User Rating + Evolution & History */}
        <div className="lg:col-span-5 p-5 overflow-y-auto space-y-5 bg-[#0D131F]">
          <form onSubmit={handleSubmitReview} className="rounded-xl border border-amber-500/25 bg-[#101725] p-4 space-y-3">
            <h3 className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-400" />
              {t.rateSectionTitle}
            </h3>
            <p className="text-[11px] text-slate-400">{t.goldProgressRule}</p>

            <div>
              <label className="block text-[11px] text-slate-300 mb-1">{t.reviewerTypeLabel}</label>
              <select
                value={reviewerType}
                onChange={(e) => setReviewerType(e.target.value as 'employer' | 'creator_self')}
                className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
              >
                <option value="employer">{t.reviewerEmployer}</option>
                <option value="creator_self">{t.reviewerSelf}</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-300 mb-1">{t.starsLabel}</label>
              <div className="flex items-center gap-1.5">
                {([1, 2, 3, 4, 5] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setStars(n)}
                    className={`p-1.5 rounded-md border transition-colors ${
                      n <= stars
                        ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                        : 'bg-slate-900 border-slate-800 text-slate-600'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${n <= stars ? 'fill-amber-400' : ''}`} />
                  </button>
                ))}
                <span className="ml-1 font-mono text-xs text-amber-300">{stars}.0</span>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-300 mb-1">{t.dimensionsLabel}</label>
              <div className="flex flex-wrap gap-1.5">
                {RATING_DIMENSIONS.map((d) => {
                  const active = dimensions.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => toggleDim(d.id)}
                      className={`px-2 py-1 rounded text-[10px] border transition-colors ${
                        active
                          ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400'
                      }`}
                    >
                      {d.label[locale]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-300 mb-1">{t.commentLabel}</label>
              <textarea
                required
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={t.commentPlaceholder}
                className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-xs font-semibold text-amber-100 disabled:opacity-50"
            >
              {submitting ? t.submittingReview : t.submitReviewBtn}
            </button>
          </form>

          {/* Recent Reviews */}
          <div className="space-y-2">
            <h4 className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              {t.recentReviews} ({twin.reviews.length})
            </h4>
            <div className="space-y-2">
              {twin.reviews.slice().reverse().map((rev) => (
                <div key={rev.id} className="rounded-lg border border-slate-800 bg-slate-900/50 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className={rev.reviewerType === 'employer' ? 'text-emerald-300' : 'text-slate-400'}>
                      {rev.reviewerType === 'employer' ? 'Employer' : 'Creator Self-Test'}
                    </span>
                    <span className="text-amber-300">{'★'.repeat(rev.stars)}</span>
                  </div>
                  <p className="text-slate-200 leading-relaxed">{rev.comment}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Persona Evolution Log */}
          {twin.personaEvolutionLog && twin.personaEvolutionLog.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-[11px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {t.evolutionHistory}
              </h4>
              <div className="space-y-1.5">
                {twin.personaEvolutionLog.slice().reverse().map((ev, idx) => (
                  <div key={`${ev.updatedAt}-${idx}`} className="rounded border border-slate-800/80 bg-slate-900/40 px-2.5 py-1.5 text-[11px] text-slate-300">
                    <span className="font-mono text-sky-300">
                      {ev.age !== undefined ? `${ev.age}${t.ageUnit}` : ''} {ev.mbti ?? ''}
                    </span>
                    {ev.note && <span className="text-slate-400"> — {ev.note}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
