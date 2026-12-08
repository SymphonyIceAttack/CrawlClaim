import { describe, expect, it } from 'vitest';
import { classifyResult, extractReadableText, formatBytes } from '../src/readable.js';

describe('readable text extraction', () => {
  it('strips head, script, style, noscript, svg, and comments', () => {
    const html = `<!doctype html>
      <html>
        <head>
          <title>Huge SEO Title That Should Not Count</title>
          <style>.hidden { display: none; }</style>
        </head>
        <body>
          <!-- comment -->
          <div id="root"></div>
          <script>window.__DATA__ = "lots of text here";</script>
          <noscript>Please enable JavaScript to continue.</noscript>
          <svg><text>Logo</text></svg>
        </body>
      </html>`;
    const res = extractReadableText(html, 'text/html; charset=utf-8');
    expect(res.length).toBe(0);
  });

  it('extracts visible body text and decodes common entities', () => {
    const html = `<html><body><h1>Hello &amp; Welcome</h1><p>Price: &quot;Free&quot;</p></body></html>`;
    const res = extractReadableText(html, 'text/html');
    expect(res.text).toBe('Hello & Welcome Price: "Free"');
    expect(res.length).toBe(res.text.length);
  });
});

describe('result classification', () => {
  it('flags shell contradiction when robots Allow + 200 + readable < 200', () => {
    const res = classifyResult({
      robotsVerdict: 'Allow',
      statusCode: 200,
      statusLabel: '200',
      readable: 7,
      isBrowser: false,
      error: null,
    });
    expect(res.note).toBe('shell');
    expect(res.contradiction).toBe(true);
  });

  it('flags blocked contradiction when robots Allow + 403', () => {
    const res = classifyResult({
      robotsVerdict: 'Allow',
      statusCode: 403,
      statusLabel: '403',
      readable: 120,
      isBrowser: false,
      error: null,
    });
    expect(res.note).toBe('blocked');
    expect(res.contradiction).toBe(true);
  });

  it('marks browser shell without contradiction', () => {
    const res = classifyResult({
      robotsVerdict: 'n/a',
      statusCode: 200,
      statusLabel: '200',
      readable: 12,
      isBrowser: true,
      error: null,
    });
    expect(res.note).toBe('shell');
    expect(res.contradiction).toBe(false);
  });

  it('formats bytes cleanly', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(10956)).toBe('10.7 KB');
  });
});
