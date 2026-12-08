import { describe, expect, it } from 'vitest';
import { buildCardSvg } from '../src/card.js';
import { parseArgs } from '../src/cli.js';
import type { CrawlClaimReport } from '../src/types.js';

describe('CLI argument parsing', () => {
  it('parses domain, paths, out, verdict, and json-out flags', () => {
    const opts = parseArgs([
      'vovv.ai',
      '--paths',
      '/,/pricing',
      '--out',
      'card.png',
      '--verdict',
      'robots 写 Allow，实际空壳',
      '--json-out',
      'out.json',
      '--theme',
      'light',
    ]);

    expect(opts.target).toBe('vovv.ai');
    expect(opts.paths).toEqual(['/', '/pricing']);
    expect(opts.out).toBe('card.png');
    expect(opts.verdict).toBe('robots 写 Allow，实际空壳');
    expect(opts.jsonOut).toBe('out.json');
    expect(opts.theme).toBe('light');
  });

  it('throws on unknown option', () => {
    expect(() => parseArgs(['example.com', '--unknown'])).toThrow(/Unknown option/);
  });
});

describe('SVG card generation', () => {
  it('escapes XML characters and includes title, rows, and footer verdict', () => {
    const report: CrawlClaimReport = {
      tool: 'crawlclaim',
      version: '0.1.0',
      domain: 'example.com',
      origin: 'https://example.com',
      paths: ['/'],
      checkedAt: '2026-12-08T00:00:00.000Z',
      disclaimer: 'Simulated UA is not a real crawler.',
      robotsTxt: {
        url: 'https://example.com/robots.txt',
        available: true,
        status: '200',
        statusCode: 200,
      },
      results: [
        {
          path: '/',
          url: 'https://example.com/',
          ua: 'GPTBot',
          uaId: 'gptbot',
          isBrowser: false,
          userAgent: 'GPTBot',
          robots: 'Allow',
          robotsDetail: {
            verdict: 'Allow',
            matchedAgent: 'GPTBot',
            matchedRule: 'Allow: /',
            inherited: false,
          },
          status: 200,
          statusCode: 200,
          statusLabel: '200',
          bytes: 1024,
          readable: 7,
          note: 'shell',
          contradiction: true,
          severity: 'alert',
          redirects: 0,
          finalUrl: 'https://example.com/',
          error: null,
        },
      ],
    };

    const svg = buildCardSvg(report, { verdict: 'Allow & <shell>' });
    expect(svg).toContain('CrawlClaim');
    expect(svg).toContain('example.com');
    expect(svg).toContain('Allow &amp; &lt;shell&gt;');
    expect(svg).toContain('ice:');
    expect(svg).not.toMatch(/[\u4e00-\u9fff]/);
  });
});
