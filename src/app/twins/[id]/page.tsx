import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  Award,
  Briefcase,
  Globe,
  MessageSquare,
  Sparkles,
  Star,
  Terminal,
} from 'lucide-react';
import { CopyBadgeButton } from '@/components/CopyBadgeButton';
import { getAgentTwin, toPublicTwinSummary } from '@/lib/agent-twins';
import {
  AGE_STAGES,
  CAPABILITY_TIERS,
  getBloodLabel,
  getIndustryLabel,
  getProfessionLabel,
  getZodiacLabel,
} from '@/lib/i18n';
import { getSiteBaseUrl } from '@/lib/site-url';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function loadPublicTwin(id: string) {
  try {
    const raw = getAgentTwin(id, { sanitizePublic: true });
    if (!raw || raw.visibility !== 'public') return null;
    return toPublicTwinSummary(raw);
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const twin = loadPublicTwin(id);
  const baseUrl = getSiteBaseUrl();

  if (!twin) {
    return {
      title: 'Twin Not Found · FateOps',
      description: 'Requested AI Digital Twin public card was not found.',
    };
  }

  const originLabel =
    twin.twinOrigin === 'community_pr'
      ? 'Community PR Twin'
      : twin.twinOrigin === 'sample_template'
        ? 'Sample Template'
        : 'AI Digital Twin';
  const title = `${twin.name} (${twin.capabilityLevel} · ${originLabel}) — FateOps`;
  const description = `${twin.tagline} · ${getIndustryLabel(twin.industryId, 'en')} / ${getProfessionLabel(twin.industryId, twin.professionId, 'en')}. Route via OpenAI-compatible Lease Gateway or explore in FateOps Talent Hub.`;
  const canonicalUrl = `${baseUrl}/twins/${encodeURIComponent(twin.id)}`;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: 'FateOps',
      type: 'profile',
    },
    twitter: {
      card: 'summary',
      title,
      description,
    },
  };
}

