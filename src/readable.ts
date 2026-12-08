import type { ClassificationResult, RobotsVerdict } from './types.js';

const NAMED_ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  mdash: '—',
  ndash: '–',
  hellip: '…',
  copy: '©',
  reg: '®',
  trade: '™',
};

function decodeEntities(str: string): string {
  return str.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    const lower = entity.toLowerCase();
    if (lower.startsWith('#x')) {
      const code = Number.parseInt(lower.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    if (lower.startsWith('#')) {
      const code = Number.parseInt(lower.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[lower] ?? match;
  });
}

export function extractReadableText(
  body: string,
  contentType = '',
): { text: string; length: number } {
  if (!body) {
    return { text: '', length: 0 };
  }

  const ct = contentType.toLowerCase();
  if (
    ct &&
    !ct.includes('html') &&
    !ct.includes('xml') &&
    !ct.includes('text/') &&
    !ct.includes('json')
  ) {
    return { text: '', length: 0 };
  }

  if (ct.includes('text/plain') || ct.includes('application/json')) {
    const text = body.replace(/\s+/g, ' ').trim();
    return { text, length: text.length };
  }

  let cleaned = body;
  cleaned = cleaned.replace(/<!--[\s\S]*?-->/g, ' ');
  cleaned = cleaned.replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, ' ');
  cleaned = cleaned.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ');
  cleaned = cleaned.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ');
  cleaned = cleaned.replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ');
  cleaned = cleaned.replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, ' ');
  cleaned = cleaned.replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ');
  cleaned = cleaned.replace(/<[^>]+>/g, ' ');

  const text = decodeEntities(cleaned).replace(/\s+/g, ' ').trim();
  return { text, length: text.length };
}

const BLOCKED_STATUSES = new Set([401, 403, 429, 451]);

export interface ClassifyInput {
  robotsVerdict: RobotsVerdict;
  statusCode: number | null;
  statusLabel: string;
  readable: number;
  isBrowser: boolean;
  error: string | null;
}

export function classifyResult(row: ClassifyInput): ClassificationResult {
  const { robotsVerdict, statusCode, statusLabel, readable, isBrowser, error } = row;

  if (statusLabel === 'TIMEOUT') {
    return { note: 'timeout', contradiction: false, severity: 'warn' };
  }
  if (statusLabel === 'REDIRECT_LIMIT') {
    return { note: 'redirect-limit', contradiction: false, severity: 'warn' };
  }
  if (statusLabel === 'ERR') {
    return { note: error ? `err:${error}` : 'err', contradiction: false, severity: 'warn' };
  }

  const isShell = statusCode === 200 && readable < 200;
  const isBlocked = statusCode !== null && BLOCKED_STATUSES.has(statusCode);
  const robotsAllows = robotsVerdict === 'Allow';

  if (isShell) {
    return {
      note: 'shell',
      contradiction: !isBrowser && robotsAllows,
      severity: !isBrowser && robotsAllows ? 'alert' : 'warn',
    };
  }

  if (isBlocked) {
    const isContradiction = !isBrowser && robotsAllows;
    return {
      note: isContradiction ? 'blocked' : statusCode === 429 ? 'rate-limited' : '',
      contradiction: isContradiction,
      severity: isContradiction ? 'alert' : 'muted',
    };
  }

  if (statusCode !== null && statusCode >= 500) {
    return { note: '5xx', contradiction: false, severity: 'warn' };
  }

  return { note: '', contradiction: false, severity: 'ok' };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatCount(n: number): string {
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('en-US');
}
