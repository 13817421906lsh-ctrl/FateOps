import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FlaskConical,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { listArenaCases, loadArenaCase } from '@/lib/arena-engine';
import { getSiteBaseUrl } from '@/lib/site-url';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function safeLoadCase(caseId: string) {
  try {
    return loadArenaCase(caseId);
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ caseId: string }>;
}): Promise<Metadata> {
  const { caseId } = await params;
  const arenaCase = safeLoadCase(caseId);
  const baseUrl = getSiteBaseUrl();

  if (!arenaCase) {
    return {
      title: 'Arena Case Not Found · FateOps',
      description: 'Requested FateOps Arena benchmark case was not found.',
    };
  }

  const title = `${arenaCase.title} — FateOps Arena Benchmark`;
  const description = `Blind benchmark (${arenaCase.domain}, ${arenaCase.difficulty}) with ${arenaCase.rubricChecks.length} checks and red-herring false-positive traps. Baseline pass rate: ${Math.round(arenaCase.baselinePassRate * 100)}%.`;
  const canonicalUrl = `${baseUrl}/arena/${encodeURIComponent(arenaCase.id)}`;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: 'FateOps',
      type: 'article',
    },
    twitter: {
      card: 'summary',
      title,
      description,
    },
  };
}

export default async function PublicArenaCasePage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  const { caseId } = await params;
  const arenaCase = safeLoadCase(caseId);
  if (!arenaCase) notFound();

  const allCases = listArenaCases();
  const redHerringSet = new Set(arenaCase.redHerringIds);
  const binaryChecks = arenaCase.rubricChecks.filter(
    (c) => c.checkType !== 'red_herring' && !redHerringSet.has(c.id)
  );
  const redHerrings = arenaCase.rubricChecks.filter(
    (c) => c.checkType === 'red_herring' || redHerringSet.has(c.id)
  );

  return (
    <div className="h-screen overflow-y-auto bg-[#0B0F17] text-slate-100">
      <div className="max-w-4xl mx-auto px-6 py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-sky-300 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            返回 FateOps 人才库 / Back to FateOps
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-xs font-semibold text-emerald-200 transition-colors"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            打开工作台发起盲测挑战 / Launch Benchmark
          </Link>
        </div>

        {/* Hero */}
        <section className="rounded-2xl border border-slate-800 bg-[#101725] p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
              Arena · v{arenaCase.version}
            </span>
            <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/35">
              {arenaCase.domain}
            </span>
            <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-200 border border-amber-500/35 uppercase">
              {arenaCase.difficulty}
            </span>
            <span className="text-slate-400">
              Baseline: {Math.round(arenaCase.baselinePassRate * 100)}%
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl font-bold text-slate-50">{arenaCase.title}</h1>

          {arenaCase.recommendedMbti && arenaCase.recommendedMbti.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 text-violet-300 font-mono">
                <Sparkles className="w-3.5 h-3.5" />
                Recommended MBTI:
              </span>
              {arenaCase.recommendedMbti.map((m) => (
                <span
                  key={m}
                  className="px-2 py-0.5 rounded bg-violet-500/15 text-violet-200 border border-violet-500/30 font-mono"
                >
                  {m}
                </span>
              ))}
            </div>
          )}

          {arenaCase.tags && arenaCase.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {arenaCase.tags.map((tag) => (
                <span
                  key={tag}
                  className="text-[11px] px-2 py-0.5 rounded bg-slate-900 text-slate-400 border border-slate-800"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Rubric Dimensions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="rounded-xl border border-slate-800 bg-[#0E1420] p-5 space-y-3">
            <h2 className="text-xs font-mono uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              二元客观评分项 / Binary Rubric Checks ({binaryChecks.length})
            </h2>
            <ul className="space-y-2 text-xs text-slate-300">
              {binaryChecks.map((chk) => (
                <li
                  key={chk.id}
                  className="rounded-lg bg-slate-900/70 border border-slate-800 p-3 space-y-1"
                >
                  <div className="font-mono text-[11px] text-emerald-300">{chk.id}</div>
                  <p className="leading-relaxed">{chk.criterion}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl border border-slate-800 bg-[#0E1420] p-5 space-y-3">
            <h2 className="text-xs font-mono uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              防误报红鲱鱼陷阱 / Red-Herring Traps ({redHerrings.length})
            </h2>
            <p className="text-[11px] text-slate-400">
              用于检测 AI 分身是否盲目“找茬”产生假阳性误报（False Positive）。
            </p>
            <ul className="space-y-2 text-xs text-slate-300">
              {redHerrings.map((rh) => (
                <li
                  key={rh.id}
                  className="rounded-lg bg-amber-950/20 border border-amber-500/25 p-3 space-y-1"
                >
                  <div className="font-mono text-[11px] text-amber-300">{rh.id}</div>
                  <p className="leading-relaxed">{rh.criterion}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Benchmark Brief */}
        <section className="rounded-xl border border-slate-800 bg-[#0E1420] p-5 space-y-3">
          <h2 className="text-xs font-mono uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            基准任务简报 / Benchmark Brief
          </h2>
          <pre className="whitespace-pre-wrap text-xs text-slate-300 leading-relaxed font-sans bg-[#090D14] border border-slate-800 rounded-lg p-4">
            {arenaCase.briefText}
          </pre>
        </section>

        {/* Other Industry Arena Cases */}
        {allCases.length > 1 && (
          <section className="rounded-xl border border-slate-800 bg-[#0E1420] p-5 space-y-3">
            <h2 className="text-xs font-mono uppercase tracking-wider text-slate-400">
              全部 5 大行业 Arena 盲测套件 / All Industry Benchmarks
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {allCases.map((item) => (
                <Link
                  key={item.id}
                  href={`/arena/${encodeURIComponent(item.id)}`}
                  className={`rounded-lg border p-3 text-xs transition-colors ${
                    item.id === arenaCase.id
                      ? 'border-emerald-500/50 bg-emerald-950/25 text-emerald-100'
                      : 'border-slate-800 bg-slate-900/60 hover:border-slate-700 text-slate-300'
                  }`}
                >
                  <div className="font-semibold truncate">{item.title}</div>
                  <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                    {item.id} · {item.domain}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
