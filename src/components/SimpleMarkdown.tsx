'use client';

import type { ReactNode } from 'react';

interface SimpleMarkdownProps {
  content: string;
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${tokenIdx}`} className="font-semibold text-slate-100">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${tokenIdx}`}
          className="px-1 py-0.5 rounded bg-slate-800/90 border border-slate-700/70 font-mono text-[11px] text-sky-200"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
    tokenIdx += 1;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

export function SimpleMarkdown({ content }: SimpleMarkdownProps) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];

  let i = 0;
  let blockIdx = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push(
        <div
          key={`blk-${blockIdx++}`}
          className="rounded-lg border border-slate-800 bg-[#090D14] overflow-hidden"
        >
          {lang && (
            <div className="px-3 py-1 border-b border-slate-800/80 text-[10px] font-mono text-slate-400">
              {lang}
            </div>
          )}
          <pre className="p-3 text-[11px] font-mono text-slate-200 whitespace-pre-wrap break-words leading-relaxed overflow-x-auto">
            {codeLines.join('\n')}
          </pre>
        </div>
      );
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2].trim();
      const id = blockIdx++;
      if (level === 1) {
        blocks.push(
          <h2
            key={`blk-${id}`}
            className="text-sm font-semibold text-slate-100 pb-1.5 border-b border-slate-800/80"
          >
            {renderInline(text, `h1-${id}`)}
          </h2>
        );
      } else if (level === 2) {
        blocks.push(
          <h3 key={`blk-${id}`} className="text-xs font-semibold text-sky-200 pt-1">
            {renderInline(text, `h2-${id}`)}
          </h3>
        );
      } else {
        blocks.push(
          <h4 key={`blk-${id}`} className="text-xs font-medium text-slate-200 pt-0.5">
            {renderInline(text, `h3-${id}`)}
          </h4>
        );
      }
      i += 1;
      continue;
    }

    // Blockquote
    if (line.trim().startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      const id = blockIdx++;
      blocks.push(
        <blockquote
          key={`blk-${id}`}
          className="border-l-2 border-sky-500/50 bg-sky-950/20 rounded-r-lg px-3 py-2 text-[11px] text-slate-300 leading-relaxed space-y-1"
        >
          {quoteLines.map((ql, qIdx) => (
            <p key={`q-${id}-${qIdx}`}>{renderInline(ql, `q-${id}-${qIdx}`)}</p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ''));
        i += 1;
      }
      const id = blockIdx++;
      blocks.push(
        <ul key={`blk-${id}`} className="list-disc pl-4 space-y-1 text-xs text-slate-200 leading-relaxed">
          {items.map((item, idx) => (
            <li key={`ul-${id}-${idx}`}>{renderInline(item, `ul-${id}-${idx}`)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i += 1;
      }
      const id = blockIdx++;
      blocks.push(
        <ol key={`blk-${id}`} className="list-decimal pl-4 space-y-1 text-xs text-slate-200 leading-relaxed">
          {items.map((item, idx) => (
            <li key={`ol-${id}-${idx}`}>{renderInline(item, `ol-${id}-${idx}`)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (gather contiguous plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('>') &&
      !/^#{1,3}\s+/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    const id = blockIdx++;
    blocks.push(
      <p key={`blk-${id}`} className="text-xs text-slate-200 leading-relaxed">
        {paraLines.map((pl, pIdx) => (
          <span key={`p-${id}-${pIdx}`}>
            {pIdx > 0 && <br />}
            {renderInline(pl, `p-${id}-${pIdx}`)}
          </span>
        ))}
      </p>
    );
  }

  return <div className="space-y-2.5">{blocks}</div>;
}
