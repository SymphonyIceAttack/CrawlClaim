import type {
  FetchUrlOptions,
  FetchUrlResult,
  NormalizedTarget,
} from './types.js';

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

export function normalizeTarget(input: string): NormalizedTarget {
  const trimmed = input.trim();
  const hasScheme = /^https?:\/\//i.test(trimmed);
  const url = new URL(hasScheme ? trimmed : `https://${trimmed}`);
  const origin = `${url.protocol}//${url.host}`;
  const domain = url.host;
  const defaultPath =
    url.pathname && url.pathname !== '/' ? `${url.pathname}${url.search}` : '/';
  return { origin, domain, defaultPath };
}

export function normalizePath(p: string): string {
  const trimmed = p.trim();
  if (!trimmed) return '/';
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

interface ErrorLike {
  name?: string;
  code?: string;
  message?: string;
  cause?: { code?: string };
}

function classifyError(err: unknown): { statusLabel: string; error: string } {
  if (!err || typeof err !== 'object') {
    return { statusLabel: 'ERR', error: 'Unknown error' };
  }
  const e = err as ErrorLike;
  if (e.name === 'AbortError' || e.name === 'TimeoutError') {
    return { statusLabel: 'TIMEOUT', error: 'Request timed out' };
  }
  const code = e.cause?.code || e.code || '';
  if (
    code === 'UND_ERR_CONNECT_TIMEOUT' ||
    code === 'UND_ERR_HEADERS_TIMEOUT' ||
    code === 'ETIMEDOUT'
  ) {
    return { statusLabel: 'TIMEOUT', error: code };
  }
  if (code) {
    return { statusLabel: 'ERR', error: code };
  }
  return { statusLabel: 'ERR', error: e.message || 'Network error' };
}

export async function fetchUrl(
  url: string,
  options: FetchUrlOptions,
): Promise<FetchUrlResult> {
  const timeoutMs = options.timeoutMs ?? 10000;
  const maxRedirects = options.maxRedirects ?? 5;
  const deadline = Date.now() + timeoutMs;

  let currentUrl = url;
  let redirects = 0;

  while (true) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      return {
        ok: false,
        statusCode: null,
        statusLabel: 'TIMEOUT',
        bytes: 0,
        body: '',
        contentType: '',
        finalUrl: currentUrl,
        redirects,
        error: 'Request timed out',
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), remaining);

    try {
      const res = await fetch(currentUrl, {
        method: 'GET',
        headers: {
          'User-Agent': options.userAgent,
          Accept:
            options.accept ??
            'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        redirect: 'manual',
        signal: controller.signal,
      });

      if (REDIRECT_STATUSES.has(res.status)) {
        const location = res.headers.get('location');
        try {
          await res.body?.cancel();
        } catch {
          // ignore body cancel error
        }

        if (!location) {
          clearTimeout(timer);
          return {
            ok: false,
            statusCode: res.status,
            statusLabel: String(res.status),
            bytes: 0,
            body: '',
            contentType: res.headers.get('content-type') || '',
            finalUrl: currentUrl,
            redirects,
            error: null,
          };
        }

        if (redirects >= maxRedirects) {
          clearTimeout(timer);
          return {
            ok: false,
            statusCode: res.status,
            statusLabel: 'REDIRECT_LIMIT',
            bytes: 0,
            body: '',
            contentType: res.headers.get('content-type') || '',
            finalUrl: currentUrl,
            redirects,
            error: `Exceeded ${maxRedirects} redirects`,
          };
        }

        currentUrl = new URL(location, currentUrl).toString();
        redirects += 1;
        clearTimeout(timer);
        continue;
      }

      const buf = await res.arrayBuffer();
      clearTimeout(timer);

      const contentType = res.headers.get('content-type') || '';
      const body = new TextDecoder('utf-8', { fatal: false }).decode(buf);

      return {
        ok: res.status >= 200 && res.status < 300,
        statusCode: res.status,
        statusLabel: String(res.status),
        bytes: buf.byteLength,
        body,
        contentType,
        finalUrl: currentUrl,
        redirects,
        error: null,
      };
    } catch (err) {
      clearTimeout(timer);
      const { statusLabel, error } = classifyError(err);
      return {
        ok: false,
        statusCode: null,
        statusLabel,
        bytes: 0,
        body: '',
        contentType: '',
        finalUrl: currentUrl,
        redirects,
        error,
      };
    }
  }
}
