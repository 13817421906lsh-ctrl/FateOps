'use client';

import {
  ArrowLeft,
  Award,
  Clock,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  Package,
  Plug,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  AGE_STAGES,
  CAPABILITY_TIERS,
  RATING_DIMENSIONS,
  UI_COPY,
  getIndustryLabel,
  getProfessionLabel,
  getZodiacLabel,
} from '@/lib/i18n';
import { CopyBadgeButton } from './CopyBadgeButton';
import { SimpleMarkdown } from './SimpleMarkdown';
import type {
  ArenaBenchmarkCase,
  GatewayAuditEntry,
  GatewayAuditSummary,
  Locale,
  PublicAgentTwinSummary,
  PublicTwinLeaseSummary,
  TwinLeaseLifecycleStatus,
} from '@/lib/types';

type IntegrationToolTab = 'curl' | 'cursor' | 'claude' | 'dify' | 'n8n';
type LeaseExpiryPreset = 'never' | '24h' | '7d' | '30d' | 'custom';

function getClientLeaseStatus(lease: PublicTwinLeaseSummary): TwinLeaseLifecycleStatus {
  if (lease.revoked) return 'revoked';
  if (lease.expiresAt) {
    const ms = Date.parse(lease.expiresAt);
    if (!Number.isFinite(ms) || ms <= Date.now()) return 'expired';
  }
  if (typeof lease.maxCalls === 'number' && lease.maxCalls > 0 && lease.usedCalls >= lease.maxCalls) {
    return 'exhausted';
  }
  return 'active';
}

function formatExpiryLabel(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
}

interface TwinHirePanelProps {
  twin: PublicAgentTwinSummary;
  locale: Locale;
  onBack: () => void;
  onTwinUpdated: (twin: PublicAgentTwinSummary) => void;
  onExportTwin?: (twin: PublicAgentTwinSummary) => void;
  onNotify: (msg: string, kind?: 'ok' | 'err' | 'info') => void;
}

