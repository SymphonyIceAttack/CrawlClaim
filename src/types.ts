export interface UserAgentProfile {
  id: string;
  name: string;
  token: string | null;
  isBrowser: boolean;
  userAgent: string;
}

export interface NormalizedTarget {
  origin: string;
  domain: string;
  defaultPath: string;
}

export interface FetchUrlOptions {
  userAgent: string;
  timeoutMs?: number;
  maxRedirects?: number;
  accept?: string;
}

export interface FetchUrlResult {
  ok: boolean;
  statusCode: number | null;
  statusLabel: string;
  bytes: number;
  body: string;
  contentType: string;
  finalUrl: string;
  redirects: number;
  error: string | null;
}

export interface RobotsRule {
  type: 'allow' | 'disallow';
  path: string;
  regex: RegExp;
}

export interface RobotsAgentGroup {
  rawAgent: string;
  rules: RobotsRule[];
}

export interface ParsedRobotsTxt {
  groups: Map<string, RobotsAgentGroup>;
}

export interface RobotsTxtData {
  url: string;
  available: boolean;
  status: string;
  statusCode: number | null;
  parsed: ParsedRobotsTxt | null;
}

export type RobotsVerdict = 'Allow' | 'Disallow' | 'unmentioned' | 'n/a';

export interface RobotsEvaluation {
  display: string;
  verdict: RobotsVerdict;
  matchedAgent: string | null;
  matchedRule: string | null;
  inherited: boolean;
}

export type RowSeverity = 'ok' | 'muted' | 'warn' | 'alert';

export interface ClassificationResult {
  note: string;
  contradiction: boolean;
  severity: RowSeverity;
}

export interface CrawlClaimRow {
  path: string;
  url: string;
  ua: string;
  uaId: string;
  isBrowser: boolean;
  userAgent: string;
  robots: string;
  robotsDetail: {
    verdict: RobotsVerdict;
    matchedAgent: string | null;
    matchedRule: string | null;
    inherited: boolean;
  };
  status: number | string;
  statusCode: number | null;
  statusLabel: string;
  bytes: number;
  readable: number | null;
  note: string;
  contradiction: boolean;
  severity: RowSeverity;
  redirects: number;
  finalUrl: string;
  error: string | null;
}

export interface CrawlClaimReport {
  tool: 'crawlclaim';
  version: string;
  domain: string;
  origin: string;
  paths: string[];
  checkedAt: string;
  disclaimer: string;
  robotsTxt: {
    url: string;
    available: boolean;
    status: string;
    statusCode: number | null;
  };
  results: CrawlClaimRow[];
}

export interface RunCrawlClaimOptions {
  paths?: string[];
  uas?: string[];
  timeoutMs?: number;
  maxRedirects?: number;
}

export type CardTheme = 'dark' | 'light';

export interface MarkdownReportOptions {
  verdict?: string;
  author?: string;
}

export interface CardRenderOptions {
  verdict?: string;
  author?: string;
  theme?: CardTheme;
  scale?: number;
}

export interface CliOptions {
  target: string | null;
  paths: string[] | undefined;
  out: string | undefined;
  noOut: boolean;
  verdict: string;
  author: string;
  theme: CardTheme;
  jsonStdout: boolean;
  jsonOut: string | undefined;
  uas: string[] | undefined;
  timeoutMs: number;
  maxRedirects: number;
  help: boolean;
  version: boolean;
}
