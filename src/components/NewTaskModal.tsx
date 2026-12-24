'use client';

import { Plus, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SkillEmployeeBundle, TaskMode, TraitsDB } from '@/lib/types';

interface NewTaskModalProps {
  open: boolean;
  busy: boolean;
  traits: TraitsDB | null;
  onClose: () => void;
  onSubmit: (payload: {
    title: string;
    briefText: string;
    mode: TaskMode;
    slotCount: number;
    presetId?: string;
    customRubric: string;
    skillIds: string[];
    anonymizeForReferee: boolean;
  }) => void;
}

export function NewTaskModal({ open, busy, traits, onClose, onSubmit }: NewTaskModalProps) {
  const [title, setTitle] = useState('');
  const [briefText, setBriefText] = useState('');
  const [mode, setMode] = useState<TaskMode>('race');
  const [slotCount, setSlotCount] = useState(3);
  const [presetId, setPresetId] = useState<string>('');
  const [customRubric, setCustomRubric] = useState('');
  const [skills, setSkills] = useState<SkillEmployeeBundle[]>([]);
  const [skillIds, setSkillIds] = useState<string[]>([]);
  const [anonymize, setAnonymize] = useState(false);

  useEffect(() => {
    if (!open) return;
    fetch('/api/roster/skills', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setSkills(Array.isArray(d.skills) ? d.skills : []))
      .catch(() => setSkills([]));
  }, [open]);

  if (!open) return null;

  const presets = traits?.taskPresets ?? [];

  const handleSelectPreset = (id: string) => {
    setPresetId(id);
    const chosen = presets.find((p) => p.id === id);
    if (chosen) {
      setSlotCount(chosen.recommendedMbti.length);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !briefText.trim()) return;
    onSubmit({
      title: title.trim(),
      briefText: briefText.trim(),
      mode,
      slotCount,
      presetId: presetId || undefined,
      customRubric,
      skillIds,
      anonymizeForReferee: anonymize,
    });
    setMode('race');
    setSkillIds([]);
    setAnonymize(false);
    setTitle('');
    setBriefText('');
    setCustomRubric('');
    setPresetId('');
    setSlotCount(3);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-xl border border-slate-700/80 bg-[#111827] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <Plus className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-slate-100">新建任务工作区（V0.2）</h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 p-1 rounded hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">编排模式</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('race')}
                className={`text-left rounded-lg border p-2.5 transition-colors ${
                  mode === 'race'
                    ? 'bg-sky-500/15 border-sky-400/60 text-sky-100'
                    : 'bg-[#0B0F17] border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-semibold">Same-Task Race（Race）</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  多工位同题赛马 + 盲审裁判淘汰融合
                </div>
              </button>
              <button
                type="button"
                onClick={() => setMode('orchestrate')}
                className={`text-left rounded-lg border p-2.5 transition-colors ${
                  mode === 'orchestrate'
                    ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-100'
                    : 'bg-[#0B0F17] border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-semibold">Coordinator DAG（Orca）</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  自动拆解有向无环子任务图，按依赖并行调度与验收
                </div>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">任务标题 *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：评估新产品冷启动定价策略"
              className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              原始任务描述与硬性约束 *
            </label>
            <textarea
              required
              rows={4}
              value={briefText}
              onChange={(e) => setBriefText(e.target.value)}
              placeholder="写清楚背景、目标、预算/时间/人力硬约束以及需要回答的核心问题…"
              className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
          </div>

          {/* V0.2 5 Golden Racing Presets */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>黄金赛马阵型（可选）</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSelectPreset('')}
                className={`text-left rounded-lg border p-2.5 transition-colors ${
                  presetId === ''
                    ? 'bg-sky-500/15 border-sky-400/50 text-sky-100'
                    : 'bg-[#0B0F17] border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-semibold mb-0.5">🎯 自主选择 MBTI + 玄学盲盒</div>
                <div className="text-[11px] text-slate-400">
                  不预设阵型，下一步招募时为每个工位自主选择 MBTI，五行星/八字/血型自动盲盒抽取。
                </div>
              </button>

              {presets.map((p) => {
                const active = presetId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPreset(p.id)}
                    className={`text-left rounded-lg border p-2.5 transition-colors ${
                      active
                        ? 'bg-amber-500/15 border-amber-400/55 text-amber-100'
                        : 'bg-[#0B0F17] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-semibold truncate">{p.name}</span>
                    </div>
                    <div className="flex flex-wrap gap-1 mb-1">
                      {p.recommendedMbti.map((code) => (
                        <span
                          key={code}
                          className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800/90 text-sky-300 border border-slate-700"
                        >
                          {code}
                        </span>
                      ))}
                    </div>
                    <div className="text-[10px] leading-snug text-slate-400 line-clamp-2">
                      {p.rationale}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#0B0F17] p-3">
            <div className="text-xs font-medium text-slate-300 mb-2">挂载完整 Skill 员工（可多选，按顺序绑定前 N 个工位）</div>
            {skills.length === 0 ? (
              <div className="text-[11px] text-slate-500 font-mono">
                本地暂无 Skill 员工：git clone &lt;skill-repo-url&gt; roster/skills/&lt;skill-folder&gt;
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {skills.map((s) => (
                  <label
                    key={s.id}
                    className="flex items-start gap-2 rounded border border-slate-800 p-2 text-[11px] text-slate-300 cursor-pointer hover:border-slate-700"
                  >
                    <input
                      type="checkbox"
                      checked={skillIds.includes(s.id)}
                      onChange={(e) =>
                        setSkillIds((prev) =>
                          e.target.checked ? [...prev, s.id] : prev.filter((x) => x !== s.id)
                        )
                      }
                      className="mt-0.5"
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">
                        {s.anonymousAlias} · {s.displayName}
                      </span>
                      <span className="block text-[10px] text-slate-500 font-mono">
                        {s.skillCharCount} 字{s.hasCasebook ? ' · casebook' : ''}{s.hasVoice ? ' · voice' : ''}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            )}
            <label className="mt-2 flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
              <input type="checkbox" checked={anonymize} onChange={(e) => setAnonymize(e.target.checked)} />
              匿名盲跑模式（对裁判隐藏真实人名）
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3 items-start">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">赛马工位数</label>
              <select
                value={slotCount}
                disabled={Boolean(presetId)}
                onChange={(e) => setSlotCount(Number(e.target.value))}
                className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-sky-400 disabled:opacity-60"
              >
                <option value={2}>2 工位</option>
                <option value={3}>3 工位（推荐）</option>
                <option value={4}>4 工位</option>
              </select>
            </div>

            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                自定义验收清单（可选，每行一条）
              </label>
              <textarea
                rows={2}
                value={customRubric}
                onChange={(e) => setCustomRubric(e.target.value)}
                placeholder="留空将自动生成 4 条客观硬性 Rubric 并附带通用 Agent 精炼指令"
                className="w-full rounded-lg bg-[#090D14] border border-slate-700 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/50 text-xs font-semibold text-sky-200 disabled:opacity-50"
            >
              {busy ? '创建中…' : '创建工作区并生成 Rubric'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