export function TwinHirePanel({
  twin,
  locale,
  onBack,
  onTwinUpdated,
  onExportTwin,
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

  // Deploy to My Agent (Lease API Key management & Gateway Audit Log)
  const [leases, setLeases] = useState<PublicTwinLeaseSummary[]>([]);
  const [leaseLabel, setLeaseLabel] = useState('');
  const [leaseMaxCalls, setLeaseMaxCalls] = useState('');
  const [leaseExpiryPreset, setLeaseExpiryPreset] = useState<LeaseExpiryPreset>('never');
  const [leaseCustomExpiry, setLeaseCustomExpiry] = useState('');
  const [issuingLease, setIssuingLease] = useState(false);
  const [newlyIssuedKey, setNewlyIssuedKey] = useState<string | null>(null);
  const [originUrl, setOriginUrl] = useState('http://localhost:3000');
  const [snippetTab, setSnippetTab] = useState<IntegrationToolTab>('curl');

  const [auditEntries, setAuditEntries] = useState<GatewayAuditEntry[]>([]);
  const [auditSummary, setAuditSummary] = useState<GatewayAuditSummary>({
    totalCalls: 0,
    leakBlockedCount: 0,
    deniedCount: 0,
    errorCount: 0,
  });
  const [auditLoading, setAuditLoading] = useState(false);

  // v1.2.0 — Arena Blind Benchmark Verification
  const [arenaCases, setArenaCases] = useState<ArenaBenchmarkCase[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [runningArena, setRunningArena] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      setOriginUrl(window.location.origin);
    }
  }, []);

  const loadLeases = useCallback(async () => {
    try {
      const res = await fetch(`/api/twins/${encodeURIComponent(twin.id)}/leases`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = (await res.json()) as { leases?: PublicTwinLeaseSummary[] };
      setLeases(data.leases ?? []);
    } catch {
      // Ignore transient network errors
    }
  }, [twin.id]);

  const loadAudit = useCallback(async () => {
    setAuditLoading(true);
    try {
      const res = await fetch(`/api/twins/${encodeURIComponent(twin.id)}/audit?limit=25`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        entries?: GatewayAuditEntry[];
        summary?: GatewayAuditSummary;
      };
      setAuditEntries(data.entries ?? []);
      if (data.summary) setAuditSummary(data.summary);
    } catch {
      // Ignore transient network errors
    } finally {
      setAuditLoading(false);
    }
  }, [twin.id]);

  const handleClearAudit = async () => {
    try {
      const res = await fetch(`/api/twins/${encodeURIComponent(twin.id)}/audit`, {
        method: 'DELETE',
      });
      if (!res.ok) return;
      await loadAudit();
      onNotify(locale === 'zh' ? '已清空本地网关审计日志' : 'Cleared local audit log', 'info');
    } catch {
      onNotify(locale === 'zh' ? '清空失败' : 'Failed to clear audit log', 'err');
    }
  };

  useEffect(() => {
    setNewlyIssuedKey(null);
    void loadLeases();
    void loadAudit();
  }, [loadLeases, loadAudit]);

  useEffect(() => {
    fetch('/api/arena', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { cases: [] }))
      .then((d: { cases?: ArenaBenchmarkCase[] }) => {
        const list = d.cases ?? [];
        setArenaCases(list);
        if (list.length > 0) {
          const defaultCase =
            twin.industryId === 'engineering_construction'
              ? list.find((c) => c.id.includes('mep'))?.id ?? list[0].id
              : twin.industryId === 'software_security'
                ? list.find((c) => c.id.includes('sec'))?.id ?? list[0].id
                : twin.industryId === 'legal_finance'
                  ? list.find((c) => c.id.includes('legal'))?.id ?? list[0].id
                  : twin.industryId === 'growth_marketing'
                    ? list.find((c) => c.id.includes('gtm'))?.id ?? list[0].id
                    : twin.industryId === 'research_strategy'
                      ? list.find((c) => c.id.includes('equity'))?.id ?? list[0].id
                      : list[0].id;
          setSelectedCaseId((prev) => prev || defaultCase);
        }
      })
      .catch(() => undefined);
  }, [twin.industryId]);

  const handleRunArena = async () => {
    if (!selectedCaseId) return;
    setRunningArena(true);
    try {
      const res = await fetch(`/api/twins/${encodeURIComponent(twin.id)}/arena`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caseId: selectedCaseId, locale }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Arena verification failed');
      onTwinUpdated(data.twin as PublicAgentTwinSummary);
      setDeliverable(String(data.deliverable ?? ''));
      setExecutionMode(`arena:${data.verification?.adapterKind ?? 'verified'}`);
      onNotify(
        locale === 'zh'
          ? `已完成 Arena 验真：${Math.round((data.verification?.passRate ?? 0) * 100)}% 通过`
          : `Arena verified: ${Math.round((data.verification?.passRate ?? 0) * 100)}% pass rate`,
        'ok'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Arena verification failed', 'err');
    } finally {
      setRunningArena(false);
    }
  };

  const handleIssueLease = async () => {
    setIssuingLease(true);
    try {
      let expiresAt: string | undefined;
      if (leaseExpiryPreset === '24h') {
        expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      } else if (leaseExpiryPreset === '7d') {
        expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      } else if (leaseExpiryPreset === '30d') {
        expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      } else if (leaseExpiryPreset === 'custom' && leaseCustomExpiry.trim()) {
        const parsed = new Date(leaseCustomExpiry);
        if (!Number.isNaN(parsed.getTime())) {
          expiresAt = parsed.toISOString();
        }
      }

      const res = await fetch(`/api/twins/${encodeURIComponent(twin.id)}/leases`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: leaseLabel.trim() || undefined,
          mode: leaseExpiryPreset === '30d' ? 'monthly_lease' : 'per_task',
          maxCalls: leaseMaxCalls.trim() ? Number(leaseMaxCalls) : undefined,
          expiresAt,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || (locale === 'zh' ? '签发密钥失败' : 'Failed to issue lease key'));
      setNewlyIssuedKey(String(data.plainKey ?? ''));
      setLeaseLabel('');
      setLeaseMaxCalls('');
      setLeaseExpiryPreset('never');
      setLeaseCustomExpiry('');
      await loadLeases();
      onNotify(
        locale === 'zh' ? '已签发 fo_lease_ 租约密钥' : 'Issued fo_lease_ API key',
        'ok'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : (locale === 'zh' ? '签发失败' : 'Issue failed'), 'err');
    } finally {
      setIssuingLease(false);
    }
  };

  const handleRevokeLease = async (leaseId: string) => {
    try {
      const res = await fetch(
        `/api/twins/${encodeURIComponent(twin.id)}/leases?leaseId=${encodeURIComponent(leaseId)}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || (locale === 'zh' ? '吊销失败' : 'Failed to revoke lease key'));
      await loadLeases();
      onNotify(locale === 'zh' ? '已吊销该租约密钥' : 'Revoked lease key', 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : (locale === 'zh' ? '吊销失败' : 'Revoke failed'), 'err');
    }
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(locale === 'zh' ? `已复制 ${label}` : `Copied ${label}`, 'ok');
    } catch {
      onNotify(locale === 'zh' ? '复制失败，请手动复制' : 'Copy failed', 'err');
    }
  };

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
      if (!res.ok) throw new Error(data.error || (locale === 'zh' ? '派单执行失败' : 'Task dispatch failed'));
      setDeliverable(String(data.content ?? ''));
      setExecutionMode(String(data.adapterKind ?? 'preview'));
      onNotify(
        locale === 'zh'
          ? '分身交付已完成，请在右侧提交真实评分'
          : 'Deliverable ready. Submit your real rating below.',
        'ok'
      );
      void loadAudit();
    } catch (err) {
      void loadAudit();
      onNotify(err instanceof Error ? err.message : (locale === 'zh' ? '派单失败' : 'Dispatch failed'), 'err');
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
      if (!res.ok) throw new Error(data.error || (locale === 'zh' ? '提交评价失败' : 'Failed to submit rating'));
      onTwinUpdated(data.twin as PublicAgentTwinSummary);
      setComment('');
      onNotify(
        locale === 'zh'
          ? '真实评价已记录，星级与金牌进度已更新'
          : 'Rating recorded and Gold progress updated',
        'ok'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : (locale === 'zh' ? '提交评价失败' : 'Submit rating failed'), 'err');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleDim = (id: string) => {
    setDimensions((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const gatewayBaseUrl = `${originUrl}/api/v1`;
  const gatewayModel = `fateops/${twin.id}`;
  const displayApiKey =
    newlyIssuedKey || leases.find((l) => !l.revoked)?.keyMasked || 'fo_lease_YOUR_KEY';
  const snippetMap: Record<IntegrationToolTab, string> = {
    curl: `curl -X POST "${gatewayBaseUrl}/chat/completions" \\\n  -H "Authorization: Bearer ${displayApiKey}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"model":"${gatewayModel}","messages":[{"role":"user","content":"Hello"}]}'`,
    cursor: `{\n  "openaiBaseUrl": "${gatewayBaseUrl}",\n  "apiKey": "${displayApiKey}",\n  "model": "${gatewayModel}"\n}`,
    claude: `export OPENAI_BASE_URL="${gatewayBaseUrl}"\nexport OPENAI_API_KEY="${displayApiKey}"\nexport FATEOPS_TWIN_MODEL="${gatewayModel}"`,
    dify: `Model Provider: OpenAI-API-compatible\nModel Name: ${gatewayModel}\nAPI Key: ${displayApiKey}\nAPI Endpoint URL: ${gatewayBaseUrl}`,
    n8n: `Node: HTTP Request (POST)\nURL: ${gatewayBaseUrl}/chat/completions\nHeader Authorization: Bearer ${displayApiKey}\nHeader Content-Type: application/json\nBody (JSON):\n{\n  "model": "${gatewayModel}",\n  "messages": [{ "role": "user", "content": "{{ $json.prompt }}" }]\n}`,
  };
  const snippetTabs: Array<{ id: IntegrationToolTab; label: string }> = [
    { id: 'curl', label: 'curl' },
    { id: 'cursor', label: 'Cursor' },
    { id: 'claude', label: 'Claude Code' },
    { id: 'dify', label: 'Dify' },
    { id: 'n8n', label: 'n8n' },
  ];
  const activeSnippet = snippetMap[snippetTab];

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
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-100 truncate">{twin.name}</h2>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
                {CAPABILITY_TIERS[twin.capabilityLevel][locale]}
              </span>
              {(twin.twinOrigin === 'sample_template' || twin.isDemo) && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-200 border border-amber-400/40">
                  {t.sampleTemplateBadge}
                </span>
              )}
              {twin.twinOrigin === 'community_pr' && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-200 border border-sky-400/40">
                  {t.communityPrBadge}
                </span>
              )}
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

        <div className="flex flex-wrap items-center gap-2">
          {twin.visibility === 'public' && (
            <>
              <CopyBadgeButton
                twinId={twin.id}
                twinName={twin.name}
                baseUrl={originUrl}
                label={t.copyBadgeBtn}
                copiedLabel={t.copyBadgeCopied}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-medium text-slate-200 transition-colors"
              />
              <Link
                href={`/twins/${encodeURIComponent(twin.id)}`}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-medium text-sky-200 transition-colors"
              >
                <ExternalLink className="w-3 h-3" />
                {t.publicCardLink}
              </Link>
            </>
          )}
          {onExportTwin && (
            <button
              type="button"
              onClick={() => onExportTwin(twin)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-medium text-slate-200 transition-colors"
            >
              <Package className="w-3.5 h-3.5 text-sky-300" />
              {t.exportPkgBtn}
            </button>
          )}
          <div className="text-xs font-mono text-amber-300">
            {twin.stats.employerRatingAvg !== null
              ? `★ ${twin.stats.employerRatingAvg.toFixed(2)} (${twin.stats.employerReviewCount} ${t.employerReviews})`
              : t.noEmployerReviews}
          </div>
        </div>
      </div>

      {(twin.twinOrigin === 'sample_template' || twin.isDemo) && (
        <div className="px-6 py-2 bg-amber-950/30 border-b border-amber-500/25 text-[11px] text-amber-200/90">
          {t.sampleTemplateNotice}
        </div>
      )}

      {/* Main 2-column Workbench */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Left: Dispatch + Deliverable + Deploy to My Agent */}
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
              <SimpleMarkdown content={deliverable} />
            ) : (
              <div className="text-xs text-slate-500 py-8 text-center">{t.deliverableEmpty}</div>
            )}
          </div>

          {/* Deploy to My Agent (OpenAI-Compatible Lease Gateway) */}
          <div className="rounded-xl border border-indigo-500/30 bg-[#0E1422] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-indigo-200 flex items-center gap-1.5">
                <Plug className="w-3.5 h-3.5 text-indigo-400" />
                {t.deploySectionTitle}
              </h3>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                OpenAI /v1
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">{t.deploySectionDesc}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              <input
                value={leaseLabel}
                onChange={(e) => setLeaseLabel(e.target.value)}
                placeholder={t.leaseLabelPlaceholder}
                className="rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
              />
              <input
                type="number"
                min={1}
                value={leaseMaxCalls}
                onChange={(e) => setLeaseMaxCalls(e.target.value)}
                placeholder={t.leaseMaxCallsLabel}
                className="rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
              />
              <select
                value={leaseExpiryPreset}
                onChange={(e) => setLeaseExpiryPreset(e.target.value as LeaseExpiryPreset)}
                className="rounded-lg bg-[#090D14] border border-slate-700 px-2 py-1.5 text-xs text-slate-100"
              >
                <option value="never">{t.leaseExpiryNever}</option>
                <option value="24h">{t.leaseExpiry24h}</option>
                <option value="7d">{t.leaseExpiry7d}</option>
                <option value="30d">{t.leaseExpiry30d}</option>
                <option value="custom">{t.leaseExpiryCustom}</option>
              </select>
              <button
                type="button"
                onClick={handleIssueLease}
                disabled={issuingLease}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/50 text-xs font-semibold text-indigo-100 disabled:opacity-50"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {issuingLease ? t.issuingLease : t.issueLeaseBtn}
              </button>
            </div>
            {leaseExpiryPreset === 'custom' && (
              <div className="flex items-center gap-2 text-[11px] text-slate-300">
                <span>{t.leaseExpiresAtLabel}:</span>
                <input
                  type="datetime-local"
                  value={leaseCustomExpiry}
                  onChange={(e) => setLeaseCustomExpiry(e.target.value)}
                  className="rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1 text-xs text-slate-100"
                />
              </div>
            )}

            {newlyIssuedKey && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-2.5 space-y-1">
                <div className="text-[11px] text-emerald-200">{t.newKeyNotice}</div>
                <div className="flex items-center justify-between gap-2">
                  <code className="text-[11px] font-mono text-emerald-300 break-all">
                    {newlyIssuedKey}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy(newlyIssuedKey, 'API Key')}
                    className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-[10px] text-emerald-100"
                  >
                    <Copy className="w-3 h-3" />
                    {t.copyBtn}
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-mono">
              <div className="rounded-lg bg-[#090D14] border border-slate-800 px-2.5 py-1.5 flex items-center justify-between gap-2">
                <span className="truncate text-slate-300">Base URL: {gatewayBaseUrl}</span>
                <button
                  type="button"
                  onClick={() => handleCopy(gatewayBaseUrl, 'Base URL')}
                  className="text-indigo-300 hover:text-indigo-200 shrink-0"
                >
                  <Copy className="w-3 h-3" />
                </button>
              </div>
              <div className="rounded-lg bg-[#090D14] border border-slate-800 px-2.5 py-1.5 flex items-center justify-between gap-2">
                <span className="truncate text-slate-300">Model: {gatewayModel}</span>
                <button
                  type="button"
                  onClick={() => handleCopy(gatewayModel, 'Model')}
                  className="text-indigo-300 hover:text-indigo-200 shrink-0"
                >
                  <Copy className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="rounded-lg bg-[#090D14] border border-slate-800 p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label={t.leaseConfigLabel}>
                  {snippetTabs.map((tab) => {
                    const active = snippetTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSnippetTab(tab.id)}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                          active
                            ? 'bg-indigo-500/25 border-indigo-400/50 text-indigo-100'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(activeSnippet, snippetTabs.find((x) => x.id === snippetTab)?.label ?? 'snippet')}
                  className="inline-flex items-center gap-1 text-[10px] text-indigo-300 hover:text-indigo-200"
                >
                  <Copy className="w-3 h-3" />
                  {t.copyBtn}
                </button>
              </div>
              <pre className="text-[10px] font-mono text-slate-300 whitespace-pre-wrap break-all leading-relaxed">
                {activeSnippet}
              </pre>
            </div>

            {leases.length > 0 ? (
              <div className="space-y-1.5">
                {leases.map((lease) => {
                  const status = getClientLeaseStatus(lease);
                  const hasQuota = lease.maxCalls !== undefined && lease.maxCalls > 0;
                  const pct = hasQuota
                    ? Math.min(100, Math.round((lease.usedCalls / (lease.maxCalls as number)) * 100))
                    : 0;
                  const remaining = hasQuota
                    ? Math.max(0, (lease.maxCalls as number) - lease.usedCalls)
                    : 0;
                  const barColor =
                    status === 'revoked' || status === 'exhausted' || pct >= 100
                      ? 'bg-rose-500'
                      : status === 'expired' || pct >= 75
                        ? 'bg-amber-400'
                        : 'bg-emerald-400';

                  const badgeStyle =
                    status === 'active'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : status === 'expired'
                        ? 'bg-amber-500/20 text-amber-300'
                        : status === 'exhausted'
                          ? 'bg-orange-500/20 text-orange-300'
                          : 'bg-rose-500/20 text-rose-300';

                  const badgeText =
                    status === 'active'
                      ? t.activeLeaseBadge
                      : status === 'expired'
                        ? t.expiredBadge
                        : status === 'exhausted'
                          ? t.exhaustedBadge
                          : t.revokedBadge;

                  return (
                    <div
                      key={lease.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#090D14] border border-slate-800 px-2.5 py-2 text-[11px]"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-slate-200">{lease.keyMasked}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded ${badgeStyle}`}>
                            {badgeText}
                          </span>
                          {lease.expiresAt && (
                            <span className="text-[10px] font-mono text-slate-500">
                              {t.leaseExpiresAtLabel}: {formatExpiryLabel(lease.expiresAt)}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
                          <span className="truncate">
                            {lease.label} · {lease.usedCalls}
                            {hasQuota ? `/${lease.maxCalls}` : ''}
                            {locale === 'zh' ? ' 次调用' : ' calls'}
                          </span>
                          {hasQuota && (
                            <span className="font-mono text-slate-400 shrink-0">
                              {pct}% · {t.leaseUsageRemaining} {remaining}
                            </span>
                          )}
                        </div>
                        {hasQuota && (
                          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${barColor}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        )}
                      </div>
                      {status !== 'revoked' && (
                        <button
                          type="button"
                          onClick={() => handleRevokeLease(lease.id)}
                          className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-[10px] text-rose-200"
                        >
                          <Trash2 className="w-3 h-3" />
                          {t.revokeLeaseBtn}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-[11px] text-slate-500">{t.noLeasesYet}</div>
            )}

            {/* Privacy-Safe Gateway Audit Log */}
            <div className="pt-3 border-t border-slate-800/80 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    {t.auditTitle}
                  </span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                    {t.auditCalls}: {auditSummary.totalCalls}
                  </span>
                  {auditSummary.leakBlockedCount > 0 && (
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/40">
                      {t.auditBlocked}: {auditSummary.leakBlockedCount}
                    </span>
                  )}
                  {auditSummary.deniedCount > 0 && (
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-200 border border-rose-500/40">
                      {t.auditDenied}: {auditSummary.deniedCount}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void loadAudit()}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300"
                  >
                    <RefreshCw className={`w-3 h-3 ${auditLoading ? 'animate-spin' : ''}`} />
                    {t.refreshBtn}
                  </button>
                  {auditEntries.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleClearAudit()}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-rose-950/60 border border-slate-700 hover:border-rose-500/40 text-[10px] text-slate-300 hover:text-rose-200"
                    >
                      {t.auditClearBtn}
                    </button>
                  )}
                </div>
              </div>

              {auditEntries.length > 0 ? (
                <div className="max-h-44 overflow-y-auto space-y-1">
                  {auditEntries.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded bg-[#090D14] border border-slate-800/80 px-2.5 py-1.5 text-[10px] font-mono"
                    >
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span
                          className={`px-1 py-0.5 rounded ${
                            ev.status >= 200 && ev.status < 300
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : ev.status === 403
                                ? 'bg-rose-500/15 text-rose-300'
                                : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {ev.status}
                        </span>
                        <span className="text-slate-400">
                          {ev.channel === 'openai_proxy' ? 'OpenAI /v1' : 'Web Hire'}
                        </span>
                        <span className="text-slate-500">{ev.adapterKind}</span>
                        {ev.keyMasked && <span className="text-indigo-300">{ev.keyMasked}</span>}
                        {ev.leakBlocked && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40">
                            <ShieldAlert className="w-2.5 h-2.5" />
                            {t.auditGuardBadge}
                          </span>
                        )}
                      </div>
                      <span className="text-slate-500 shrink-0">
                        {ev.durationMs}ms · {ev.timestamp.slice(11, 19)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-[11px] text-slate-500">{t.auditEmpty}</div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Arena Blind Benchmark + Real User Rating + Evolution & History */}
        <div className="lg:col-span-5 p-5 overflow-y-auto space-y-5 bg-[#0D131F]">
          <div className="rounded-xl border border-emerald-500/30 bg-[#0F1B1D] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-emerald-200 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                {t.arenaCardTitle}
              </h3>
              {twin.arenaVerification && (
                <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/50">
                  {Math.round(twin.arenaVerification.passRate * 100)}% (
                  {twin.arenaVerification.netGainVsBaseline >= 0 ? '+' : ''}
                  {Math.round(twin.arenaVerification.netGainVsBaseline * 100)}% ·{' '}
                  {twin.arenaVerification.falsePositiveCount} FP)
                </span>
              )}
            </div>

            {twin.arenaVerification ? (
              <div className="rounded-lg bg-[#091214] border border-emerald-500/25 px-3 py-2 text-[10px] font-mono text-emerald-200/90 space-y-1">
                <div className="truncate">{twin.arenaVerification.caseTitle}</div>
                <div className="text-slate-400">
                  {twin.arenaVerification.passedCount}/{twin.arenaVerification.totalChecks} checks · SHA-256:{' '}
                  {twin.arenaVerification.resultHash.slice(0, 12)}…
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-slate-400">{t.arenaNotVerifiedYet}</p>
            )}

            <div className="flex items-center gap-2">
              <select
                value={selectedCaseId}
                onChange={(e) => setSelectedCaseId(e.target.value)}
                aria-label={t.arenaSelectCase}
                className="flex-1 min-w-0 rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
              >
                {arenaCases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id} · {c.difficulty}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleRunArena}
                disabled={runningArena || !selectedCaseId}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-xs font-semibold text-emerald-100 disabled:opacity-50"
              >
                {runningArena && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {runningArena ? t.arenaRunningBtn : t.arenaRunBtn}
              </button>
            </div>
          </div>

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
                      {rev.reviewerType === 'employer'
                        ? locale === 'zh'
                          ? '雇主评价'
                          : 'Employer'
                        : locale === 'zh'
                          ? '创建者自测'
                          : 'Creator Self-Test'}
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
