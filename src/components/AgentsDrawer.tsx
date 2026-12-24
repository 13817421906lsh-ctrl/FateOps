'use client';

import {
  Check,
  Cpu,
  Edit3,
  Globe,
  PlugZap,
  Plus,
  ShieldCheck,
  Terminal,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import type { AgentAdapterKind, PublicProviderSummary } from '@/lib/types';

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

const CLI_PRESETS = [
  {
    label: 'Claude Code',
    name: 'Claude Code CLI',
    command: 'claude',
    args: '-p\n--output-format\ntext',
    inputMode: 'stdin' as const,
  },
  {
    label: 'Codex',
    name: 'Codex CLI',
    command: 'codex',
    args: 'exec\n-',
    inputMode: 'stdin' as const,
  },
  {
    label: 'Python Script',
    name: 'Local Python Agent',
    command: 'python',
    args: 'scripts/my_agent.py\n--prompt-file\n{{prompt_file}}',
    inputMode: 'file' as const,
  },
];

function parseLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseCommaList(text: string): string[] {
  return text
    .split(/[,\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function AgentsDrawer({
  open,
  providers,
  onClose,
  onProvidersChanged,
  onNotify,
}: AgentsDrawerProps) {
  const [activeKind, setActiveKind] = useState<AgentAdapterKind>('openai_compatible');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [timeoutSec, setTimeoutSec] = useState('180');
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('');
  const [isReferee, setIsReferee] = useState(false);
  const [command, setCommand] = useState('');
  const [argsText, setArgsText] = useState('');
  const [inputMode, setInputMode] = useState<'stdin' | 'file'>('stdin');
  const [cwd, setCwd] = useState('');
  const [envAllowlistText, setEnvAllowlistText] = useState('');
  const [url, setUrl] = useState('');
  const [authHeader, setAuthHeader] = useState('');
  const [hmacSecret, setHmacSecret] = useState('');
  const [responsePath, setResponsePath] = useState('content');
  const [busy, setBusy] = useState(false);
  const [probingId, setProbingId] = useState<string | null>(null);

  if (!open) return null;

  const resetForm = (nextKind?: AgentAdapterKind) => {
    setEditingId(null);
    if (nextKind) setActiveKind(nextKind);
    setName('');
    setTimeoutSec('180');
    setBaseUrl('');
    setApiKey('');
    setModel('');
    setIsReferee(false);
    setCommand('');
    setArgsText('');
    setInputMode('stdin');
    setCwd('');
    setEnvAllowlistText('');
    setUrl('');
    setAuthHeader('');
    setHmacSecret('');
    setResponsePath('content');
  };

  const applyPreset = (p: (typeof QUICK_PRESETS)[number]) => {
    setEditingId(null);
    setActiveKind('openai_compatible');
    setName(p.name);
    setBaseUrl(p.baseUrl);
    setModel(p.model);
    if (p.name === 'Ollama Local') setApiKey('ollama');
  };

  const applyCliPreset = (p: (typeof CLI_PRESETS)[number]) => {
    setEditingId(null);
    setActiveKind('local_cli');
    setName(p.name);
    setCommand(p.command);
    setArgsText(p.args);
    setInputMode(p.inputMode);
  };

  const startEdit = (p: PublicProviderSummary) => {
    setEditingId(p.id);
    setActiveKind(p.kind ?? 'openai_compatible');
    setName(p.name);
    setTimeoutSec(String(Math.round((p.timeoutMs ?? 180_000) / 1000)));
    if (p.kind === 'local_cli') {
      setCommand(p.command ?? '');
      setArgsText((p.args ?? []).join('\n'));
      setInputMode(p.inputMode === 'file' ? 'file' : 'stdin');
      setCwd(p.cwd ?? '');
      setEnvAllowlistText((p.envAllowlist ?? []).join(', '));
    } else if (p.kind === 'webhook') {
      setUrl(p.url ?? p.baseUrl ?? '');
      setAuthHeader('');
      setHmacSecret('');
      setResponsePath(p.responsePath || 'content');
    } else {
      setBaseUrl(p.baseUrl);
      setApiKey('');
      setModel(p.model);
      setIsReferee(Boolean(p.isReferee));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const parsedTimeout = Number(timeoutSec);
    const timeoutMs =
      Number.isFinite(parsedTimeout) && parsedTimeout > 0
        ? Math.round(parsedTimeout * 1000)
        : 180_000;

    const payload: Record<string, unknown> = {
      id: editingId ?? undefined,
      kind: activeKind,
      name: name.trim(),
      enabled: true,
      timeoutMs,
    };

    if (activeKind === 'openai_compatible') {
      if (!baseUrl.trim() || !model.trim()) return;
      payload.baseUrl = baseUrl.trim();
      payload.apiKey = apiKey.trim();
      payload.model = model.trim();
      payload.isReferee = isReferee;
    } else if (activeKind === 'local_cli') {
      if (!command.trim()) return;
      payload.command = command.trim();
      payload.args = parseLines(argsText);
      payload.inputMode = inputMode;
      payload.cwd = cwd.trim() || undefined;
      payload.envAllowlist = parseCommaList(envAllowlistText);
    } else {
      if (!url.trim()) return;
      payload.url = url.trim();
      payload.authHeader = authHeader.trim();
      payload.hmacSecret = hmacSecret.trim();
      payload.responsePath = responsePath.trim() || 'content';
    }

    setBusy(true);
    try {
      const res = await fetch('/api/providers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '保存失败');
      onProvidersChanged(data.providers ?? [], data.status);
      onNotify(editingId ? `已更新执行器：${name}` : `已添加执行器：${name}`, 'ok');
      resetForm(activeKind);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '保存执行器失败', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleProbe = async (p: PublicProviderSummary) => {
    setProbingId(p.id);
    try {
      const res = await fetch('/api/providers', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: p.id, kind: p.kind }),
      });
      const data = await res.json();
      onNotify(`${p.name}：${data.message || (res.ok ? '探测通过' : '探测失败')}`, data.ok ? 'ok' : 'err');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '连通性探测失败', 'err');
    } finally {
      setProbingId(null);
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
      if (editingId === id) resetForm(activeKind);
      onNotify(`已移除执行器：${label}`, 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '删除执行器失败', 'err');
    } finally {
      setBusy(false);
    }
  };

  const kindBadge = (kind: AgentAdapterKind) => {
    if (kind === 'local_cli') {
      return (
        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded border bg-amber-500/15 text-amber-300 border-amber-500/30">
          CLI
        </span>
      );
    }
    if (kind === 'webhook') {
      return (
        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded border bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30">
          WEBHOOK
        </span>
      );
    }
    return (
      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded border bg-emerald-500/15 text-emerald-300 border-emerald-500/30">
        API
      </span>
    );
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
                        {p.kind === 'local_cli' ? (
                          <Terminal className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        ) : p.kind === 'webhook' ? (
                          <Globe className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
                        ) : (
                          <Zap className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        )}
                        <span className="text-xs font-semibold text-slate-100 truncate">
                          {p.name}
                        </span>
                        {kindBadge(p.kind ?? 'openai_compatible')}
                        {p.source === 'env' && (
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded border bg-sky-500/15 text-sky-300 border-sky-500/30">
                            .ENV
                          </span>
                        )}
                        {p.isReferee && (
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/30">
                            裁判
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleProbe(p)}
                          disabled={probingId === p.id}
                          className="p-1 rounded text-slate-400 hover:text-emerald-300 hover:bg-slate-800 disabled:opacity-50"
                          title="连通性探测"
                        >
                          <PlugZap className="w-3.5 h-3.5" />
                        </button>
                        {p.source === 'local' && (
                          <>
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
                          </>
                        )}
                      </div>
                    </div>
                    <div className="text-[11px] font-mono text-sky-300 truncate">{p.model}</div>
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 gap-2">
                      <span className="truncate">{p.baseUrl}</span>
                      <span className="shrink-0">
                        {p.kind === 'webhook' && p.hasHmacSecret ? 'HMAC · ' : ''}
                        {p.maskedApiKey}
                      </span>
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
                {editingId ? '编辑执行器' : '添加执行器'}
              </span>
              {editingId && (
                <button
                  type="button"
                  onClick={() => resetForm(activeKind)}
                  className="text-[11px] text-slate-400 hover:text-slate-200"
                >
                  取消编辑
                </button>
              )}
            </div>

            {/* Adapter Type Tabs */}
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#090D14] p-1 border border-slate-800">
              {([
                { id: 'openai_compatible', label: 'API Model' },
                { id: 'local_cli', label: 'Local CLI' },
                { id: 'webhook', label: 'Webhook' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveKind(tab.id)}
                  className={`py-1.5 rounded-md text-[11px] font-medium transition-colors ${
                    activeKind === tab.id
                      ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Quick Presets */}
            {activeKind === 'openai_compatible' && (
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
            )}
            {activeKind === 'local_cli' && (
              <div className="flex flex-wrap gap-1.5">
                {CLI_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => applyCliPreset(p)}
                    className="text-[10px] font-mono px-2 py-1 rounded bg-slate-800 hover:bg-amber-500/20 border border-slate-700 hover:border-amber-400/40 text-slate-300 hover:text-amber-200 transition-colors"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}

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

            {activeKind === 'openai_compatible' && (
              <>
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
              </>
            )}

            {activeKind === 'local_cli' && (
              <>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Command *</label>
                  <input
                    type="text"
                    required
                    value={command}
                    onChange={(e) => setCommand(e.target.value)}
                    placeholder="claude / codex / python"
                    className="w-full rounded-md bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    参数 Args（每行一个参数，file 模式支持 {'{{prompt_file}}'}）
                  </label>
                  <textarea
                    rows={3}
                    value={argsText}
                    onChange={(e) => setArgsText(e.target.value)}
                    placeholder={'-p\n--output-format\ntext'}
                    className="w-full rounded-md bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">输入方式</label>
                    <select
                      value={inputMode}
                      onChange={(e) => setInputMode(e.target.value === 'file' ? 'file' : 'stdin')}
                      className="w-full rounded-md bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-sky-400"
                    >
                      <option value="stdin">stdin</option>
                      <option value="file">file (temp)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">超时（秒）</label>
                    <input
                      type="number"
                      min={5}
                      value={timeoutSec}
                      onChange={(e) => setTimeoutSec(e.target.value)}
                      className="w-full rounded-md bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-sky-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">工作目录 cwd（可选）</label>
                  <input
                    type="text"
                    value={cwd}
                    onChange={(e) => setCwd(e.target.value)}
                    placeholder="留空默认项目根目录"
                    className="w-full rounded-md bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    环境变量白名单 envAllowlist（逗号分隔，可选）
                  </label>
                  <input
                    type="text"
                    value={envAllowlistText}
                    onChange={(e) => setEnvAllowlistText(e.target.value)}
                    placeholder="ANTHROPIC_API_KEY, OPENAI_API_KEY"
                    className="w-full rounded-md bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
              </>
            )}

            {activeKind === 'webhook' && (
              <>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Webhook URL *</label>
                  <input
                    type="url"
                    required
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="Webhook endpoint URL"
                    className="w-full rounded-md bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Authorization Header {editingId ? '（留空保留原值）' : '（可选）'}
                  </label>
                  <input
                    type="password"
                    value={authHeader}
                    onChange={(e) => setAuthHeader(e.target.value)}
                    placeholder="Bearer sk-..."
                    autoComplete="off"
                    className="w-full rounded-md bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    HMAC Secret {editingId ? '（留空保留原值）' : '（可选，附带 X-FateOps-Signature）'}
                  </label>
                  <input
                    type="password"
                    value={hmacSecret}
                    onChange={(e) => setHmacSecret(e.target.value)}
                    placeholder="webhook-signing-secret"
                    autoComplete="off"
                    className="w-full rounded-md bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">responsePath</label>
                    <input
                      type="text"
                      value={responsePath}
                      onChange={(e) => setResponsePath(e.target.value)}
                      placeholder="content"
                      className="w-full rounded-md bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-sky-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">超时（秒）</label>
                    <input
                      type="number"
                      min={5}
                      value={timeoutSec}
                      onChange={(e) => setTimeoutSec(e.target.value)}
                      className="w-full rounded-md bg-[#090D14] border border-slate-700 px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-sky-400"
                    />
                  </div>
                </div>
              </>
            )}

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
