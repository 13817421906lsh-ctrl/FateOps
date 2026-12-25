'use client';

import { Activity, CheckCircle2, FileText, Link2, Loader2, Package, ShieldCheck, Sparkles, Upload, X, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  AGE_STAGES,
  BLOOD_TYPES,
  CAPABILITY_TIERS,
  INDUSTRIES,
  MBTI_OPTIONS,
  UI_COPY,
  ZODIAC_OPTIONS,
} from '@/lib/i18n';
import type {
  AgentBundleSummary,
  AgentTwinProfile,
  Locale,
  PublicAgentTwinSummary,
  PublicProviderSummary,
  TwinAgeStage,
  TwinBloodType,
  TwinCapabilityLevel,
  TwinSourceKind,
  TwinUpstreamProtocol,
} from '@/lib/types';

interface CreateTwinModalProps {
  open: boolean;
  locale: Locale;
  editingTwin: PublicAgentTwinSummary | null;
  providers: PublicProviderSummary[];
  busy?: boolean;
  onClose: () => void;
  onSaved: (twin: PublicAgentTwinSummary) => void;
}

function quickDeriveZodiac(birthday: string): string {
  const m = birthday.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const month = Number(m[2]);
  const day = Number(m[3]);
  if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) return 'aries';
  if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) return 'taurus';
  if ((month === 5 && day >= 21) || (month === 6 && day <= 21)) return 'gemini';
  if ((month === 6 && day >= 22) || (month === 7 && day <= 22)) return 'cancer';
  if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) return 'leo';
  if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) return 'virgo';
  if ((month === 9 && day >= 23) || (month === 10 && day <= 23)) return 'libra';
  if ((month === 10 && day >= 24) || (month === 11 && day <= 22)) return 'scorpio';
  if ((month === 11 && day >= 23) || (month === 12 && day <= 21)) return 'sagittarius';
  if ((month === 12 && day >= 22) || (month === 1 && day <= 19)) return 'capricorn';
  if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) return 'aquarius';
  return 'pisces';
}

function quickDeriveAge(birthday: string): number | undefined {
  const m = birthday.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return undefined;
  const now = new Date();
  let age = now.getFullYear() - Number(m[1]);
  const monthDiff = now.getMonth() + 1 - Number(m[2]);
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < Number(m[3]))) {
    age -= 1;
  }
  return age >= 16 && age <= 100 ? age : undefined;
}

