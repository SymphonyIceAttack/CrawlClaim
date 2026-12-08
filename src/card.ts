import { Resvg } from '@resvg/resvg-js';
import { formatBytes, formatCount } from './readable.js';
import type {
  CardRenderOptions,
  CardTheme,
  CrawlClaimReport,
  CrawlClaimRow,
} from './types.js';

interface ThemePalette {
  canvasBg: string;
  cardBg: string;
  cardBorder: string;
  divider: string;
  pathBarBg: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  brandAccent: string;
  allowText: string;
  allowBg: string;
  disallowText: string;
  disallowBg: string;
  unmentionedText: string;
  unmentionedBg: string;
  statusOk: string;
  statusBad: string;
  statusWarn: string;
  rowAlertBg: string;
  rowAlertAccent: string;
  rowWarnBg: string;
  rowWarnAccent: string;
  pillShellBg: string;
  pillShellText: string;
  pillBlockedBg: string;
  pillBlockedText: string;
  pillMutedBg: string;
  pillMutedText: string;
  verdictBg: string;
  verdictLabel: string;
  verdictLine: string;
}

const THEMES: Record<CardTheme, ThemePalette> = {
  dark: {
    canvasBg: '#090B0E',
    cardBg: '#11141A',
    cardBorder: '#232936',
    divider: '#1E2430',
    pathBarBg: '#161B24',
    textPrimary: '#F3F5F8',
    textSecondary: '#9AA4B2',
    textMuted: '#636E7E',
    brandAccent: '#E2E8F0',
    allowText: '#34D399',
    allowBg: '#0E2920',
    disallowText: '#F87171',
    disallowBg: '#2C1519',
    unmentionedText: '#94A3B8',
    unmentionedBg: '#1C222D',
    statusOk: '#E2E8F0',
    statusBad: '#FB7185',
    statusWarn: '#FBBF24',
    rowAlertBg: '#1F1519',
    rowAlertAccent: '#F43F5E',
    rowWarnBg: '#1E1A12',
    rowWarnAccent: '#F59E0B',
    pillShellBg: '#2C2111',
    pillShellText: '#FBBF24',
    pillBlockedBg: '#2E141B',
    pillBlockedText: '#FB7185',
    pillMutedBg: '#1C222D',
    pillMutedText: '#9AA4B2',
    verdictBg: '#0D1015',
    verdictLabel: '#F3F5F8',
    verdictLine: '#2A3242',
  },
  light: {
    canvasBg: '#F4F5F7',
    cardBg: '#FFFFFF',
    cardBorder: '#D8DEE6',
    divider: '#E6EAF0',
    pathBarBg: '#F7F9FB',
    textPrimary: '#111827',
    textSecondary: '#4B5563',
    textMuted: '#6B7280',
    brandAccent: '#111827',
    allowText: '#047857',
    allowBg: '#ECFDF5',
    disallowText: '#B91C1C',
    disallowBg: '#FEF2F2',
    unmentionedText: '#475569',
    unmentionedBg: '#F1F5F9',
    statusOk: '#111827',
    statusBad: '#BE123C',
    statusWarn: '#B45309',
    rowAlertBg: '#FFF5F6',
    rowAlertAccent: '#E11D48',
    rowWarnBg: '#FFFBEB',
    rowWarnAccent: '#D97706',
    pillShellBg: '#FEF3C7',
    pillShellText: '#B45309',
    pillBlockedBg: '#FFE4E6',
    pillBlockedText: '#BE123C',
    pillMutedBg: '#F1F5F9',
    pillMutedText: '#475569',
    verdictBg: '#F8FAFC',
    verdictLabel: '#111827',
    verdictLine: '#CBD5E1',
  },
};

const SANS_FONT =
  "'PingFang SC', 'SF Pro Display', 'Inter', 'Helvetica Neue', 'Noto Sans CJK SC', 'Microsoft YaHei', Arial, sans-serif";
