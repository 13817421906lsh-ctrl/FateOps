export interface StructuredSections {
  conclusion: string;
  evidence: string;
  risks: string;
  actions: string;
  rawFallback: string;
  hasAllFour: boolean;
}

const SECTION_PATTERNS = {
  conclusion: /^##\s*(?:1[.、\s]*)?核心结论.*$/m,
  evidence: /^##\s*(?:2[.、\s]*)?支撑论据.*$/m,
  risks: /^##\s*(?:3[.、\s]*)?最大风险.*$/m,
  actions: /^##\s*(?:4[.、\s]*)?行动项.*$/m,
};

export function parseStructuredSections(markdown: string): StructuredSections {
  if (!markdown || !markdown.trim()) {
    return {
      conclusion: '',
      evidence: '',
      risks: '',
      actions: '',
      rawFallback: '',
      hasAllFour: false,
    };
  }

  const hits: Array<{ key: 'conclusion' | 'evidence' | 'risks' | 'actions'; start: number; bodyStart: number }> = [];
  for (const key of Object.keys(SECTION_PATTERNS) as Array<keyof typeof SECTION_PATTERNS>) {
    const match = SECTION_PATTERNS[key].exec(markdown);
    if (match && match.index !== undefined) {
      hits.push({
        key,
        start: match.index,
        bodyStart: match.index + match[0].length,
      });
    }
  }

  hits.sort((a, b) => a.start - b.start);

  const result: StructuredSections = {
    conclusion: '',
    evidence: '',
    risks: '',
    actions: '',
    rawFallback: markdown.trim(),
    hasAllFour: hits.length === 4,
  };

  for (let i = 0; i < hits.length; i++) {
    const current = hits[i];
    const nextStart = i + 1 < hits.length ? hits[i + 1].start : markdown.length;
    result[current.key] = markdown.slice(current.bodyStart, nextStart).trim();
  }

  return result;
}