export function CreateTwinModal({
  open,
  locale,
  editingTwin,
  providers,
  onClose,
  onSaved,
}: CreateTwinModalProps) {
  const t = UI_COPY[locale];

  const [channelMode, setChannelMode] = useState<'in_app' | 'import' | 'external'>('in_app');
  const [importMethod, setImportMethod] = useState<'distilled_bundle' | 'distilled_skill_md'>('distilled_skill_md');
  const [bundles, setBundles] = useState<AgentBundleSummary[]>([]);
  const [distilledSkillMd, setDistilledSkillMd] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');

  const [upstreamProtocol, setUpstreamProtocol] = useState<TwinUpstreamProtocol>('openai_compatible');
  const [upstreamEndpointUrl, setUpstreamEndpointUrl] = useState('');
  const [upstreamModel, setUpstreamModel] = useState('');
  const [upstreamAuthHeaderName, setUpstreamAuthHeaderName] = useState('Authorization');
  const [upstreamAuthToken, setUpstreamAuthToken] = useState('');

  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [visibility, setVisibility] = useState<'private' | 'public'>('public');
  const [industryId, setIndustryId] = useState(INDUSTRIES[0].id);
  const [professionId, setProfessionId] = useState(INDUSTRIES[0].professions[0].id);
  const [capabilityLevel, setCapabilityLevel] = useState<TwinCapabilityLevel>('L3');
  const [specialties, setSpecialties] = useState('');
  const [systemInstructions, setSystemInstructions] = useState('');
  const [providerId, setProviderId] = useState('');
  const [bundleId, setBundleId] = useState('');

  const [birthday, setBirthday] = useState('');
  const [maskBirthDate, setMaskBirthDate] = useState(true);
  const [age, setAge] = useState('32');
  const [ageStage, setAgeStage] = useState<TwinAgeStage>('mid_career');
  const [currentMbti, setCurrentMbti] = useState('INTJ');
  const [zodiac, setZodiac] = useState('virgo');
  const [bloodType, setBloodType] = useState<TwinBloodType>('A');
  const [bazi, setBazi] = useState('');
  const [evolutionNote, setEvolutionNote] = useState('');
  const [loadingCreatorCore, setLoadingCreatorCore] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [probing, setProbing] = useState(false);
  const [probeResult, setProbeResult] = useState<{
    ok: boolean;
    status?: number;
    latencyMs: number;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    setError(null);
    setProbeResult(null);
    setProbing(false);
    setDistilledSkillMd('');
    setUploadedFileName('');

    // Fetch local Agent Bundles for the distilled import channel
    fetch('/api/bundles', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { bundles: [] }))
      .then((d: { bundles?: AgentBundleSummary[] }) => {
        if (!cancelled) setBundles(d.bundles ?? []);
      })
      .catch(() => {
        if (!cancelled) setBundles([]);
      });

    if (editingTwin) {
      setChannelMode(editingTwin.sourceKind === 'external_endpoint' ? 'external' : 'in_app');
      setName(editingTwin.name);
      setTagline(editingTwin.tagline);
      setVisibility(editingTwin.visibility);
      setIndustryId(editingTwin.industryId);
      setProfessionId(editingTwin.professionId);
      setCapabilityLevel(editingTwin.capabilityLevel);
      setSpecialties(editingTwin.specialties.join(', '));
      setSystemInstructions('');
      setProviderId('');
      setBundleId('');
      setUpstreamProtocol('openai_compatible');
      setUpstreamEndpointUrl('');
      setUpstreamModel('');
      setUpstreamAuthHeaderName('Authorization');
      setUpstreamAuthToken('');
      setBirthday(editingTwin.birthday ?? '');
      setMaskBirthDate(editingTwin.maskBirthDate ?? true);
      setAge(editingTwin.age !== undefined ? String(editingTwin.age) : '');
      setAgeStage(editingTwin.ageStage ?? 'mid_career');
      setCurrentMbti(editingTwin.currentMbti ?? 'INTJ');
      setZodiac(editingTwin.zodiac ?? '');
      setBloodType(editingTwin.bloodType ?? 'Unknown');
      setBazi(editingTwin.bazi ?? '');
      setEvolutionNote('');

      // Hydrate creator-only protected core & upstream fields via explicit creator view
      setLoadingCreatorCore(true);
      fetch(`/api/twins?view=creator&id=${encodeURIComponent(editingTwin.id)}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { twin?: AgentTwinProfile } | null) => {
          if (cancelled || !d?.twin) return;
          setSystemInstructions(d.twin.systemInstructions ?? '');
          setProviderId(d.twin.providerId ?? '');
          setBundleId(d.twin.bundleId ?? '');
          setUpstreamProtocol(d.twin.upstreamProtocol ?? 'openai_compatible');
          setUpstreamEndpointUrl(d.twin.upstreamEndpointUrl ?? '');
          setUpstreamModel(d.twin.upstreamModel ?? '');
          setUpstreamAuthHeaderName(d.twin.upstreamAuthHeaderName ?? 'Authorization');
          setUpstreamAuthToken(d.twin.upstreamAuthToken ?? '');
          if (d.twin.sourceKind === 'external_endpoint') setChannelMode('external');
          if (d.twin.birthday) setBirthday(d.twin.birthday);
        })
        .catch(() => {
          // Keep editing form usable even if creator fetch fails
        })
        .finally(() => {
          if (!cancelled) setLoadingCreatorCore(false);
        });
    } else {
      setChannelMode('in_app');
      setImportMethod('distilled_skill_md');
      setUpstreamProtocol('openai_compatible');
      setUpstreamEndpointUrl('');
      setUpstreamModel('');
      setUpstreamAuthHeaderName('Authorization');
      setUpstreamAuthToken('');
      setName('');
      setTagline('');
      setVisibility('public');
      setIndustryId(INDUSTRIES[0].id);
      setProfessionId(INDUSTRIES[0].professions[0].id);
      setCapabilityLevel('L3');
      setSpecialties('');
      setSystemInstructions('');
      setProviderId('');
      setBundleId('');
      setBirthday('');
      setMaskBirthDate(true);
      setAge('32');
      setAgeStage('mid_career');
      setCurrentMbti('INTJ');
      setZodiac('virgo');
      setBloodType('A');
      setBazi('');
      setEvolutionNote('');
    }

    return () => {
      cancelled = true;
    };
  }, [open, editingTwin]);

  if (!open) return null;

  const activeIndustry = INDUSTRIES.find((i) => i.id === industryId) ?? INDUSTRIES[0];
  const validBundles = bundles.filter((b) => b.valid);

  const handleBirthdayChange = (val: string) => {
    setBirthday(val);
    const derivedZ = quickDeriveZodiac(val);
    if (derivedZ) setZodiac(derivedZ);
    const derivedA = quickDeriveAge(val);
    if (derivedA !== undefined) {
      setAge(String(derivedA));
      setAgeStage(derivedA < 30 ? 'early_career' : derivedA <= 42 ? 'mid_career' : 'veteran');
    }
  };

  const handleSkillFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setDistilledSkillMd(text);
      setUploadedFileName(file.name);
      if (!name.trim()) {
        setName(file.name.replace(/\.(md|txt)$/i, ''));
      }
    } catch {
      setError(locale === 'zh' ? '读取本地 Markdown 文件失败' : 'Failed to read local Markdown file');
    }
  };

  const handleProbeUpstream = async () => {
    setProbing(true);
    setProbeResult(null);
    try {
      const res = await fetch('/api/twins/probe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          twinId: editingTwin?.id,
          upstreamProtocol,
          upstreamEndpointUrl: upstreamEndpointUrl.trim() || undefined,
          upstreamModel: upstreamModel.trim() || undefined,
          upstreamAuthHeaderName: upstreamAuthHeaderName.trim() || undefined,
          upstreamAuthToken: upstreamAuthToken.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProbeResult({
          ok: false,
          status: res.status,
          latencyMs: 0,
          message: String(data.error || data.message || 'Probe failed'),
        });
        return;
      }
      setProbeResult({
        ok: Boolean(data.ok),
        status: typeof data.status === 'number' ? data.status : undefined,
        latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : 0,
        message: String(data.message || ''),
      });
    } catch (err) {
      setProbeResult({
        ok: false,
        latencyMs: 0,
        message: err instanceof Error ? err.message : 'Probe request failed',
      });
    } finally {
      setProbing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const sourceKind: TwinSourceKind =
        channelMode === 'external'
          ? 'external_endpoint'
          : channelMode === 'import'
            ? importMethod
            : editingTwin?.sourceKind ?? 'in_app';

      const res = await fetch('/api/twins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingTwin?.id,
          sourceKind,
          name,
          tagline,
          visibility,
          industryId,
          professionId,
          capabilityLevel,
          specialties: specialties
            .split(/[,，]/)
            .map((s) => s.trim())
            .filter(Boolean),
          systemInstructions: systemInstructions.trim() || undefined,
          distilledSkillMd:
            channelMode === 'import' && importMethod === 'distilled_skill_md'
              ? distilledSkillMd.trim()
              : undefined,
          providerId: providerId || undefined,
          bundleId: bundleId.trim() || undefined,
          upstreamEndpointUrl:
            channelMode === 'external' ? upstreamEndpointUrl.trim() || undefined : undefined,
          upstreamProtocol: channelMode === 'external' ? upstreamProtocol : undefined,
          upstreamModel:
            channelMode === 'external' ? upstreamModel.trim() || undefined : undefined,
          upstreamAuthHeaderName:
            channelMode === 'external' ? upstreamAuthHeaderName.trim() || undefined : undefined,
          upstreamAuthToken:
            channelMode === 'external' ? upstreamAuthToken.trim() || undefined : undefined,
          birthday: birthday.trim() || undefined,
          maskBirthDate,
          age: age.trim() ? Number(age) : undefined,
          ageStage,
          currentMbti: currentMbti || undefined,
          zodiac: zodiac || undefined,
          bloodType,
          bazi: bazi.trim() || undefined,
          evolutionNote: evolutionNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || (locale === 'zh' ? '保存失败' : 'Failed to save twin'));
      onSaved(data.twin as PublicAgentTwinSummary);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : (locale === 'zh' ? '保存失败' : 'Failed to save twin'));
    } finally {
      setSaving(false);
    }
  };

  const instructionsRequired =
    channelMode === 'in_app' && editingTwin?.sourceKind !== 'distilled_bundle';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl border border-slate-700/90 bg-[#101725] shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between bg-[#0B101B]">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              {editingTwin ? t.modalEditTitle : t.modalCreateTitle}
            </h2>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tri-Channel Creation Mode Tabs */}
        <div className="px-5 pt-3 pb-2 bg-[#0D1320] border-b border-slate-800/80 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setChannelMode('in_app')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              channelMode === 'in_app'
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {t.tabCreateInApp}
          </button>
          {!editingTwin && (
            <button
              type="button"
              onClick={() => setChannelMode('import')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                channelMode === 'import'
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                  : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              {t.tabImportDistilled}
            </button>
          )}
          <button
            type="button"
            onClick={() => setChannelMode('external')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              channelMode === 'external'
                ? 'bg-violet-500/20 border-violet-400/50 text-violet-200'
                : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            {t.tabExternalEndpoint}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          {/* Protected Core Notice */}
          <div className="rounded-lg border border-emerald-500/25 bg-emerald-950/20 px-3 py-2 flex items-center gap-2 text-[11px] text-emerald-200/90">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>{t.protectedCoreNotice}</span>
          </div>

          {/* External Upstream Agent Panel (Supply-Side Routing) */}
          {channelMode === 'external' && (
            <section className="rounded-xl border border-violet-500/35 bg-[#0A111C] p-4 space-y-3">
              <div className="text-xs font-mono uppercase tracking-wider text-violet-300">
                {t.upstreamTitle}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t.upstreamProtocolLabel}</label>
                  <select
                    value={upstreamProtocol}
                    onChange={(e) => setUpstreamProtocol(e.target.value as TwinUpstreamProtocol)}
                    className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                  >
                    <option value="openai_compatible">openai_compatible</option>
                    <option value="webhook">webhook</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs text-slate-300 mb-1">{t.upstreamEndpointLabel}</label>
                  <input
                    required
                    type="url"
                    placeholder="http://localhost:3000/api/v1"
                    value={upstreamEndpointUrl}
                    onChange={(e) => setUpstreamEndpointUrl(e.target.value)}
                    className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs font-mono text-slate-100"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t.upstreamModelLabel}</label>
                  <input
                    placeholder="my-custom-agent-v1"
                    value={upstreamModel}
                    onChange={(e) => setUpstreamModel(e.target.value)}
                    className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t.upstreamAuthHeaderLabel}</label>
                  <input
                    value={upstreamAuthHeaderName}
                    onChange={(e) => setUpstreamAuthHeaderName(e.target.value)}
                    className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t.upstreamAuthTokenLabel}</label>
                  <input
                    type="password"
                    placeholder="sk-..."
                    value={upstreamAuthToken}
                    onChange={(e) => setUpstreamAuthToken(e.target.value)}
                    className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs font-mono text-slate-100"
                  />
                </div>
              </div>
              <div className="pt-1 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleProbeUpstream}
                  disabled={probing || (!upstreamEndpointUrl.trim() && !editingTwin?.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/50 text-xs font-medium text-violet-100 disabled:opacity-50"
                >
                  {probing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Activity className="w-3.5 h-3.5" />
                  )}
                  {probing ? t.testingConnection : t.testConnectionBtn}
                </button>
                {probeResult && (
                  <div
                    className={`flex-1 min-w-[200px] inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-mono ${
                      probeResult.ok
                        ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                        : 'border-rose-500/40 bg-rose-950/30 text-rose-200'
                    }`}
                  >
                    {probeResult.ok ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    )}
                    <span className="truncate" title={probeResult.message}>
                      {probeResult.status ? `HTTP ${probeResult.status} · ` : ''}
                      {probeResult.latencyMs}ms · {probeResult.message}
                    </span>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Distilled Import Panel */}
          {channelMode === 'import' && !editingTwin && (
            <section className="rounded-xl border border-emerald-500/30 bg-[#0A111C] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-mono uppercase tracking-wider text-emerald-300">
                  {t.importSourceLabel}
                </span>
                <div className="inline-flex rounded-lg bg-slate-900 border border-slate-800 p-0.5">
                  <button
                    type="button"
                    onClick={() => setImportMethod('distilled_skill_md')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] transition-colors ${
                      importMethod === 'distilled_skill_md'
                        ? 'bg-emerald-500/20 text-emerald-200'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <FileText className="w-3 h-3" />
                    {t.importFromSkillMd}
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMethod('distilled_bundle')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] transition-colors ${
                      importMethod === 'distilled_bundle'
                        ? 'bg-emerald-500/20 text-emerald-200'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Package className="w-3 h-3" />
                    {t.importFromBundle}
                  </button>
                </div>
              </div>

              {importMethod === 'distilled_bundle' ? (
                <div className="space-y-2">
                  <label className="block text-xs text-slate-300">{t.selectBundleLabel}</label>
                  {validBundles.length > 0 ? (
                    <select
                      required
                      value={bundleId}
                      onChange={(e) => {
                        const selectedId = e.target.value;
                        setBundleId(selectedId);
                        const match = validBundles.find((b) => b.manifest.id === selectedId);
                        if (match && !name.trim()) {
                          setName(match.manifest.displayName || match.manifest.id);
                        }
                        if (match && !tagline.trim() && match.manifest.description) {
                          setTagline(match.manifest.description);
                        }
                      }}
                      className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs text-slate-100"
                    >
                      <option value="">--</option>
                      {validBundles.map((b) => (
                        <option key={b.manifest.id} value={b.manifest.id}>
                          {b.manifest.displayName || b.manifest.id} ({b.manifest.id} · v{b.manifest.version})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="text-xs text-amber-300/90">{t.noBundlesFound}</p>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-emerald-300" />
                      {t.uploadSkillMdBtn}
                      <input
                        type="file"
                        accept=".md,.txt,text/markdown"
                        onChange={handleSkillFileUpload}
                        className="hidden"
                      />
                    </label>
                    {uploadedFileName && (
                      <span className="text-[11px] font-mono text-emerald-300 truncate">
                        {uploadedFileName}
                      </span>
                    )}
                  </div>
                  <textarea
                    required
                    rows={4}
                    value={distilledSkillMd}
                    onChange={(e) => setDistilledSkillMd(e.target.value)}
                    placeholder={t.skillMdPlaceholder}
                    className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-2 text-xs font-mono text-slate-100"
                  />
                </div>
              )}
            </section>
          )}

          {/* Section 1: Professional & Backend */}
          <section className="space-y-3">
            <h3 className="text-xs font-mono uppercase tracking-wider text-sky-300">
              {t.secProfessional}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t.fieldName}</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t.fieldVisibility}</label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as 'private' | 'public')}
                  className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs text-slate-100"
                >
                  <option value="public">{t.visPublic}</option>
                  <option value="private">{t.visPrivate}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">{t.fieldTagline}</label>
              <input
                required
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t.fieldIndustry}</label>
                <select
                  value={industryId}
                  onChange={(e) => {
                    const nextInd = INDUSTRIES.find((i) => i.id === e.target.value) ?? INDUSTRIES[0];
                    setIndustryId(nextInd.id);
                    setProfessionId(nextInd.professions[0]?.id ?? '');
                  }}
                  className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                >
                  {INDUSTRIES.map((ind) => (
                    <option key={ind.id} value={ind.id}>
                      {ind.label[locale]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t.fieldProfession}</label>
                <select
                  value={professionId}
                  onChange={(e) => setProfessionId(e.target.value)}
                  className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                >
                  {activeIndustry.professions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label[locale]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t.fieldLevel}</label>
                <select
                  value={capabilityLevel}
                  onChange={(e) => setCapabilityLevel(e.target.value as TwinCapabilityLevel)}
                  className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                >
                  {(Object.keys(CAPABILITY_TIERS) as TwinCapabilityLevel[]).map((lv) => (
                    <option key={lv} value={lv}>
                      {CAPABILITY_TIERS[lv][locale]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t.fieldSpecialties}</label>
                <input
                  value={specialties}
                  onChange={(e) => setSpecialties(e.target.value)}
                  className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t.fieldProvider}</label>
                <select
                  value={providerId}
                  onChange={(e) => setProviderId(e.target.value)}
                  className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                >
                  <option value="">{t.providerDefaultPreview}</option>
                  {providers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.kind})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">
                {instructionsRequired ? t.fieldInstructions : t.fieldInstructions.replace(/\s*\*$/, '')}
                {loadingCreatorCore ? (locale === 'zh' ? '（加载受保护内核中…）' : ' (Loading core...)') : ''}
              </label>
              <textarea
                required={instructionsRequired}
                rows={3}
                value={systemInstructions}
                onChange={(e) => setSystemInstructions(e.target.value)}
                className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-2 text-xs text-slate-100"
              />
            </div>
          </section>

          {/* Section 2: Persona & Fate */}
          <section className="pt-4 border-t border-slate-800 space-y-3">
            <h3 className="text-xs font-mono uppercase tracking-wider text-violet-300">
              {t.secPersona}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t.fieldBirthday}</label>
                <input
                  type="date"
                  value={birthday}
                  onChange={(e) => handleBirthdayChange(e.target.value)}
                  className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs text-slate-100"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300 mt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={maskBirthDate}
                  onChange={(e) => setMaskBirthDate(e.target.checked)}
                />
                {t.fieldMaskBirth}
              </label>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t.fieldAge}</label>
                <input
                  type="number"
                  min={16}
                  max={100}
                  value={age}
                  onChange={(e) => {
                    setAge(e.target.value);
                    const n = Number(e.target.value);
                    if (Number.isFinite(n) && n >= 16) {
                      setAgeStage(n < 30 ? 'early_career' : n <= 42 ? 'mid_career' : 'veteran');
                    }
                  }}
                  className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t.fieldMbti}</label>
                <select
                  value={currentMbti}
                  onChange={(e) => setCurrentMbti(e.target.value)}
                  className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                >
                  {MBTI_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t.fieldZodiac}</label>
                <select
                  value={zodiac}
                  onChange={(e) => setZodiac(e.target.value)}
                  className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                >
                  <option value="">--</option>
                  {ZODIAC_OPTIONS.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.label[locale]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t.fieldBlood}</label>
                <select
                  value={bloodType}
                  onChange={(e) => setBloodType(e.target.value as TwinBloodType)}
                  className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                >
                  {BLOOD_TYPES.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label[locale]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t.fieldAgeStage}</label>
                <select
                  value={ageStage}
                  onChange={(e) => setAgeStage(e.target.value as TwinAgeStage)}
                  className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                >
                  {(Object.keys(AGE_STAGES) as TwinAgeStage[]).map((st) => (
                    <option key={st} value={st}>
                      {AGE_STAGES[st].label[locale]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t.fieldBazi}</label>
                <input
                  value={bazi}
                  onChange={(e) => setBazi(e.target.value)}
                  className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t.fieldBundle}</label>
                <input
                  value={bundleId}
                  onChange={(e) => setBundleId(e.target.value)}
                  className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">{t.fieldEvolutionNote}</label>
              <input
                value={evolutionNote}
                onChange={(e) => setEvolutionNote(e.target.value)}
                className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs text-slate-100"
              />
            </div>
          </section>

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
              disabled={saving}
              className="px-4 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs disabled:opacity-50"
            >
              {saving ? t.saving : t.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
