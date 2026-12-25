'use client';

import { BookOpen, ChevronDown, ChevronUp, Copy, Download, Lock, Package, ShieldCheck, Sparkles, Upload, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { UI_COPY, getIndustryLabel, getProfessionLabel } from '@/lib/i18n';
import type {
  FatePackageEnvelope,
  FatePackageKind,
  Locale,
  PublicAgentTwinSummary,
} from '@/lib/types';

interface TwinPackageModalProps {
  open: boolean;
  mode: 'export' | 'import';
  twin: PublicAgentTwinSummary | null;
  locale: Locale;
  onClose: () => void;
  onImported: (twin: PublicAgentTwinSummary) => void;
  onNotify: (msg: string, kind?: 'ok' | 'err' | 'info') => void;
}

export function TwinPackageModal({
  open,
  mode,
  twin,
  locale,
  onClose,
  onImported,
  onNotify,
}: TwinPackageModalProps) {
  const t = UI_COPY[locale];

  const [packageKind, setPackageKind] = useState<FatePackageKind>('public_card');
  const [passphrase, setPassphrase] = useState('');
  const [includeUpstream, setIncludeUpstream] = useState(false);
  const [exportedJson, setExportedJson] = useState<string>('');
  const [exportedFilename, setExportedFilename] = useState<string>('');

  const [importText, setImportText] = useState('');
  const [importPassphrase, setImportPassphrase] = useState('');
  const [importVisibility, setImportVisibility] = useState<'private' | 'public'>('private');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(mode === 'import');

  useEffect(() => {
    if (!open) return;
    setPackageKind('public_card');
    setPassphrase('');
    setIncludeUpstream(false);
    setExportedJson('');
    setExportedFilename('');
    setImportText('');
    setImportPassphrase('');
    setImportVisibility('private');
    setError(null);
    setBusy(false);
    setShowGuide(mode === 'import');
  }, [open, mode, twin?.id]);

  const handleLoadSampleCard = () => {
    const sample: FatePackageEnvelope = {
      formatVersion: 'fatepkg-1.1',
      packageKind: 'public_card',
      manifest: {
        formatVersion: 'fatepkg-manifest-1.0',
        twinId: 'sample_contract_counsel',
        name: '林律 · 跨境 SaaS 合同顾问 (Sample Card)',
        tagline: '专注企业级 MSA/DPA 条款风控与续约谈判底线 / Cross-border SaaS MSA & DPA Reviewer',
        visibility: 'private',
        sourceKind: 'in_app',
        industryId: 'legal_finance',
        professionId: 'contract_counsel',
        capabilityLevel: 'L4',
        specialties: ['SaaS MSA', 'DPA / SCC', 'Liability Cap'],
        persona: {
          age: 38,
          ageStage: 'mid_career',
          currentMbti: 'INTJ',
          zodiac: 'capricorn',
          bloodType: 'A',
        },
        stats: {
          selfRatingAvg: null,
          selfReviewCount: 0,
          employerRatingAvg: null,
          employerReviewCount: 0,
          completedJobs: 0,
          starTier: 3,
          isGoldEmployee: false,
        },
        coreChecksumSha256: '0000000000000000000000000000000000000000000000000000000000000000',
        encryptionReady: true,
        exportedAt: new Date().toISOString(),
      },
    };
    setImportText(`${JSON.stringify(sample, null, 2)}\n`);
    setError(null);
  };

  const parsedImport = useMemo<FatePackageEnvelope | null>(() => {
    if (!importText.trim()) return null;
    try {
      const obj = JSON.parse(importText) as Partial<FatePackageEnvelope>;
      if (obj && obj.formatVersion === 'fatepkg-1.1' && obj.manifest && obj.packageKind) {
        return obj as FatePackageEnvelope;
      }
      return null;
    } catch {
      return null;
    }
  }, [importText]);

  if (!open) return null;

  const triggerDownload = (filename: string, jsonText: string) => {
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExport = async () => {
    if (!twin) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/twins/package', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'export',
          twinId: twin.id,
          packageKind,
          passphrase: packageKind === 'sealed_core' ? passphrase : undefined,
          includeUpstream: packageKind === 'sealed_core' ? includeUpstream : false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Export failed');
      const jsonText = `${JSON.stringify(data.pkg, null, 2)}\n`;
      const filename = String(data.filename || `${twin.id}.fatepkg.json`);
      setExportedJson(jsonText);
      setExportedFilename(filename);
      triggerDownload(filename, jsonText);
      onNotify(
        locale === 'zh' ? `已导出 ${filename}` : `Exported ${filename}`,
        'ok'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyExport = async () => {
    if (!exportedJson) return;
    try {
      await navigator.clipboard.writeText(exportedJson);
      onNotify(locale === 'zh' ? '已复制 .fatepkg JSON' : 'Copied .fatepkg JSON', 'ok');
    } catch {
      onNotify(locale === 'zh' ? '复制失败' : 'Copy failed', 'err');
    }
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setImportText(text);
      setError(null);
    } catch {
      setError(locale === 'zh' ? '读取文件失败' : 'Failed to read file');
    }
  };

  const handleImport = async () => {
    setBusy(true);
    setError(null);
    try {
      let pkg: unknown;
      try {
        pkg = JSON.parse(importText);
      } catch {
        throw new Error(locale === 'zh' ? 'JSON 格式无效' : 'Invalid JSON syntax');
      }
      const res = await fetch('/api/twins/package', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'import',
          pkg,
          passphrase: importPassphrase || undefined,
          visibility: importVisibility,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Import failed');
      onImported(data.twin as PublicAgentTwinSummary);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl border border-slate-700/90 bg-[#101725] shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between bg-[#0B101B]">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              {mode === 'export' ? t.pkgExportTitle : t.pkgImportTitle}
              {mode === 'export' && twin ? ` — ${twin.name}` : ''}
            </h2>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          {/* Built-in Bilingual Creator & Employer Guide */}
          <div className="rounded-xl border border-sky-500/25 bg-[#0A1320] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left text-xs font-medium text-sky-200 hover:bg-sky-500/10 transition-colors"
            >
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                {t.pkgGuideTitle}
              </span>
              {showGuide ? (
                <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              )}
            </button>
            {showGuide && (
              <div className="px-3.5 pb-3 pt-1 border-t border-slate-800/80 space-y-1.5 text-[11px] text-slate-300 leading-relaxed">
                <p>{t.pkgGuideStep1}</p>
                <p>{t.pkgGuideStep2}</p>
                <p>{t.pkgGuideStep3}</p>
              </div>
            )}
          </div>

          {mode === 'export' && twin ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setPackageKind('public_card');
                    setExportedJson('');
                  }}
                  className={`text-left rounded-xl border p-3.5 transition-colors space-y-1.5 ${
                    packageKind === 'public_card'
                      ? 'border-sky-400/60 bg-sky-500/15'
                      : 'border-slate-800 bg-[#0B101B] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-200">
                    <ShieldCheck className="w-4 h-4 text-sky-400" />
                    {t.pkgKindPublic}
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{t.pkgKindPublicDesc}</p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPackageKind('sealed_core');
                    setExportedJson('');
                  }}
                  className={`text-left rounded-xl border p-3.5 transition-colors space-y-1.5 ${
                    packageKind === 'sealed_core'
                      ? 'border-amber-400/60 bg-amber-500/15'
                      : 'border-slate-800 bg-[#0B101B] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                    <Lock className="w-4 h-4 text-amber-400" />
                    {t.pkgKindSealed}
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{t.pkgKindSealedDesc}</p>
                </button>
              </div>

              {packageKind === 'sealed_core' && (
                <div className="rounded-xl border border-amber-500/30 bg-[#0B101B] p-4 space-y-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      {t.pkgPassphraseLabel}
                    </label>
                    <input
                      type="password"
                      value={passphrase}
                      onChange={(e) => setPassphrase(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs font-mono text-slate-100"
                    />
                  </div>
                  {twin.hasExternalUpstream && (
                    <label className="flex items-start gap-2 text-[11px] text-amber-200/90 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeUpstream}
                        onChange={(e) => setIncludeUpstream(e.target.checked)}
                        className="mt-0.5 accent-amber-400"
                      />
                      <span>{t.pkgIncludeUpstream}</span>
                    </label>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleExport}
                  disabled={busy || (packageKind === 'sealed_core' && passphrase.trim().length < 8)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  {busy ? (locale === 'zh' ? '生成中…' : 'Generating...') : t.pkgDownloadBtn}
                </button>
              </div>

              {exportedJson && (
                <div className="rounded-xl border border-emerald-500/35 bg-[#090D14] p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono text-emerald-300">{exportedFilename}</span>
                    <button
                      type="button"
                      onClick={handleCopyExport}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 text-[10px]"
                    >
                      <Copy className="w-3 h-3" />
                      {t.copyBtn}
                    </button>
                  </div>
                  <pre className="max-h-48 overflow-auto text-[10px] font-mono text-slate-300 whitespace-pre-wrap break-all">
                    {exportedJson}
                  </pre>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="rounded-lg border border-emerald-500/25 bg-emerald-950/20 px-3 py-2 flex items-center gap-2 text-[11px] text-emerald-200/90">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{t.pkgAntiSpoofNotice}</span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-sky-300" />
                    {t.pkgUploadFileBtn}
                    <input
                      type="file"
                      accept=".json,.fatepkg.json,application/json"
                      onChange={handleFilePick}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleLoadSampleCard}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-xs text-sky-200"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-sky-300" />
                    {t.pkgLoadSampleBtn}
                  </button>
                </div>

                <select
                  value={importVisibility}
                  onChange={(e) => setImportVisibility(e.target.value as 'private' | 'public')}
                  className="rounded-lg bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                >
                  <option value="private">{t.visPrivate}</option>
                  <option value="public">{t.visPublic}</option>
                </select>
              </div>

              <textarea
                rows={5}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={t.pkgPastePlaceholder}
                className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-2 text-[11px] font-mono text-slate-100"
              />

              {parsedImport && (
                <div className="rounded-xl border border-slate-700 bg-[#0B101B] p-3.5 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-100">
                      {parsedImport.manifest.name}
                    </span>
                    <span
                      className={`font-mono text-[10px] px-2 py-0.5 rounded border ${
                        parsedImport.packageKind === 'sealed_core'
                          ? 'bg-amber-500/15 text-amber-200 border-amber-400/40'
                          : 'bg-sky-500/15 text-sky-200 border-sky-400/40'
                      }`}
                    >
                      {parsedImport.packageKind === 'sealed_core'
                        ? 'AES-256-GCM sealed_core'
                        : 'public_card'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {getIndustryLabel(parsedImport.manifest.industryId, locale)} ·{' '}
                    {getProfessionLabel(
                      parsedImport.manifest.industryId,
                      parsedImport.manifest.professionId,
                      locale
                    )}{' '}
                    · {parsedImport.manifest.capabilityLevel}
                  </div>
                  <p className="text-[11px] text-slate-300">{parsedImport.manifest.tagline}</p>
                  <div className="text-[10px] font-mono text-slate-500">
                    SHA-256: {parsedImport.manifest.coreChecksumSha256?.slice(0, 16) || 'n/a'}…
                  </div>
                </div>
              )}

              {parsedImport?.packageKind === 'sealed_core' && (
                <div>
                  <label className="block text-xs text-amber-200 mb-1 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    {t.pkgPassphraseLabel}
                  </label>
                  <input
                    type="password"
                    value={importPassphrase}
                    onChange={(e) => setImportPassphrase(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg bg-[#090D14] border border-amber-500/40 px-3 py-1.5 text-xs font-mono text-slate-100"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleImport}
                  disabled={
                    busy ||
                    !importText.trim() ||
                    (parsedImport?.packageKind === 'sealed_core' && !importPassphrase.trim())
                  }
                  className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs disabled:opacity-50"
                >
                  {busy ? (locale === 'zh' ? '导入中…' : 'Importing...') : t.pkgImportSubmitBtn}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
