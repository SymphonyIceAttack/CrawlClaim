import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { renderCardPng } from './card.js';
import { runCrawlClaim } from './index.js';
import { formatMarkdownReport } from './markdown.js';
import type { CliOptions } from './types.js';

const HELP_TEXT = `CrawlClaim — Compare robots.txt declarations against raw HTTP responses per User-Agent.

Usage:
  crawlclaim <domain> [options]

Examples:
  npx crawlclaim example.com
  crawlclaim vovv.ai --paths /,/pricing --out card.png
  crawlclaim example.com --verdict "robots 写 Allow，实际给空壳"
  crawlclaim example.com --json-out report.json

Options:
  --paths <list>         Comma-separated paths to test (default: /)
  --out <file>           Output PNG path (default: crawlclaim-<domain>.png)
  --no-out               Skip PNG generation (terminal output only)
  --verdict <text>       Footer note after "ice:" on the card and terminal output
  --author <name>        Footer label prefix (default: ice)
  --theme <dark|light>   Card theme (default: dark)
  --json                 Print JSON to stdout instead of Markdown table
  --json-out <file>      Write full JSON report to a file
  --uas <list>           Override UA list (default: Browser,Googlebot,GPTBot,ClaudeBot,Bytespider)
  --timeout <ms>         Per-request timeout in ms (default: 10000)
  --max-redirects <n>    Max HTTP redirects to follow (default: 5)
  -h, --help             Show this help
  -v, --version          Show version

Note:
  Simulated UA ≠ real crawler. Results describe raw HTML responses when requested with each UA.
`;

export function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    target: null,
    paths: undefined,
    out: undefined,
    noOut: false,
    verdict: '',
    author: 'ice',
    theme: 'dark',
    jsonStdout: false,
    jsonOut: undefined,
    uas: undefined,
    timeoutMs: 10000,
    maxRedirects: 5,
    help: false,
    version: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg) continue;

    if (arg === '-h' || arg === '--help') {
      opts.help = true;
    } else if (arg === '-v' || arg === '--version') {
      opts.version = true;
    } else if (arg === '--no-out' || arg === '--no-png' || arg === '--no-image') {
      opts.noOut = true;
    } else if (arg === '--json') {
      const next = argv[i + 1];
      if (next && !next.startsWith('-') && next.endsWith('.json')) {
        opts.jsonOut = next;
        i += 1;
      } else {
        opts.jsonStdout = true;
      }
    } else if (arg === '--json-out') {
      opts.jsonOut = argv[++i];
    } else if (arg === '--paths' || arg === '-p') {
      const val = argv[++i] ?? '';
      opts.paths = val
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (arg === '--out' || arg === '-o') {
      opts.out = argv[++i];
    } else if (arg === '--verdict') {
      opts.verdict = argv[++i] ?? '';
    } else if (arg === '--author') {
      opts.author = argv[++i] || 'ice';
    } else if (arg === '--theme') {
      opts.theme = argv[++i] === 'light' ? 'light' : 'dark';
    } else if (arg === '--uas') {
      const val = argv[++i] ?? '';
      opts.uas = val
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (arg === '--timeout') {
      const n = Number.parseInt(argv[++i] ?? '', 10);
      if (Number.isFinite(n) && n > 0) opts.timeoutMs = n;
    } else if (arg === '--max-redirects') {
      const n = Number.parseInt(argv[++i] ?? '', 10);
      if (Number.isFinite(n) && n >= 0) opts.maxRedirects = n;
    } else if (arg.startsWith('--')) {
      throw new Error(`Unknown option: ${arg}`);
    } else if (!opts.target) {
      opts.target = arg;
    } else {
      throw new Error(`Unexpected argument: ${arg}`);
    }
  }

  return opts;
}

function safeDomainSlug(domain: string): string {
  return domain.toLowerCase().replace(/[^a-z0-9.-]/g, '_');
}

export async function main(argv: string[]): Promise<void> {
  let opts: CliOptions;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`Error: ${msg}\n`);
    console.error('Run `crawlclaim --help` for usage.');
    process.exitCode = 1;
    return;
  }

  if (opts.help) {
    console.log(HELP_TEXT);
    return;
  }

  if (opts.version) {
    console.log('crawlclaim 0.1.0');
    return;
  }

  if (!opts.target) {
    console.error('Error: missing <domain> argument.\n');
    console.error(HELP_TEXT);
    process.exitCode = 1;
    return;
  }

  if (!opts.jsonStdout) {
    process.stderr.write(`Checking ${opts.target}...\n`);
  }

  let report;
  try {
    report = await runCrawlClaim(opts.target, {
      paths: opts.paths,
      uas: opts.uas,
      timeoutMs: opts.timeoutMs,
      maxRedirects: opts.maxRedirects,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`Failed to check ${opts.target}: ${msg}`);
    process.exitCode = 1;
    return;
  }

  const outputPayload = {
    ...report,
    verdict: opts.verdict || null,
    author: opts.author,
  };

  if (opts.jsonOut) {
    await writeFile(opts.jsonOut, `${JSON.stringify(outputPayload, null, 2)}\n`, 'utf8');
  }

  let pngPath: string | null = null;
  if (!opts.noOut) {
    pngPath = opts.out || `crawlclaim-${safeDomainSlug(report.domain)}.png`;
    const pngBuffer = renderCardPng(report, {
      verdict: opts.verdict,
      author: opts.author,
      theme: opts.theme,
    });
    await writeFile(pngPath, pngBuffer);
  }

  if (opts.jsonStdout) {
    console.log(JSON.stringify(outputPayload, null, 2));
  } else {
    console.log('');
    console.log(
      formatMarkdownReport(report, {
        verdict: opts.verdict,
        author: opts.author,
      }),
    );
    console.log('');
    if (pngPath) {
      process.stderr.write(`Card saved: ${path.resolve(pngPath)}\n`);
    }
    if (opts.jsonOut) {
      process.stderr.write(`JSON saved: ${path.resolve(opts.jsonOut)}\n`);
    }
  }
}
