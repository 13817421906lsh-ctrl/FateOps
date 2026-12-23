'use client';

import {
  Check,
  Cpu,
  Edit3,
  Plus,
  ShieldCheck,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import type { PublicProviderSummary } from '@/lib/types';

interface AgentsDrawerProps {
  open: boolean;
  providers: PublicProviderSummary[];
  onClose: () => void;
  onProvidersChanged: (nextProviders: PublicProviderSummary[], nextStatus: unknown) => void;
  onNotify: (msg: string, kind?: 'ok' | 'err' | 'info') => void;
}

const QUICK_PRESETS = [
  {
    label: 'OpenAI',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
  },
  {
    label: 'DeepSeek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
  },
  {
    label: 'Gemini',
    name: 'Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/',
    model: 'gemini-2.5-flash',
  },
  {
    label: 'Ollama (本地)',
    name: 'Ollama Local',
    baseUrl: 'http://localhost:11434/v1',
    model: 'qwen2.5:14b',
  },
];

export function AgentsDrawer({
  open,
  providers,
  onClose,
  onProvidersChanged,
  onNotify,
}: AgentsDrawerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('');
  const [isReferee, setIsReferee] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setBaseUrl('');
    setApiKey('');
    setModel('');
    setIsReferee(false);
  };

  const applyPreset = (p: (typeof QUICK_PRESETS)[number]) => {
    setEditingId(null);
    setName(p.name);
    setBaseUrl(p.baseUrl);
    setModel(p.model);
    if (p.name === 'Ollama Local') setApiKey('ollama');
  };

  const startEdit = (p: PublicProviderSummary) => {
    setEditingId(p.id);
    setName(p.name);
    setBaseUrl(p.baseUrl);
    setApiKey('');
    setModel(p.model);
    setIsReferee(Boolean(p.isReferee));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !baseUrl.trim() || !model.trim()) return;
    setBusy(true);
    try {
      const res = await fetch('/api/providers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingId ?? undefined,
          name: name.trim(),
          baseUrl: baseUrl.trim(),
          apiKey: apiKey.trim(),
          model: model.trim(),
          isReferee,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '保存失败');
      onProvidersChanged(data.providers ?? [], data.status);
      onNotify(editingId ? `已更新 Provider：${name}` : `已添加 Provider：${name}`, 'ok');
      resetForm();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '保存 Provider 失败', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string, label: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/providers?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '删除失败');
      onProvidersChanged(data.providers ?? [], data.status);
      if (editingId === id) resetForm();
      onNotify(`已移除 Provider：${label}`, 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '删除 Provider 失败', 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm">
      <div className="w-full max-w-md h-full bg-[#0E1420] border-l border-slate-700/90 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              模型与 Agent 配置（BYOM）
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 p-1 rounded hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Privacy Notice */}
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-3 text-[11px] leading-relaxed text-emerald-100/90 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong>零登录 · 仅存本地：</strong>所有 API Key 仅保存于{' '}
              <code className="font-mono text-emerald-300">config/providers.local.json</code>
              （已写入 <code className="font-mono">.gitignore</code>，永不上传），同时兼容{' '}
              <code className="font-mono">.env.local</code>。不配置也可流畅使用{' '}
              <strong>App-Bridge（Any AI · $0）</strong>。
            </div>
          </div>

          {/* Saved Providers List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>已配置 Provider ({providers.length})</span>
              <span className="text-slate-500">支持多工位混编</span>
            </div>

            {providers.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-700/80 bg-[#0B0F17] p-4 text-center text-xs text-slate-500">
                当前未配置任何 API Provider，所有工位默认走免 Key{' '}
                <strong className="text-sky-300">App-Bridge</strong> 模式。
              </div>
            ) : (
              <div className="space-y-2">
                {providers.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-lg border border-slate-800 bg-[#111827] p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Zap className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="text-xs font-semibold text-slate-100 truncate">
                          {p.name}
                        </span>
                        <span
                          className={`text-[9px] font-mono px-1.5 py-0.5 rounded border ${
                            p.source === 'env'
                              ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          }`}
                        >
                          {p.source === 'env' ? '.ENV' : 'LOCAL'}
                        </span>
                        {p.isReferee && (
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/30">
                            裁判
                          </span>
                        )}
                      </div>
                      {p.source === 'local' && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEdit(p)}
                            className="p-1 rounded text-slate-400 hover:text-sky-300 hover:bg-slate-800"
                            title="编辑"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p.id, p.name)}
                            className="p-1 rounded text-slate-400 hover:text-rose-300 hover:bg-slate-800"
                            title="删除"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-sky-300 truncate">{p.model}</div>
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 gap-2">
                      <span className="truncate">{p.baseUrl}</span>
                      <span className="shrink-0">{p.maskedApiKey}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add / Edit Form */}
          <form
            onSubmit={handleSave}
            className="rounded-xl border border-slate-800 bg-[#111827] p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-sky-400" />
                {editingId ? '编辑 Provider' : '添加 OpenAI 兼容 Provider'}
              </span>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[11px] text-slate-400 hover:text-slate-200"
                >
                  取消编辑
                </button>
              )}
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="text-[10px] font-mono px-2 py-1 rounded bg-slate-800 hover:bg-sky-500/20 border border-slate-700 hover:border-sky-400/40 text-slate-300 hover:text-sky-200 transition-colors"
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">名称 *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例如：DeepSeek"
                className="w-full rounded-md bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Base URL *</label>
              <input
                type="url"
                required
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://api.deepseek.com/v1"
                className="w-full rounded-md bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                API Key {editingId ? '（留空则保留原 Key）' : '（Ollama 可留空）'}
              </label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-..."
                autoComplete="off"
                className="w-full rounded-md bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Model 名称 *</label>
              <input
                type="text"
                required
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="deepseek-chat"
                className="w-full rounded-md bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isReferee}
                onChange={(e) => setIsReferee(e.target.checked)}
                className="rounded border-slate-600 bg-slate-900"
              />
              设为默认客观裁判模型
            </label>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 rounded-md bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/45 text-xs font-semibold text-sky-200 flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              {busy ? '保存中…' : editingId ? '保存修改' : '保存到本地 providers.local.json'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
