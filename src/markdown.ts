import { formatBytes, formatCount } from './readable.js';
import type { CrawlClaimReport, MarkdownReportOptions } from './types.js';

export function formatMarkdownReport(
  report: CrawlClaimReport,
  options: MarkdownReportOptions = {},
): string {
  const lines: string[] = [];
  const multiPath = report.paths.length > 1;
  const author = options.author ?? 'ice';

  lines.push(`### CrawlClaim · ${report.domain}`);
  lines.push(
    `> robots.txt: \`${report.robotsTxt.status}\` · paths: ${report.paths.map((p) => `\`${p}\``).join(', ')} · Simulated UA ≠ real crawler (raw HTML response per UA)`,
  );
  lines.push('');

  if (multiPath) {
    lines.push('| Path | UA | robots | status | bytes | readable | note |');
    lines.push('| :--- | :--- | :--- | ---: | ---: | ---: | :--- |');
    for (const row of report.results) {
      const readableStr = row.readable === null ? '—' : formatCount(row.readable);
      const bytesStr = row.statusCode === null ? '—' : formatBytes(row.bytes);
      const noteStr = row.note ? `\`${row.note}\`` : '';
      lines.push(
        `| \`${row.path}\` | ${row.ua} | ${row.robots} | ${row.statusLabel} | ${bytesStr} | ${readableStr} | ${noteStr} |`,
      );
    }
  } else {
    lines.push('| UA | robots | status | bytes | readable | note |');
    lines.push('| :--- | :--- | ---: | ---: | ---: | :--- |');
    for (const row of report.results) {
      const readableStr = row.readable === null ? '—' : formatCount(row.readable);
      const bytesStr = row.statusCode === null ? '—' : formatBytes(row.bytes);
      const noteStr = row.note ? `\`${row.note}\`` : '';
      lines.push(
        `| ${row.ua} | ${row.robots} | ${row.statusLabel} | ${bytesStr} | ${readableStr} | ${noteStr} |`,
      );
    }
  }

  lines.push('');
  if (options.verdict) {
    lines.push(`${author}: ${options.verdict}`);
  } else {
    lines.push(`${author}: `);
  }

  return lines.join('\n');
}
