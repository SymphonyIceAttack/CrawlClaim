import { fetchUrl, normalizePath, normalizeTarget } from './fetch.js';
import { classifyResult, extractReadableText } from './readable.js';
import { evaluateRobots, fetchRobotsTxt } from './robots.js';
import type {
  CrawlClaimReport,
  CrawlClaimRow,
  RunCrawlClaimOptions,
} from './types.js';
import { resolveUas } from './uas.js';

export async function runCrawlClaim(
  targetInput: string,
  options: RunCrawlClaimOptions = {},
): Promise<CrawlClaimReport> {
  const { origin, domain, defaultPath } = normalizeTarget(targetInput);
  const paths =
    options.paths && options.paths.length > 0
      ? options.paths.map(normalizePath)
      : [defaultPath];
  const uas = resolveUas(options.uas);
  const timeoutMs = options.timeoutMs ?? 10000;
  const maxRedirects = options.maxRedirects ?? 5;

  const checkedAt = new Date().toISOString();
  const robotsData = await fetchRobotsTxt(origin, { timeoutMs, maxRedirects });

  const results: CrawlClaimRow[] = [];

  for (const path of paths) {
    const url = `${origin}${path}`;

    const pathRows = await Promise.all(
      uas.map(async (ua): Promise<CrawlClaimRow> => {
        const robots = evaluateRobots(robotsData, ua.token, path);
        const response = await fetchUrl(url, {
          userAgent: ua.userAgent,
          timeoutMs,
          maxRedirects,
        });

        const readableResult =
          response.statusCode !== null
            ? extractReadableText(response.body, response.contentType)
            : { text: '', length: 0 };

        const classification = classifyResult({
          robotsVerdict: robots.verdict,
          statusCode: response.statusCode,
          statusLabel: response.statusLabel,
          readable: readableResult.length,
          isBrowser: ua.isBrowser,
          error: response.error,
        });

        return {
          path,
          url,
          ua: ua.name,
          uaId: ua.id,
          isBrowser: ua.isBrowser,
          userAgent: ua.userAgent,
          robots: robots.display,
          robotsDetail: {
            verdict: robots.verdict,
            matchedAgent: robots.matchedAgent,
            matchedRule: robots.matchedRule,
            inherited: robots.inherited,
          },
          status: response.statusCode ?? response.statusLabel,
          statusCode: response.statusCode,
          statusLabel: response.statusLabel,
          bytes: response.bytes,
          readable: response.statusCode !== null ? readableResult.length : null,
          note: classification.note,
          contradiction: classification.contradiction,
          severity: classification.severity,
          redirects: response.redirects,
          finalUrl: response.finalUrl,
          error: response.error,
        };
      }),
    );

    results.push(...pathRows);
  }

  return {
    tool: 'crawlclaim',
    version: '0.1.1',
    domain,
    origin,
    paths,
    checkedAt,
    disclaimer:
      'Simulated UA is not a real crawler. Results reflect raw HTML responses when requested with the specified User-Agent.',
    robotsTxt: {
      url: robotsData.url,
      available: robotsData.available,
      status: robotsData.status,
      statusCode: robotsData.statusCode,
    },
    results,
  };
}

export * from './types.js';
export { DEFAULT_UAS, resolveUas } from './uas.js';
export { parseRobotsTxt, evaluateRobots, fetchRobotsTxt } from './robots.js';
export {
  extractReadableText,
  classifyResult,
  formatBytes,
  formatCount,
} from './readable.js';
export { formatMarkdownReport } from './markdown.js';
export { renderCardPng, buildCardSvg } from './card.js';
