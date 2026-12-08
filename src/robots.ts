import { fetchUrl } from './fetch.js';
import type {
  ParsedRobotsTxt,
  RobotsAgentGroup,
  RobotsEvaluation,
  RobotsRule,
  RobotsTxtData,
} from './types.js';
import { DEFAULT_UAS } from './uas.js';

function compileRulePattern(pattern: string): RegExp {
  let hasEndAnchor = false;
  let core = pattern;
  if (core.endsWith('$')) {
    hasEndAnchor = true;
    core = core.slice(0, -1);
  }
  const escaped = core
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*');
  return new RegExp(`^${escaped}${hasEndAnchor ? '$' : ''}`);
}

export function parseRobotsTxt(rawText: string): ParsedRobotsTxt {
  const cleaned = rawText.replace(/^\uFEFF/, '');
  const lines = cleaned.split(/\r?\n/);

  const groups = new Map<string, RobotsAgentGroup>();
  let currentAgents: string[] = [];
  let sawRuleInGroup = false;

  for (const rawLine of lines) {
    const commentIdx = rawLine.indexOf('#');
    const line = (commentIdx >= 0 ? rawLine.slice(0, commentIdx) : rawLine).trim();
    if (!line) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) continue;

    const field = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    if (field === 'user-agent') {
      if (!value) continue;
      if (sawRuleInGroup) {
        currentAgents = [];
        sawRuleInGroup = false;
      }
      const key = value.toLowerCase();
      currentAgents.push(key);
      if (!groups.has(key)) {
        groups.set(key, { rawAgent: value, rules: [] });
      }
    } else if (field === 'allow' || field === 'disallow') {
      if (currentAgents.length === 0) continue;
      sawRuleInGroup = true;

      if (value === '') {
        if (field === 'disallow') {
          for (const agent of currentAgents) {
            groups.get(agent)?.rules.push({
              type: 'allow',
              path: '',
              regex: /^/,
            });
          }
        }
        continue;
      }

      const normalizedPath =
        value.startsWith('/') || value.startsWith('*') ? value : `/${value}`;
      const regex = compileRulePattern(normalizedPath);

      for (const agent of currentAgents) {
        groups.get(agent)?.rules.push({
          type: field,
          path: normalizedPath,
          regex,
        });
      }
    }
  }

  return { groups };
}

function looksLikeHtmlFallback(body: string, contentType: string): boolean {
  const ct = contentType.toLowerCase();
  if (ct.includes('text/html') || ct.includes('application/xhtml')) {
    return true;
  }
  const head = body.trimStart().slice(0, 200).toLowerCase();
  return head.startsWith('<!doctype html') || head.startsWith('<html');
}

export async function fetchRobotsTxt(
  origin: string,
  options: { timeoutMs?: number; maxRedirects?: number } = {},
): Promise<RobotsTxtData> {
  const url = `${origin}/robots.txt`;
  const browserUa = DEFAULT_UAS[0]!.userAgent;
  const res = await fetchUrl(url, {
    userAgent: browserUa,
    timeoutMs: options.timeoutMs ?? 10000,
    maxRedirects: options.maxRedirects ?? 5,
    accept: 'text/plain,*/*;q=0.8',
  });

  if (res.statusCode === 200) {
    if (looksLikeHtmlFallback(res.body, res.contentType)) {
      return {
        url,
        available: false,
        status: '200 (HTML fallback)',
        statusCode: 200,
        parsed: null,
      };
    }
    return {
      url,
      available: true,
      status: '200',
      statusCode: 200,
      parsed: parseRobotsTxt(res.body),
    };
  }

  return {
    url,
    available: false,
    status: res.statusLabel,
    statusCode: res.statusCode,
    parsed: null,
  };
}

function agentMatches(ruleAgentLower: string, targetTokenLower: string): boolean {
  if (ruleAgentLower === '*') return false;
  if (ruleAgentLower === targetTokenLower) return true;
  const boundary = targetTokenLower[ruleAgentLower.length];
  if (
    targetTokenLower.startsWith(ruleAgentLower) &&
    (boundary === '-' || boundary === '/')
  ) {
    return true;
  }
  return false;
}

function matchGroupRules(rules: RobotsRule[], targetPath: string): RobotsRule | null {
  let best: { rule: RobotsRule; len: number } | null = null;
  for (const rule of rules) {
    if (!rule.regex.test(targetPath)) continue;
    const len = rule.path.length;
    if (
      !best ||
      len > best.len ||
      (len === best.len && rule.type === 'allow' && best.rule.type === 'disallow')
    ) {
      best = { rule, len };
    }
  }
  return best ? best.rule : null;
}

export function evaluateRobots(
  robotsData: Pick<RobotsTxtData, 'available' | 'parsed'> | null,
  agentToken: string | null,
  path: string,
): RobotsEvaluation {
  if (!agentToken) {
    return {
      display: '—',
      verdict: 'n/a',
      matchedAgent: null,
      matchedRule: null,
      inherited: false,
    };
  }

  if (!robotsData || !robotsData.available || !robotsData.parsed) {
    return {
      display: 'unlisted',
      verdict: 'unmentioned',
      matchedAgent: null,
      matchedRule: null,
      inherited: false,
    };
  }

  const { groups } = robotsData.parsed;
  const targetLower = agentToken.toLowerCase();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  let bestAgentKey: string | null = null;
  for (const key of groups.keys()) {
    if (agentMatches(key, targetLower)) {
      if (!bestAgentKey || key.length > bestAgentKey.length) {
        bestAgentKey = key;
      }
    }
  }

  if (bestAgentKey) {
    const group = groups.get(bestAgentKey)!;
    const matched = matchGroupRules(group.rules, normalizedPath);
    if (matched && matched.type === 'disallow') {
      return {
        display: 'Disallow',
        verdict: 'Disallow',
        matchedAgent: group.rawAgent,
        matchedRule: `Disallow: ${matched.path}`,
        inherited: false,
      };
    }
    return {
      display: 'Allow',
      verdict: 'Allow',
      matchedAgent: group.rawAgent,
      matchedRule: matched
        ? matched.path === ''
          ? 'Disallow:'
          : `Allow: ${matched.path}`
        : '(implicit allow)',
      inherited: false,
    };
  }

  const wildcardGroup = groups.get('*');
  if (wildcardGroup) {
    const matched = matchGroupRules(wildcardGroup.rules, normalizedPath);
    if (matched && matched.type === 'disallow') {
      return {
        display: 'Disallow (*)',
        verdict: 'Disallow',
        matchedAgent: '*',
        matchedRule: `Disallow: ${matched.path}`,
        inherited: true,
      };
    }
    return {
      display: 'Allow (*)',
      verdict: 'Allow',
      matchedAgent: '*',
      matchedRule: matched
        ? matched.path === ''
          ? 'Disallow:'
          : `Allow: ${matched.path}`
        : '(implicit allow)',
      inherited: true,
    };
  }

  return {
    display: 'unlisted',
    verdict: 'unmentioned',
    matchedAgent: null,
    matchedRule: null,
    inherited: false,
  };
}
