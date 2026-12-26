import type { PublicAgentTwinSummary } from './types';

export function escapeXml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function estimateTextWidth(text: string): number {
  let width = 0;
  for (const ch of text) {
    // Wide CJK characters take ~11px at 11px font size; ASCII chars ~6.6px
    width += ch.charCodeAt(0) > 255 ? 11.2 : 6.6;
  }
  return Math.ceil(width);
}

function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, Math.max(1, maxChars - 1))}…`;
}

export function renderTwinBadgeSvg(
  twin: PublicAgentTwinSummary | null,
  options: { twinId?: string } = {}
): string {
  const leftLabel = 'FateOps';
  let rightLabel: string;
  let rightColor: string;

  if (!twin) {
    const missing = options.twinId ? truncateText(options.twinId, 24) : 'not found';
    rightLabel = `Twin Not Found (${missing})`;
    rightColor = '#64748b';
  } else {
    const cleanName = truncateText(twin.name.replace(/\s+/g, ' ').trim(), 26);
    const origin = twin.twinOrigin ?? (twin.isDemo ? 'sample_template' : 'local_user');
    let statusTag: string;

    if (twin.arenaVerification) {
      const pct = Math.round(twin.arenaVerification.passRate * 100);
      statusTag = `Arena ${pct}%`;
      rightColor = '#059669'; // emerald-600
    } else if (twin.stats.isGoldEmployee) {
      statusTag = `Gold ★${(twin.stats.employerRatingAvg ?? 5).toFixed(1)}`;
      rightColor = '#d97706'; // amber-600
    } else if (origin === 'community_pr') {
      statusTag = 'Community PR';
      rightColor = '#0284c7'; // sky-600
    } else if (origin === 'sample_template') {
      statusTag = 'Sample Template';
      rightColor = '#475569'; // slate-600
    } else {
      statusTag = 'Local Twin';
      rightColor = '#4f46e5'; // indigo-600
    }

    rightLabel = `${cleanName} · ${twin.capabilityLevel} · ${statusTag}`;
  }

  const escapedLeft = escapeXml(leftLabel);
  const escapedRight = escapeXml(rightLabel);
  const leftWidth = Math.max(66, estimateTextWidth(leftLabel) + 18);
  const rightWidth = Math.max(110, estimateTextWidth(rightLabel) + 20);
  const totalWidth = leftWidth + rightWidth;
  const leftCenterX = Math.round((leftWidth / 2) * 10) / 10;
  const rightCenterX = Math.round((leftWidth + rightWidth / 2) * 10) / 10;
  const ariaLabel = escapeXml(`${leftLabel}: ${rightLabel}`);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="24" role="img" aria-label="${ariaLabel}">`,
    `  <title>${ariaLabel}</title>`,
    `  <linearGradient id="fo-s" x2="0" y2="100%">`,
    `    <stop offset="0" stop-color="#fff" stop-opacity=".12"/>`,
    `    <stop offset="1" stop-opacity=".14"/>`,
    `  </linearGradient>`,
    `  <clipPath id="fo-r">`,
    `    <rect width="${totalWidth}" height="24" rx="4" fill="#fff"/>`,
    `  </clipPath>`,
    `  <g clip-path="url(#fo-r)">`,
    `    <rect width="${leftWidth}" height="24" fill="#0f172a"/>`,
    `    <rect x="${leftWidth}" width="${rightWidth}" height="24" fill="${rightColor}"/>`,
    `    <rect width="${totalWidth}" height="24" fill="url(#fo-s)"/>`,
    `  </g>`,
    `  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">`,
    `    <text x="${leftCenterX}" y="16" fill="#020617" fill-opacity=".35">${escapedLeft}</text>`,
    `    <text x="${leftCenterX}" y="15" font-weight="600">${escapedLeft}</text>`,
    `    <text x="${rightCenterX}" y="16" fill="#020617" fill-opacity=".35">${escapedRight}</text>`,
    `    <text x="${rightCenterX}" y="15">${escapedRight}</text>`,
    `  </g>`,
    `</svg>`,
  ].join('\n');
}
