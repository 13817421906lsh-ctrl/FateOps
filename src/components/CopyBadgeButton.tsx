'use client';

import { Award, Check } from 'lucide-react';
import { useState } from 'react';

interface CopyBadgeButtonProps {
  twinId: string;
  twinName: string;
  baseUrl?: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
}

export function CopyBadgeButton({
  twinId,
  twinName,
  baseUrl,
  label = 'Copy README Badge / 复制 README 徽章',
  copiedLabel = 'Copied! / 已复制',
  className = '',
}: CopyBadgeButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const resolvedBase =
      baseUrl ||
      (typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://fate-ops.vercel.app');
    const cleanBase = resolvedBase.replace(/\/+$/, '');
    const safeAlt = twinName.replace(/[\[\]]/g, '').trim() || twinId;
    const markdown = `[![FateOps · ${safeAlt}](${cleanBase}/api/badge/${encodeURIComponent(twinId)})](${cleanBase}/twins/${encodeURIComponent(twinId)})`;

    try {
      await navigator.clipboard.writeText(markdown);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = markdown;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2400);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={
        className ||
        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100 transition-colors'
      }
    >
      {copied ? (
        <Check className="w-3.5 h-3.5 text-emerald-400" />
      ) : (
        <Award className="w-3.5 h-3.5 text-amber-300" />
      )}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}
