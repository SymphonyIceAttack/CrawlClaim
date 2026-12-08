import type { UserAgentProfile } from './types.js';

export const DEFAULT_UAS: readonly UserAgentProfile[] = [
  {
    id: 'browser',
    name: 'Browser',
    token: null,
    isBrowser: true,
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  },
  {
    id: 'googlebot',
    name: 'Googlebot',
    token: 'Googlebot',
    isBrowser: false,
    userAgent:
      'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  },
  {
    id: 'gptbot',
    name: 'GPTBot',
    token: 'GPTBot',
    isBrowser: false,
    userAgent:
      'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot',
  },
  {
    id: 'claudebot',
    name: 'ClaudeBot',
    token: 'ClaudeBot',
    isBrowser: false,
    userAgent:
      'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ClaudeBot/1.0; +claudebot@anthropic.com',
  },
  {
    id: 'bytespider',
    name: 'Bytespider',
    token: 'Bytespider',
    isBrowser: false,
    userAgent:
      'Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)',
  },
];

const EXTRA_KNOWN_UAS: Record<string, UserAgentProfile> = {
  oaisearchbot: {
    id: 'oaisearchbot',
    name: 'OAI-SearchBot',
    token: 'OAI-SearchBot',
    isBrowser: false,
    userAgent: 'OAI-SearchBot/1.0; +https://openai.com/searchbot',
  },
  'oai-searchbot': {
    id: 'oaisearchbot',
    name: 'OAI-SearchBot',
    token: 'OAI-SearchBot',
    isBrowser: false,
    userAgent: 'OAI-SearchBot/1.0; +https://openai.com/searchbot',
  },
  perplexitybot: {
    id: 'perplexitybot',
    name: 'PerplexityBot',
    token: 'PerplexityBot',
    isBrowser: false,
    userAgent:
      'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
  },
  ccbot: {
    id: 'ccbot',
    name: 'CCBot',
    token: 'CCBot',
    isBrowser: false,
    userAgent: 'CCBot/2.0 (https://commoncrawl.org/faq/)',
  },
  bingbot: {
    id: 'bingbot',
    name: 'Bingbot',
    token: 'bingbot',
    isBrowser: false,
    userAgent:
      'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
  },
};

export function resolveUas(names?: string[]): UserAgentProfile[] {
  if (!names || names.length === 0) {
    return [...DEFAULT_UAS];
  }

  const presetMap = new Map<string, UserAgentProfile>();
  for (const ua of DEFAULT_UAS) {
    presetMap.set(ua.id, ua);
    presetMap.set(ua.name.toLowerCase(), ua);
  }
  for (const [key, ua] of Object.entries(EXTRA_KNOWN_UAS)) {
    presetMap.set(key, ua);
  }

  return names.map((raw) => {
    const clean = raw.trim();
    const key = clean.toLowerCase();
    const found = presetMap.get(key);
    if (found) {
      return found;
    }
    return {
      id: key.replace(/[^a-z0-9_-]/g, ''),
      name: clean,
      token: clean,
      isBrowser: false,
      userAgent: `Mozilla/5.0 (compatible; ${clean}/1.0)`,
    };
  });
}