const MONO_FONT =
  "'JetBrains Mono', 'SF Mono', 'Menlo', 'Monaco', 'Consolas', 'PingFang SC', monospace";

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function charUnits(ch: string): number {
  const code = ch.codePointAt(0) ?? 0;
  if (
    (code >= 0x2e80 && code <= 0x9fff) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xff00 && code <= 0xffef) ||
    (code >= 0x3000 && code <= 0x303f)
  ) {
    return 1.85;
  }
  return 1;
}

function wrapText(text: string, maxUnits: number, maxLines = 3): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const lines: string[] = [];
  let current = '';
  let units = 0;

  for (const ch of trimmed) {
    if (ch === '\n') {
      lines.push(current.trimEnd());
      current = '';
      units = 0;
      continue;
    }
    const u = charUnits(ch);
    if (units + u > maxUnits && current.length > 0) {
      const lastSpace = current.lastIndexOf(' ');
      if (lastSpace > current.length * 0.55 && u === 1) {
        lines.push(current.slice(0, lastSpace));
        current = current.slice(lastSpace + 1) + ch;
        units = [...current].reduce((sum, c) => sum + charUnits(c), 0);
      } else {
        lines.push(current);
        current = ch;
        units = u;
      }
      if (lines.length >= maxLines) {
        const lastIdx = maxLines - 1;
        const lastLine = lines[lastIdx] ?? '';
        lines[lastIdx] = `${lastLine.slice(0, -1)}…`;
        return lines;
      }
    } else {
      current += ch;
      units += u;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

function truncate(str: string, maxChars: number): string {
  if (!str || str.length <= maxChars) return str;
  return `${str.slice(0, maxChars - 1)}…`;
}

export function buildCardSvg(
  report: CrawlClaimReport,
  options: Omit<CardRenderOptions, 'scale'> = {},
): string {
  const themeName: CardTheme = options.theme === 'light' ? 'light' : 'dark';
  const t = THEMES[themeName];
  const author = options.author ?? 'ice';
  const verdict = (options.verdict ?? '').trim();

  const W = 1040;
  const PAD = 32;
  const INNER_X = PAD;
  const INNER_W = W - PAD * 2;

  const groups: Array<{ path: string; rows: CrawlClaimRow[] }> = report.paths.map((p) => ({
    path: p,
    rows: report.results.filter((r) => r.path === p),
  }));

  const multiPath = groups.length > 1;
  const dateStr = report.checkedAt.slice(0, 10);

  const COL = {
    ua: INNER_X + 32,
    robots: INNER_X + 225,
    status: INNER_X + 470,
    bytes: INNER_X + 615,
    readable: INNER_X + 760,
    note: INNER_X + 805,
  };

  const HEADER_H = 98;
  const TABLE_HEAD_H = 42;
  const PATH_BAR_H = 38;
  const ROW_H = 54;

  const verdictLines = wrapText(verdict, 88, 3);
  const VERDICT_BOX_H = verdictLines.length > 1 ? 42 + verdictLines.length * 28 : 66;
  const FOOTER_H = VERDICT_BOX_H + 54;

  let bodyH = TABLE_HEAD_H;
  for (const g of groups) {
    if (multiPath) bodyH += PATH_BAR_H;
    bodyH += g.rows.length * ROW_H;
  }
  const CARD_H = HEADER_H + bodyH + FOOTER_H;
  const H = CARD_H + PAD * 2;

  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
  );
  parts.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${t.canvasBg}" />`);
  parts.push(
    `<rect x="${INNER_X}" y="${PAD}" width="${INNER_W}" height="${CARD_H}" rx="16" fill="${t.cardBg}" stroke="${t.cardBorder}" stroke-width="1.5" />`,
  );

  const headerY = PAD;
  const titleText = `CrawlClaim · ${truncate(report.domain, 34)}`;
  parts.push(
    `<text x="${INNER_X + 32}" y="${headerY + 46}" font-family="${SANS_FONT}" font-size="26" font-weight="700" fill="${t.textPrimary}" letter-spacing="-0.4">${esc(titleText)}</text>`,
  );

  const firstPath = report.paths[0] ?? '/';
  const pathLabel = multiPath
    ? `${report.paths.length} paths`
    : `GET ${truncate(firstPath, 40)}`;
  const robotsLabel = `robots.txt: ${report.robotsTxt.status}`;
  parts.push(
    `<text x="${INNER_X + 32}" y="${headerY + 75}" font-family="${MONO_FONT}" font-size="13.5" fill="${t.textSecondary}">${esc(pathLabel)}   ·   ${esc(robotsLabel)}</text>`,
  );

  parts.push(
    `<text x="${INNER_X + INNER_W - 32}" y="${headerY + 44}" text-anchor="end" font-family="${MONO_FONT}" font-size="13.5" fill="${t.textMuted}">${esc(dateStr)}</text>`,
  );
  parts.push(
    `<text x="${INNER_X + INNER_W - 32}" y="${headerY + 74}" text-anchor="end" font-family="${SANS_FONT}" font-size="12.5" fill="${t.textMuted}">用该 UA 请求时的原始 HTML</text>`,
  );

  let y = headerY + HEADER_H;
  parts.push(
    `<line x1="${INNER_X}" y1="${y}" x2="${INNER_X + INNER_W}" y2="${y}" stroke="${t.divider}" stroke-width="1" />`,
  );

  const thY = y + 26;
  parts.push(
    `<text x="${COL.ua}" y="${thY}" font-family="${MONO_FONT}" font-size="12" font-weight="600" fill="${t.textMuted}" letter-spacing="0.8">UA</text>`,
  );
  parts.push(
    `<text x="${COL.robots}" y="${thY}" font-family="${MONO_FONT}" font-size="12" font-weight="600" fill="${t.textMuted}" letter-spacing="0.8">ROBOTS</text>`,
  );
  parts.push(
    `<text x="${COL.status}" y="${thY}" text-anchor="end" font-family="${MONO_FONT}" font-size="12" font-weight="600" fill="${t.textMuted}" letter-spacing="0.8">STATUS</text>`,
  );
  parts.push(
    `<text x="${COL.bytes}" y="${thY}" text-anchor="end" font-family="${MONO_FONT}" font-size="12" font-weight="600" fill="${t.textMuted}" letter-spacing="0.8">BYTES</text>`,
  );
  parts.push(
    `<text x="${COL.readable}" y="${thY}" text-anchor="end" font-family="${MONO_FONT}" font-size="12" font-weight="600" fill="${t.textMuted}" letter-spacing="0.8">READABLE</text>`,
  );
  parts.push(
    `<text x="${COL.note}" y="${thY}" font-family="${MONO_FONT}" font-size="12" font-weight="600" fill="${t.textMuted}" letter-spacing="0.8">NOTE</text>`,
  );

  y += TABLE_HEAD_H;
  parts.push(
    `<line x1="${INNER_X}" y1="${y}" x2="${INNER_X + INNER_W}" y2="${y}" stroke="${t.divider}" stroke-width="1" />`,
  );

  for (const group of groups) {
    if (multiPath) {
      parts.push(
        `<rect x="${INNER_X + 1}" y="${y}" width="${INNER_W - 2}" height="${PATH_BAR_H}" fill="${t.pathBarBg}" />`,
      );
      parts.push(
        `<text x="${COL.ua}" y="${y + 24}" font-family="${MONO_FONT}" font-size="13" font-weight="600" fill="${t.textSecondary}">GET ${esc(truncate(group.path, 70))}</text>`,
      );
      y += PATH_BAR_H;
      parts.push(
        `<line x1="${INNER_X}" y1="${y}" x2="${INNER_X + INNER_W}" y2="${y}" stroke="${t.divider}" stroke-width="1" />`,
      );
    }

    for (const row of group.rows) {
      const rowTop = y;
      const midY = rowTop + 33;

      if (row.contradiction) {
        parts.push(
          `<rect x="${INNER_X + 1}" y="${rowTop}" width="${INNER_W - 2}" height="${ROW_H}" fill="${t.rowAlertBg}" />`,
        );
        parts.push(
          `<rect x="${INNER_X + 1}" y="${rowTop}" width="4" height="${ROW_H}" fill="${t.rowAlertAccent}" />`,
        );
      } else if (row.note === 'shell') {
        parts.push(
          `<rect x="${INNER_X + 1}" y="${rowTop}" width="${INNER_W - 2}" height="${ROW_H}" fill="${t.rowWarnBg}" />`,
        );
        parts.push(
          `<rect x="${INNER_X + 1}" y="${rowTop}" width="4" height="${ROW_H}" fill="${t.rowWarnAccent}" />`,
        );
      }

      parts.push(
        `<text x="${COL.ua}" y="${midY}" font-family="${SANS_FONT}" font-size="16" font-weight="${row.isBrowser ? '500' : '600'}" fill="${row.isBrowser ? t.textSecondary : t.textPrimary}">${esc(truncate(row.ua, 18))}</text>`,
      );

      const robotsVerdict = row.robotsDetail.verdict;
      if (robotsVerdict === 'n/a') {
        parts.push(
          `<text x="${COL.robots}" y="${midY}" font-family="${MONO_FONT}" font-size="15" fill="${t.textMuted}">—</text>`,
        );
      } else {
        const pillBg =
          robotsVerdict === 'Allow'
            ? t.allowBg
            : robotsVerdict === 'Disallow'
              ? t.disallowBg
              : t.unmentionedBg;
        const pillFg =
          robotsVerdict === 'Allow'
            ? t.allowText
            : robotsVerdict === 'Disallow'
              ? t.disallowText
              : t.unmentionedText;
        const pillW = Math.max(76, Math.min(148, row.robots.length * 10 + 26));
        parts.push(
          `<rect x="${COL.robots}" y="${rowTop + 13}" width="${pillW}" height="28" rx="6" fill="${pillBg}" />`,
        );
        parts.push(
          `<text x="${COL.robots + pillW / 2}" y="${rowTop + 32}" text-anchor="middle" font-family="${SANS_FONT}" font-size="13.5" font-weight="600" fill="${pillFg}">${esc(row.robots)}</text>`,
        );
      }

      let statusColor = t.statusOk;
      if (row.statusCode === null) {
        statusColor = t.statusWarn;
      } else if (row.statusCode >= 400) {
        statusColor = t.statusBad;
      } else if (row.statusCode >= 300) {
        statusColor = t.statusWarn;
      }
      parts.push(
        `<text x="${COL.status}" y="${midY}" text-anchor="end" font-family="${MONO_FONT}" font-size="15.5" font-weight="600" fill="${statusColor}">${esc(row.statusLabel)}</text>`,
      );

      const bytesStr = row.statusCode === null ? '—' : formatBytes(row.bytes);
      parts.push(
        `<text x="${COL.bytes}" y="${midY}" text-anchor="end" font-family="${MONO_FONT}" font-size="15" fill="${t.textSecondary}">${esc(bytesStr)}</text>`,
      );

      const readableStr = row.readable === null ? '—' : formatCount(row.readable);
      const isThinOk =
        row.statusCode === 200 && row.readable !== null && row.readable < 200;
      const readableColor = isThinOk ? t.statusWarn : t.textPrimary;
      parts.push(
        `<text x="${COL.readable}" y="${midY}" text-anchor="end" font-family="${MONO_FONT}" font-size="15.5" font-weight="${isThinOk ? '700' : '500'}" fill="${readableColor}">${esc(readableStr)}</text>`,
      );

      if (row.note) {
        let noteBg = t.pillMutedBg;
        let noteFg = t.pillMutedText;
        if (row.note === 'shell') {
          noteBg = t.pillShellBg;
          noteFg = t.pillShellText;
        } else if (row.note === 'blocked' || row.note === 'rate-limited') {
          noteBg = t.pillBlockedBg;
          noteFg = t.pillBlockedText;
        }
        const label = truncate(row.note, 14);
        const badgeW = Math.max(64, Math.min(124, label.length * 8.5 + 22));
        parts.push(
          `<rect x="${COL.note}" y="${rowTop + 14}" width="${badgeW}" height="26" rx="6" fill="${noteBg}" />`,
        );
        parts.push(
          `<text x="${COL.note + badgeW / 2}" y="${rowTop + 32}" text-anchor="middle" font-family="${MONO_FONT}" font-size="12.5" font-weight="600" fill="${noteFg}">${esc(label)}</text>`,
        );
      }

      y += ROW_H;
      parts.push(
        `<line x1="${INNER_X}" y1="${y}" x2="${INNER_X + INNER_W}" y2="${y}" stroke="${t.divider}" stroke-width="1" />`,
      );
    }
  }

  const verdictBoxX = INNER_X + 24;
  const verdictBoxY = y + 16;
  const verdictBoxW = INNER_W - 48;

  parts.push(
    `<rect x="${verdictBoxX}" y="${verdictBoxY}" width="${verdictBoxW}" height="${VERDICT_BOX_H}" rx="10" fill="${t.verdictBg}" stroke="${t.divider}" stroke-width="1" />`,
  );

  const prefixText = `${author}:`;
  const prefixX = verdictBoxX + 18;
  const prefixWidth = Math.max(42, prefixText.length * 10.5 + 8);
  const firstLineY = verdictLines.length > 1 ? verdictBoxY + 34 : verdictBoxY + 39;

  parts.push(
    `<text x="${prefixX}" y="${firstLineY}" font-family="${MONO_FONT}" font-size="16" font-weight="700" fill="${t.verdictLabel}">${esc(prefixText)}</text>`,
  );

  if (verdictLines.length > 0) {
    verdictLines.forEach((line, idx) => {
      const ly = firstLineY + idx * 28;
      parts.push(
        `<text x="${prefixX + prefixWidth}" y="${ly}" font-family="${SANS_FONT}" font-size="16" font-weight="500" fill="${t.textPrimary}">${esc(line)}</text>`,
      );
    });
  } else {
    parts.push(
      `<line x1="${prefixX + prefixWidth}" y1="${firstLineY + 4}" x2="${verdictBoxX + verdictBoxW - 22}" y2="${firstLineY + 4}" stroke="${t.verdictLine}" stroke-width="1.5" stroke-dasharray="4 4" />`,
    );
  }

  const footnoteY = verdictBoxY + VERDICT_BOX_H + 26;
  parts.push(
    `<text x="${INNER_X + 32}" y="${footnoteY}" font-family="${SANS_FONT}" font-size="12" fill="${t.textMuted}">模拟 UA ≠ 真实爬虫 · 仅代表用该 UA 请求时的原始 HTML 响应 · 不含 JS 渲染</text>`,
  );
  parts.push(
    `<text x="${INNER_X + INNER_W - 32}" y="${footnoteY}" text-anchor="end" font-family="${MONO_FONT}" font-size="12" fill="${t.textMuted}">npx crawlclaim</text>`,
  );

  parts.push('</svg>');

  return parts.join('\n');
}

export function renderCardPng(
  report: CrawlClaimReport,
  options: CardRenderOptions = {},
): Uint8Array {
  const svg = buildCardSvg(report, options);
  const scale = options.scale ?? 2;
  const resvg = new Resvg(svg, {
    fitTo: {
      mode: 'zoom',
      value: scale,
    },
    font: {
      loadSystemFonts: true,
    },
  });
  const rendered = resvg.render();
  return rendered.asPng();
}