export default async function PublicTwinCardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const twin = loadPublicTwin(id);
  if (!twin) notFound();

  const baseUrl = getSiteBaseUrl();
  const origin = twin.twinOrigin ?? (twin.isDemo ? 'sample_template' : 'local_user');
  const isSample = origin === 'sample_template';
  const isCommunity = origin === 'community_pr';
  const stageDef = twin.ageStage ? AGE_STAGES[twin.ageStage] : undefined;
  const badgePath = `/api/badge/${encodeURIComponent(twin.id)}`;
  const curlExample = `curl -X POST "${baseUrl}/api/v1/chat/completions" \\\n  -H "Authorization: Bearer fo_lease_YOUR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"model":"fateops/${twin.id}","stream":true,"messages":[{"role":"user","content":"Hello"}]}'`;

  return (
    <div className="h-screen overflow-y-auto bg-[#0B0F17] text-slate-100">
      <div className="max-w-4xl mx-auto px-6 py-10 space-y-6">
        {/* Top Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-sky-300 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            返回 FateOps 人才库 / Back to Talent Hub
          </Link>
          <div className="flex items-center gap-2">
            <CopyBadgeButton
              twinId={twin.id}
              twinName={twin.name}
              baseUrl={baseUrl}
              label="复制 README 徽章 / Copy README Badge"
              copiedLabel="已复制徽章 Markdown / Copied!"
            />
            <Link
              href={`/?hire=${encodeURIComponent(twin.id)}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-xs font-semibold text-emerald-200 transition-colors"
            >
              在工作台雇佣或签发密钥 / Hire &amp; Lease
            </Link>
          </div>
        </div>

        {/* Honest Sample Template Notice */}
        {isSample && (
          <div className="rounded-xl border border-amber-500/35 bg-amber-950/25 px-4 py-3 text-xs text-amber-100 leading-relaxed">
            <strong className="font-semibold text-amber-200">
              框架示例模板 / Sample Template：
            </strong>{' '}
            本角色为基于公开思维模型提炼并匿名化的 FateOps 示例模板，用于演示多轮对话、圆桌碰撞与 OpenAI/SSE 租约路由机制，并非真实人物本人。
            <span className="block text-amber-200/80 mt-0.5">
              Anonymized archetype inspired by public mental models — showcases dialogue, Roundtable collisions, and lease routing, not a real person.
            </span>
          </div>
        )}

        {/* Hero Card */}
        <section className="rounded-2xl border border-slate-800 bg-[#101725] p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-50">{twin.name}</h1>
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/35">
                  {twin.capabilityLevel} · {CAPABILITY_TIERS[twin.capabilityLevel].zh} /{' '}
                  {CAPABILITY_TIERS[twin.capabilityLevel].en}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <Briefcase className="w-3.5 h-3.5 text-sky-400" />
                <span>
                  {getIndustryLabel(twin.industryId, 'zh')} ·{' '}
                  {getProfessionLabel(twin.industryId, twin.professionId, 'zh')}
                </span>
                <span className="text-slate-600">|</span>
                <span>
                  {getIndustryLabel(twin.industryId, 'en')} ·{' '}
                  {getProfessionLabel(twin.industryId, twin.professionId, 'en')}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isSample && (
                <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-200 border border-amber-400/45">
                  框架示例模板 / Sample Template
                </span>
              )}
              {isCommunity && (
                <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-200 border border-sky-400/45">
                  社区 PR 认证 / Community PR
                </span>
              )}
              {twin.stats.isGoldEmployee && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/50">
                  <Award className="w-3.5 h-3.5 text-amber-300" />
                  金牌员工 / Gold Employee
                </span>
              )}
            </div>
          </div>

          <p className="text-sm text-slate-200 leading-relaxed">{twin.tagline}</p>

          {/* Dynamic SVG Badge Preview */}
          <div className="pt-2 flex flex-wrap items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={badgePath} alt={`FateOps badge for ${twin.name}`} className="h-6" />
            <span className="text-[11px] font-mono text-slate-500">
              ID: <code className="text-slate-300">{twin.id}</code>
            </span>
          </div>

          {/* Specialties */}
          {twin.specialties.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {twin.specialties.map((sp) => (
                <span
                  key={sp}
                  className="text-xs px-2 py-0.5 rounded-md bg-slate-900 text-slate-300 border border-slate-800"
                >
                  #{sp}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Two-Column Details: Persona + Arena / Reviews */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="rounded-xl border border-slate-800 bg-[#0E1420] p-5 space-y-3">
            <h2 className="text-xs font-mono uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              动态人设与命理层 / Dynamic Persona Layer
            </h2>
            <dl className="grid grid-cols-2 gap-2.5 text-xs">
              {twin.age !== undefined && (
                <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-2.5">
                  <dt className="text-slate-500 text-[11px]">年龄 / Age</dt>
                  <dd className="text-slate-100 font-mono mt-0.5">{twin.age}</dd>
                </div>
              )}
              {twin.currentMbti && (
                <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-2.5">
                  <dt className="text-slate-500 text-[11px]">动态 MBTI</dt>
                  <dd className="text-sky-200 font-mono mt-0.5">{twin.currentMbti}</dd>
                </div>
              )}
              {twin.zodiac && (
                <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-2.5">
                  <dt className="text-slate-500 text-[11px]">星座 / Zodiac</dt>
                  <dd className="text-violet-200 mt-0.5">
                    {getZodiacLabel(twin.zodiac, 'zh')} / {getZodiacLabel(twin.zodiac, 'en')}
                  </dd>
                </div>
              )}
              {twin.bloodType && twin.bloodType !== 'Unknown' && (
                <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-2.5">
                  <dt className="text-slate-500 text-[11px]">血型 / Blood Type</dt>
                  <dd className="text-slate-200 mt-0.5">{getBloodLabel(twin.bloodType, 'en')}</dd>
                </div>
              )}
            </dl>
            {stageDef && (
              <div className="rounded-lg bg-slate-900/60 border border-slate-800 p-3 text-xs text-slate-300 space-y-1">
                <div className="font-semibold text-slate-200">
                  {stageDef.label.zh} · {stageDef.label.en}
                </div>
                <p className="text-slate-400">{stageDef.mentalModel.zh}</p>
                <p className="text-slate-500 text-[11px]">{stageDef.mentalModel.en}</p>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-800 bg-[#0E1420] p-5 space-y-3">
            <h2 className="text-xs font-mono uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5" />
              真实口碑与社区来源 / Ratings &amp; Origin
            </h2>

            <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3.5 text-xs flex items-center justify-between">
              <span className="text-slate-400">真实使用者口碑 / User Rating</span>
              {twin.stats.employerRatingAvg !== null ? (
                <span className="inline-flex items-center gap-1 font-mono text-amber-300 font-semibold">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {twin.stats.employerRatingAvg.toFixed(2)} ({twin.stats.employerReviewCount})
                </span>
              ) : (
                <span className="text-slate-500 font-mono">No user ratings yet</span>
              )}
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3.5 text-xs text-slate-400 leading-relaxed">
              无 AI 裁判打分——你可以在工作台直接与该分身展开 1对1 多轮对话，或拉进无裁判圆桌与多位分身碰撞灵感。
            </div>

            {twin.communityMeta && (
              <div className="rounded-lg border border-sky-500/25 bg-sky-950/15 p-3.5 text-xs space-y-1.5">
                <div className="font-semibold text-sky-200 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5" />
                  社区创作者信息 / Community Creator
                </div>
                {twin.communityMeta.authorHandle && (
                  <div className="text-slate-300 font-mono">
                    Author: {twin.communityMeta.authorHandle}
                  </div>
                )}
                {twin.communityMeta.integrationNotes && (
                  <p className="text-slate-400">{twin.communityMeta.integrationNotes}</p>
                )}
                <div className="flex flex-wrap gap-3 pt-1">
                  {twin.communityMeta.repoUrl && (
                    <a
                      href={twin.communityMeta.repoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sky-300 hover:underline"
                    >
                      Repository ↗
                    </a>
                  )}
                  {twin.communityMeta.contactUrl && (
                    <a
                      href={twin.communityMeta.contactUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sky-300 hover:underline"
                    >
                      Contact ↗
                    </a>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* OpenAI / SSE Lease Gateway Quick Integration */}
        <section className="rounded-xl border border-slate-800 bg-[#0E1420] p-5 space-y-3">
          <h2 className="text-xs font-mono uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
            <Terminal className="w-3.5 h-3.5" />
            OpenAI / SSE 租约网关接入 / OpenAI-Compatible Lease Gateway
          </h2>
          <p className="text-xs text-slate-400">
            在 FateOps 工作台签发可吊销的 <code className="text-slate-200">fo_lease_xxx</code>{' '}
            密钥后，可直接通过标准 OpenAI / SSE 接口接入 Cursor、Claude Code、Dify 或 n8n，受保护内核与上游凭据永不外泄。
          </p>
          <pre className="rounded-lg bg-[#090D14] border border-slate-800 p-3.5 text-[11px] font-mono text-slate-200 overflow-x-auto">
            <code>{curlExample}</code>
          </pre>
        </section>
      </div>
    </div>
  );
}
