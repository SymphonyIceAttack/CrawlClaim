import { describe, expect, it } from 'vitest';
import { evaluateRobots, parseRobotsTxt } from '../src/robots.js';

describe('robots.txt parser and evaluator', () => {
  it('matches explicit agent rules over wildcard rules', () => {
    const parsed = parseRobotsTxt(`
      User-agent: *
      Allow: /

      User-agent: GPTBot
      Disallow: /
    `);
    const data = { available: true, parsed };

    const gpt = evaluateRobots(data, 'GPTBot', '/');
    expect(gpt.verdict).toBe('Disallow');
    expect(gpt.display).toBe('Disallow');
    expect(gpt.inherited).toBe(false);

    const claude = evaluateRobots(data, 'ClaudeBot', '/');
    expect(claude.verdict).toBe('Allow');
    expect(claude.display).toBe('Allow (*)');
    expect(claude.inherited).toBe(true);
  });

  it('uses longest match with Allow winning ties (RFC 9309)', () => {
    const parsed = parseRobotsTxt(`
      User-agent: ClaudeBot
      Disallow: /pricing
      Allow: /pricing
      Disallow: /pricing/internal
    `);
    const data = { available: true, parsed };

    expect(evaluateRobots(data, 'ClaudeBot', '/pricing').verdict).toBe('Allow');
    expect(evaluateRobots(data, 'ClaudeBot', '/pricing/internal').verdict).toBe('Disallow');
  });

  it('merges grouped and repeated User-agent blocks and ignores unknown directives', () => {
    const parsed = parseRobotsTxt(`
      User-agent: GPTBot
      User-agent: Bytespider
      Content-Signal: search=yes, ai-train=no
      Disallow: /private

      User-agent: GPTBot
      Disallow: /secret
    `);
    const data = { available: true, parsed };

    expect(evaluateRobots(data, 'GPTBot', '/private').verdict).toBe('Disallow');
    expect(evaluateRobots(data, 'GPTBot', '/secret').verdict).toBe('Disallow');
    expect(evaluateRobots(data, 'Bytespider', '/private').verdict).toBe('Disallow');
    expect(evaluateRobots(data, 'Bytespider', '/secret').verdict).toBe('Allow');
  });

  it('returns unlisted when neither agent nor wildcard exists or robots.txt is missing', () => {
    const parsed = parseRobotsTxt(`
      User-agent: Googlebot
      Allow: /
    `);
    const data = { available: true, parsed };
    expect(evaluateRobots(data, 'GPTBot', '/').display).toBe('unlisted');

    const missing = { available: false, parsed: null };
    expect(evaluateRobots(missing, 'GPTBot', '/').display).toBe('unlisted');
  });

  it('returns — for browser baseline', () => {
    const parsed = parseRobotsTxt('User-agent: *\nDisallow: /');
    const res = evaluateRobots({ available: true, parsed }, null, '/');
    expect(res.display).toBe('—');
    expect(res.verdict).toBe('n/a');
  });

  it('supports wildcard * and end anchor $', () => {
    const parsed = parseRobotsTxt(`
      User-agent: *
      Disallow: /*.pdf$
      Allow: /docs/
    `);
    const data = { available: true, parsed };

    expect(evaluateRobots(data, 'GPTBot', '/a/file.pdf').verdict).toBe('Disallow');
    expect(evaluateRobots(data, 'GPTBot', '/a/file.pdf?dl=1').verdict).toBe('Allow');
  });
});
