import { Resvg } from '@resvg/resvg-js';
import { formatBytes, formatCount } from './readable.js';
import type {
  CardRenderOptions,
  CardTheme,
  CrawlClaimReport,
  CrawlClaimRow,
} from './types.js';

interface ThemePalette {
  bg: string;
  ruleStrong: string;
  rule: string;
  pathBand: string;
  ink: string;
  inkSecondary: string;
  inkMuted: string;
  inkFaint: string;
  allow: string;
  disallow: string;
  signal: string;
  signalWarn: string;
}

const THEMES: Record<CardTheme, ThemePalette> = {
  dark: {
    bg: '#0C0C0C',
    ruleStrong: '#2E2E2E',
    rule: '#1D1D1D',
    pathBand: '#121212',
    ink: '#EDEDED',
    inkSecondary: '#A1A1A1',
    inkMuted: '#6E6E6E',
    inkFaint: '#4A4A4A',
    allow: '#5CE0A8',
    disallow: '#F06A6A',
    signal: '#FF6B4A',
    signalWarn: '#EAB308',
  },
  light: {
    bg: '#FAFAFA',
    ruleStrong: '#171717',
    rule: '#E5E5E5',
    pathBand: '#F2F2F2',
    ink: '#111111',
    inkSecondary: '#525252',
    inkMuted: '#737373',
    inkFaint: '#A3A3A3',
    allow: '#15803D',
    disallow: '#B91C1C',
    signal: '#DC2626',
    signalWarn: '#B45309',
  },
};

const SANS_FONT =
  "'SF Pro Display', 'Inter', 'Helvetica Neue', 'PingFang SC', Arial, sans-serif";
