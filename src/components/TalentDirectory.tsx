'use client';

import {
  Award,
  Briefcase,
  Check,
  ExternalLink,
  Filter,
  FlaskConical,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  BLOOD_TYPES,
  CAPABILITY_TIERS,
  INDUSTRIES,
  MBTI_OPTIONS,
  UI_COPY,
  ZODIAC_OPTIONS,
  getBloodLabel,
  getIndustryLabel,
  getProfessionLabel,
  getZodiacLabel,
} from '@/lib/i18n';
import type {
  Locale,
  PublicAgentTwinSummary,
  TwinBloodType,
  TwinCapabilityLevel,
} from '@/lib/types';

interface TalentDirectoryProps {
  twins: PublicAgentTwinSummary[];
  locale: Locale;
  loading?: boolean;
  onCreateTwin: () => void;
  onImportPackage?: () => void;
  onExportTwin?: (twin: PublicAgentTwinSummary) => void;
  onLaunchTeamRace?: (twins: PublicAgentTwinSummary[]) => void;
  onEditTwin: (twin: PublicAgentTwinSummary) => void;
  onHireTwin: (twin: PublicAgentTwinSummary) => void;
}

export function TalentDirectory({
  twins,
  locale,
  loading = false,
  onCreateTwin,
  onImportPackage,
  onExportTwin,
  onLaunchTeamRace,
  onEditTwin,
  onHireTwin,
}: TalentDirectoryProps) {
  const t = UI_COPY[locale];

  const [industry, setIndustry] = useState('');
  const [profession, setProfession] = useState('');
  const [level, setLevel] = useState<TwinCapabilityLevel | ''>('');
  const [goldOnly, setGoldOnly] = useState(false);
  const [arenaOnly, setArenaOnly] = useState(false);
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [mbti, setMbti] = useState('');
  const [zodiac, setZodiac] = useState('');
  const [bloodType, setBloodType] = useState<TwinBloodType | ''>('');
  const [minAge, setMinAge] = useState('');
  const [maxAge, setMaxAge] = useState('');
  const [query, setQuery] = useState('');

  const availableProfessions = useMemo(() => {
    if (!industry) {
      return INDUSTRIES.flatMap((i) => i.professions.map((p) => ({ ...p, industryId: i.id })));
    }
    const ind = INDUSTRIES.find((i) => i.id === industry);
    return (ind?.professions ?? []).map((p) => ({ ...p, industryId: ind?.id ?? '' }));
  }, [industry]);

  const filtered = useMemo(() => {
    const minAgeNum = minAge.trim() ? Number(minAge) : undefined;
    const maxAgeNum = maxAge.trim() ? Number(maxAge) : undefined;
    const q = query.trim().toLowerCase();

    return twins.filter((tw) => {
      if (industry && tw.industryId !== industry) return false;
      if (profession && tw.professionId !== profession) return false;
      if (level && tw.capabilityLevel !== level) return false;
      if (goldOnly && !tw.stats.isGoldEmployee) return false;
      if (arenaOnly && !tw.arenaVerification) return false;
      if (mbti && (tw.currentMbti ?? '').toUpperCase() !== mbti) return false;
      if (zodiac && (tw.zodiac ?? '').toLowerCase() !== zodiac) return false;
      if (bloodType && tw.bloodType !== bloodType) return false;
      if (minAgeNum !== undefined && Number.isFinite(minAgeNum)) {
        if (typeof tw.age !== 'number' || tw.age < minAgeNum) return false;
      }
      if (maxAgeNum !== undefined && Number.isFinite(maxAgeNum)) {
        if (typeof tw.age !== 'number' || tw.age > maxAgeNum) return false;
      }
      if (q) {
        const hay = [
          tw.name,
          tw.tagline,
          getIndustryLabel(tw.industryId, locale),
          getProfessionLabel(tw.industryId, tw.professionId, locale),
          tw.currentMbti ?? '',
          getZodiacLabel(tw.zodiac, locale),
          ...(tw.specialties ?? []),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [twins, industry, profession, level, goldOnly, arenaOnly, mbti, zodiac, bloodType, minAge, maxAge, query, locale]);

  const selectedTeamTwins = useMemo(
    () => teamIds.map((id) => twins.find((tw) => tw.id === id)).filter((tw): tw is PublicAgentTwinSummary => Boolean(tw)),
    [teamIds, twins]
  );

  const toggleTeamMember = (id: string) => {
    setTeamIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  };

  const resetFilters = () => {
    setIndustry('');
    setProfession('');
    setLevel('');
    setGoldOnly(false);
    setArenaOnly(false);
    setMbti('');
    setZodiac('');
    setBloodType('');
    setMinAge('');
    setMaxAge('');
    setQuery('');
  };

  return (
    <div className="flex-1 min-h-0 flex overflow-hidden bg-[#0B0F17]">
      {/* Left Filter Sidebar */}
      <aside className="w-[272px] shrink-0 border-r border-slate-800/90 bg-[#0E1420] p-4 overflow-y-auto space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-slate-300">
            <Filter className="w-3.5 h-3.5 text-sky-400" />
            <span>{t.navTalentHub}</span>
          </div>
          <button
            onClick={resetFilters}
            className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-400 hover:text-sky-300"
          >
            <RotateCcw className="w-3 h-3" />
            {t.resetFilters}
          </button>
        </div>

        <button
          onClick={onCreateTwin}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-xs font-semibold text-sky-100 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          {t.createTwinBtn}
        </button>

        {onImportPackage && (
          <button
            onClick={onImportPackage}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/90 text-xs font-medium text-slate-200 transition-colors"
          >
            <Package className="w-3.5 h-3.5 text-emerald-400" />
            {t.importPkgBtn}
          </button>
        )}

        {/* Gold & Arena Toggles */}
        <div className="space-y-2">
          <label className="flex items-center justify-between px-3 py-2 rounded-lg border border-amber-500/30 bg-amber-500/10 cursor-pointer">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-200">
              <Award className="w-3.5 h-3.5 text-amber-400" />
              {t.goldOnly}
            </span>
            <input
              type="checkbox"
              checked={goldOnly}
              onChange={(e) => setGoldOnly(e.target.checked)}
              className="accent-amber-400"
            />
          </label>
          <label className="flex items-center justify-between px-3 py-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 cursor-pointer">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-200">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              {t.arenaVerifiedOnly}
            </span>
            <input
              type="checkbox"
              checked={arenaOnly}
              onChange={(e) => setArenaOnly(e.target.checked)}
              className="accent-emerald-400"
            />
          </label>
        </div>

        {/* Industry -> Profession Tree */}
        <div className="space-y-2">
          <label className="block text-[11px] font-mono text-slate-400">{t.allIndustries}</label>
          <select
            value={industry}
            onChange={(e) => {
              setIndustry(e.target.value);
              setProfession('');
            }}
            className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
          >
            <option value="">{t.allIndustries}</option>
            {INDUSTRIES.map((ind) => (
              <option key={ind.id} value={ind.id}>
                {ind.label[locale]}
              </option>
            ))}
          </select>

          <select
            value={profession}
            onChange={(e) => setProfession(e.target.value)}
            className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
          >
            <option value="">{t.allProfessions}</option>
            {availableProfessions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label[locale]}
              </option>
            ))}
          </select>

          <select
            value={level}
            onChange={(e) => setLevel(e.target.value as TwinCapabilityLevel | '')}
            className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
          >
            <option value="">{t.allLevels}</option>
            {(Object.keys(CAPABILITY_TIERS) as TwinCapabilityLevel[]).map((lv) => (
              <option key={lv} value={lv}>
                {CAPABILITY_TIERS[lv][locale]}
              </option>
            ))}
          </select>
        </div>

        {/* Persona & Fate Filters */}
        <div className="pt-3 border-t border-slate-800/80 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-violet-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t.personaFilters}</span>
          </div>

          <select
            value={mbti}
            onChange={(e) => setMbti(e.target.value)}
            className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
          >
            <option value="">{t.allMbti}</option>
            {MBTI_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={zodiac}
            onChange={(e) => setZodiac(e.target.value)}
            className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
          >
            <option value="">{t.allZodiac}</option>
            {ZODIAC_OPTIONS.map((z) => (
              <option key={z.id} value={z.id}>
                {z.label[locale]}
              </option>
            ))}
          </select>

          <select
            value={bloodType}
            onChange={(e) => setBloodType(e.target.value as TwinBloodType | '')}
            className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
          >
            <option value="">{t.allBlood}</option>
            {BLOOD_TYPES.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label[locale]}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={16}
              max={100}
              value={minAge}
              onChange={(e) => setMinAge(e.target.value)}
              placeholder={t.ageMin}
              className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
            />
            <input
              type="number"
              min={16}
              max={100}
              value={maxAge}
              onChange={(e) => setMaxAge(e.target.value)}
              placeholder={t.ageMax}
              className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
            />
          </div>
        </div>
      </aside>

      {/* Main Directory Grid */}
      <main className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800/80 bg-[#0C121D] flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px] max-w-xl">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full rounded-lg bg-[#090D14] border border-slate-700/90 pl-9 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
          </div>
          <div className="text-xs font-mono text-slate-400">
            {filtered.length} / {twins.length}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="text-center py-16 text-xs text-slate-400">
              {locale === 'zh' ? '加载中…' : 'Loading...'}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 py-16 px-6 text-center text-xs text-slate-400">
              {t.emptyDirectory}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
              {filtered.map((twin) => (
                <article
                  key={twin.id}
                  className={`rounded-xl border p-4 flex flex-col justify-between transition-all ${
                    twin.stats.isGoldEmployee
                      ? 'border-amber-400/45 bg-gradient-to-b from-amber-950/20 to-[#101725]'
                      : 'border-slate-800 bg-[#101725] hover:border-slate-700'
                  }`}
                >
                  <div>
                    {/* Top Row */}
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-100 truncate">
                          {twin.name}
                        </h3>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                          <Briefcase className="w-3 h-3 text-sky-400 shrink-0" />
                          <span className="truncate">
                            {getIndustryLabel(twin.industryId, locale)} ·{' '}
                            {getProfessionLabel(twin.industryId, twin.professionId, locale)}
                          </span>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/35">
                        {twin.capabilityLevel}
                      </span>
                    </div>

                    {/* Badges Row */}
                    <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
                      {twin.stats.isGoldEmployee && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/50">
                          <Award className="w-3 h-3 text-amber-300" />
                          {t.goldBadge}
                        </span>
                      )}
                      {twin.arenaVerification && (
                        <span
                          title={`${twin.arenaVerification.caseTitle} · SHA-256: ${twin.arenaVerification.resultHash.slice(0, 12)}`}
                          className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-200 border border-emerald-400/45"
                        >
                          <ShieldCheck className="w-3 h-3 text-emerald-400" />
                          {t.arenaBadgePrefix}{' '}
                          {Math.round(twin.arenaVerification.passRate * 100)}% (
                          {twin.arenaVerification.netGainVsBaseline >= 0 ? '+' : ''}
                          {Math.round(twin.arenaVerification.netGainVsBaseline * 100)}% ·{' '}
                          {twin.arenaVerification.falsePositiveCount} FP)
                        </span>
                      )}
                      {(twin.twinOrigin === 'sample_template' || twin.isDemo) && (
                        <span
                          title={t.sampleTemplateNotice}
                          className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-200 border border-amber-400/40"
                        >
                          {t.sampleTemplateBadge}
                        </span>
                      )}
                      {twin.twinOrigin === 'community_pr' && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-200 border border-sky-400/40">
                          {t.communityPrBadge}
                        </span>
                      )}
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900 text-slate-400 border border-slate-800">
                        {twin.visibility === 'public' ? t.publicBadge : t.privateBadge}
                      </span>
                      {twin.visibility === 'public' && (
                        <Link
                          href={`/twins/${encodeURIComponent(twin.id)}`}
                          title={t.publicCardLink}
                          className="inline-flex items-center gap-0.5 text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-sky-300 border border-slate-800 transition-colors"
                        >
                          <ExternalLink className="w-2.5 h-2.5" />
                          {t.publicCardLink}
                        </Link>
                      )}
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed line-clamp-2 mb-3">
                      {twin.tagline}
                    </p>

                    {/* Persona Pills */}
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {twin.age !== undefined && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
                          {twin.age} {t.ageUnit}
                        </span>
                      )}
                      {twin.currentMbti && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-200 border border-sky-500/30">
                          {twin.currentMbti}
                        </span>
                      )}
                      {twin.zodiac && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-200 border border-violet-500/30">
                          {getZodiacLabel(twin.zodiac, locale)}
                        </span>
                      )}
                      {twin.bloodType && twin.bloodType !== 'Unknown' && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                          {getBloodLabel(twin.bloodType, locale)}
                        </span>
                      )}
                    </div>

                    {/* Specialties */}
                    {twin.specialties.length > 0 && (
                      <div className="flex flex-wrap gap-1 mb-3">
                        {twin.specialties.slice(0, 4).map((sp) => (
                          <span
                            key={sp}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900/90 text-slate-400 border border-slate-800"
                          >
                            #{sp}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Footer: Rating + Actions */}
                  <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                    <div className="text-[11px] font-mono min-w-0">
                      {twin.stats.employerRatingAvg !== null ? (
                        <span className="inline-flex items-center gap-1 text-amber-300 whitespace-nowrap">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
                          {twin.stats.employerRatingAvg.toFixed(2)}
                          <span className="text-slate-500 text-[10px]">
                            ({twin.stats.employerReviewCount}{' '}
                            {locale === 'en' && twin.stats.employerReviewCount === 1
                              ? 'review'
                              : locale === 'en'
                                ? 'reviews'
                                : t.employerReviews})
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-500 text-[10px] whitespace-nowrap">
                          {twin.stats.selfReviewCount > 0
                            ? `${twin.stats.selfReviewCount} ${
                                locale === 'en' && twin.stats.selfReviewCount === 1
                                  ? 'self test'
                                  : t.selfReviews
                              }`
                            : t.noEmployerReviews}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {onLaunchTeamRace && (() => {
                        const selected = teamIds.includes(twin.id);
                        return (
                          <button
                            type="button"
                            onClick={() => toggleTeamMember(twin.id)}
                            disabled={!selected && teamIds.length >= 4}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10px] font-medium transition-colors disabled:opacity-40 ${
                              selected
                                ? 'bg-amber-500/20 border-amber-400/55 text-amber-200'
                                : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
                            }`}
                          >
                            {selected && <Check className="w-3 h-3" />}
                            {selected ? t.teamSelectedBtn : t.teamAddBtn}
                          </button>
                        );
                      })()}
                      {onExportTwin && (
                        <button
                          onClick={() => onExportTwin(twin)}
                          title={t.exportPkgBtn}
                          aria-label={t.exportPkgBtn}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-[10px] font-medium text-slate-200 hover:text-sky-200 transition-colors"
                        >
                          <Package className="w-3 h-3 text-sky-300" />
                          {t.cardExportBtn}
                        </button>
                      )}
                      <button
                        onClick={() => onEditTwin(twin)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-200 transition-colors"
                      >
                        <Pencil className="w-3 h-3" />
                        {t.editBtn}
                      </button>
                      <button
                        onClick={() => onHireTwin(twin)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-[11px] font-semibold text-emerald-200 transition-colors"
                      >
                        <Send className="w-3 h-3" />
                        {t.hireBtn}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Sticky Multi-Twin Team Race Launch Bar */}
        {onLaunchTeamRace && selectedTeamTwins.length > 0 && (
          <div className="shrink-0 px-6 py-3 border-t border-amber-500/35 bg-[#0E1420] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="text-[11px] font-mono text-amber-300 shrink-0">
                {t.teamBarSelected} ({selectedTeamTwins.length}/4):
              </span>
              {selectedTeamTwins.map((tw) => (
                <span
                  key={tw.id}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-[11px] text-slate-100"
                >
                  <span className="truncate max-w-[160px]">{tw.name}</span>
                  <button
                    type="button"
                    onClick={() => toggleTeamMember(tw.id)}
                    className="text-slate-400 hover:text-rose-300"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setTeamIds([])}
                className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
              >
                {t.teamBarClear}
              </button>
              <button
                type="button"
                disabled={selectedTeamTwins.length < 2}
                onClick={() => onLaunchTeamRace(selectedTeamTwins)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <FlaskConical className="w-3.5 h-3.5" />
                {selectedTeamTwins.length < 2 ? t.teamBarNeedTwo : t.teamBarLaunchBtn}
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