const MONO_FONT =
  "'SF Mono', 'JetBrains Mono', 'Menlo', 'Monaco', 'Consolas', 'PingFang SC', monospace";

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

  // Edge-to-edge Swiss editorial grid (no nested rounded boxes, no glowing pills)
  const W = 1040;
  const MX = 56;
  const MY = 48;
  const CONTENT_W = W - MX * 2; // 928

  const groups: Array<{ path: string; rows: CrawlClaimRow[] }> = report.paths.map((p) => ({
    path: p,
    rows: report.results.filter((r) => r.path === p),
  }));

  const multiPath = groups.length > 1;
  const dateStr = report.checkedAt.slice(0, 10);

  const COL = {
    ua: MX,
    robots: MX + 215,
    status: MX + 470,
    bytes: MX + 635,
    readable: MX + 795,
    note: W - MX,
  };

  const HEADER_H = 74;
  const TABLE_HEAD_H = 40;
  const PATH_BAR_H = 36;
  const ROW_H = 52;

  const verdictLines = wrapText(verdict, 110, 3);
  const VERDICT_H = verdictLines.length > 1 ? 24 + verdictLines.length * 26 : 44;
  const FOOTER_H = VERDICT_H + 46;

  let bodyH = TABLE_HEAD_H;
  for (const g of groups) {
    if (multiPath) bodyH += PATH_BAR_H;
    bodyH += g.rows.length * ROW_H;
  }
  const H = MY * 2 + HEADER_H + bodyH + FOOTER_H;

  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
  );

  // Flat solid editorial background
  parts.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${t.bg}" />`);

  // Header
  const headerTop = MY;
  parts.push(
    `<text x="${MX}" y="${headerTop + 26}" font-family="${SANS_FONT}" font-size="25" font-weight="600" fill="${t.ink}" letter-spacing="-0.5">CrawlClaim <tspan fill="${t.inkMuted}" font-weight="400">·</tspan> ${esc(truncate(report.domain, 34))}</text>`,
  );

  const firstPath = report.paths[0] ?? '/';
  const metaRight = multiPath
    ? `${report.paths.length} paths · robots.txt ${report.robotsTxt.status} · ${dateStr}`
    : `GET ${truncate(firstPath, 28)} · robots.txt ${report.robotsTxt.status} · ${dateStr}`;
  parts.push(
    `<text x="${W - MX}" y="${headerTop + 24}" text-anchor="end" font-family="${MONO_FONT}" font-size="13" fill="${t.inkMuted}">${esc(metaRight)}</text>`,
  );

  // Subtle subtitle under title
  parts.push(
    `<text x="${MX}" y="${headerTop + 52}" font-family="${MONO_FONT}" font-size="12.5" fill="${t.inkMuted}">robots.txt declaration vs. raw HTTP response per User-Agent</text>`,
  );

  // Crisp top table rule
  let y = headerTop + HEADER_H;
  parts.push(
    `<line x1="${MX}" y1="${y}" x2="${W - MX}" y2="${y}" stroke="${t.ruleStrong}" stroke-width="1.5" />`,
  );

  // Column headers
  const thY = y + 25;
  parts.push(
    `<text x="${COL.ua}" y="${thY}" font-family="${MONO_FONT}" font-size="11.5" font-weight="600" fill="${t.inkMuted}" letter-spacing="0.9">UA</text>`,
  );
  parts.push(
    `<text x="${COL.robots}" y="${thY}" font-family="${MONO_FONT}" font-size="11.5" font-weight="600" fill="${t.inkMuted}" letter-spacing="0.9">ROBOTS</text>`,
  );
  parts.push(
    `<text x="${COL.status}" y="${thY}" text-anchor="end" font-family="${MONO_FONT}" font-size="11.5" font-weight="600" fill="${t.inkMuted}" letter-spacing="0.9">STATUS</text>`,
  );
  parts.push(
    `<text x="${COL.bytes}" y="${thY}" text-anchor="end" font-family="${MONO_FONT}" font-size="11.5" font-weight="600" fill="${t.inkMuted}" letter-spacing="0.9">BYTES</text>`,
  );
  parts.push(
    `<text x="${COL.readable}" y="${thY}" text-anchor="end" font-family="${MONO_FONT}" font-size="11.5" font-weight="600" fill="${t.inkMuted}" letter-spacing="0.9">READABLE</text>`,
  );
  parts.push(
    `<text x="${COL.note}" y="${thY}" text-anchor="end" font-family="${MONO_FONT}" font-size="11.5" font-weight="600" fill="${t.inkMuted}" letter-spacing="0.9">NOTE</text>`,
  );

  y += TABLE_HEAD_H;
  parts.push(
    `<line x1="${MX}" y1="${y}" x2="${W - MX}" y2="${y}" stroke="${t.rule}" stroke-width="1" />`,
  );

  // Rows
  for (const group of groups) {
    if (multiPath) {
      parts.push(
        `<rect x="${MX}" y="${y}" width="${CONTENT_W}" height="${PATH_BAR_H}" fill="${t.pathBand}" />`,
      );
      parts.push(
        `<text x="${COL.ua + 8}" y="${y + 23}" font-family="${MONO_FONT}" font-size="12.5" font-weight="600" fill="${t.inkSecondary}">GET ${esc(truncate(group.path, 72))}</text>`,
      );
      y += PATH_BAR_H;
      parts.push(
        `<line x1="${MX}" y1="${y}" x2="${W - MX}" y2="${y}" stroke="${t.rule}" stroke-width="1" />`,
      );
    }

    for (const row of group.rows) {
      const midY = y + 32;

      // UA name
      parts.push(
        `<text x="${COL.ua}" y="${midY}" font-family="${SANS_FONT}" font-size="15.5" font-weight="${row.isBrowser ? '400' : '500'}" fill="${row.isBrowser ? t.inkSecondary : t.ink}">${esc(truncate(row.ua, 18))}</text>`,
      );

      // robots declaration (clean plain text, no pill)
      const robotsVerdict = row.robotsDetail.verdict;
      const robotsColor =
        robotsVerdict === 'Allow'
          ? t.allow
          : robotsVerdict === 'Disallow'
            ? t.disallow
            : t.inkMuted;
      parts.push(
        `<text x="${COL.robots}" y="${midY}" font-family="${MONO_FONT}" font-size="14.5" font-weight="${robotsVerdict === 'Allow' || robotsVerdict === 'Disallow' ? '500' : '400'}" fill="${robotsColor}">${esc(row.robots)}</text>`,
      );

      // HTTP status
      let statusColor = t.ink;
      if (row.statusCode === null) {
        statusColor = t.signalWarn;
      } else if (row.statusCode >= 400) {
        statusColor = t.signal;
      } else if (row.statusCode >= 300) {
        statusColor = t.signalWarn;
      }
      parts.push(
        `<text x="${COL.status}" y="${midY}" text-anchor="end" font-family="${MONO_FONT}" font-size="15" font-weight="${row.statusCode !== null && row.statusCode >= 400 ? '600' : '400'}" fill="${statusColor}">${esc(row.statusLabel)}</text>`,
      );

      // Bytes
      const bytesStr = row.statusCode === null ? '—' : formatBytes(row.bytes);
      parts.push(
        `<text x="${COL.bytes}" y="${midY}" text-anchor="end" font-family="${MONO_FONT}" font-size="14.5" fill="${t.inkSecondary}">${esc(bytesStr)}</text>`,
      );

      // Readable chars
      const readableStr = row.readable === null ? '—' : formatCount(row.readable);
      const isThinOk =
        row.statusCode === 200 && row.readable !== null && row.readable < 200;
      const readableColor = isThinOk
        ? row.contradiction
          ? t.signal
          : t.signalWarn
        : t.ink;
      parts.push(
        `<text x="${COL.readable}" y="${midY}" text-anchor="end" font-family="${MONO_FONT}" font-size="15" font-weight="${isThinOk ? '600' : '400'}" fill="${readableColor}">${esc(readableStr)}</text>`,
      );

      // Note (flush-right sharp typographic label, no pill)
      if (row.note) {
        const noteColor = row.contradiction
          ? t.signal
          : row.note === 'shell'
            ? t.signalWarn
            : t.inkSecondary;
        parts.push(
          `<text x="${COL.note}" y="${midY}" text-anchor="end" font-family="${MONO_FONT}" font-size="14" font-weight="${row.contradiction ? '600' : '500'}" fill="${noteColor}">${esc(truncate(row.note, 14))}</text>`,
        );
      } else {
        parts.push(
          `<text x="${COL.note}" y="${midY}" text-anchor="end" font-family="${MONO_FONT}" font-size="14" fill="${t.inkFaint}">—</text>`,
        );
      }

      y += ROW_H;
      parts.push(
        `<line x1="${MX}" y1="${y}" x2="${W - MX}" y2="${y}" stroke="${t.rule}" stroke-width="1" />`,
      );
    }
  }

  // Bottom strong rule closing the table
  parts.push(
    `<line x1="${MX}" y1="${y}" x2="${W - MX}" y2="${y}" stroke="${t.ruleStrong}" stroke-width="1.5" />`,
  );

  // Verdict line (direct, clean, zero nested box)
  const verdictY = y + 32;
  const prefixText = `${author}:`;
  const prefixW = Math.max(36, prefixText.length * 8.5 + 10);

  parts.push(
    `<text x="${MX}" y="${verdictY}" font-family="${MONO_FONT}" font-size="15" font-weight="600" fill="${t.inkSecondary}">${esc(prefixText)}</text>`,
  );

  if (verdictLines.length > 0) {
    verdictLines.forEach((line, idx) => {
      parts.push(
        `<text x="${MX + prefixW}" y="${verdictY + idx * 26}" font-family="${SANS_FONT}" font-size="15" font-weight="400" fill="${t.ink}">${esc(line)}</text>`,
      );
    });
  } else {
    parts.push(
      `<line x1="${MX + prefixW}" y1="${verdictY + 3}" x2="${W - MX}" y2="${verdictY + 3}" stroke="${t.ruleStrong}" stroke-width="1" stroke-dasharray="3 4" />`,
    );
  }

  // Quiet bottom metadata line
  const footnoteY = y + VERDICT_H + 34;
  parts.push(
    `<text x="${MX}" y="${footnoteY}" font-family="${MONO_FONT}" font-size="11.5" fill="${t.inkFaint}">Simulated UA ≠ real crawler · raw HTML response only · no JS execution</text>`,
  );
  parts.push(
    `<text x="${W - MX}" y="${footnoteY}" text-anchor="end" font-family="${MONO_FONT}" font-size="11.5" fill="${t.inkFaint}">npx crawlclaim</text>`,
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
