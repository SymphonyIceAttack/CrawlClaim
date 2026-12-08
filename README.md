<p align="center">
  <img src="https://raw.githubusercontent.com/SymphonyIceAttack/CrawlClaim/main/assets/logo-banner.svg" alt="CrawlClaim — robots.txt claim vs. raw HTTP reality" width="760" />
</p>

<p align="center">
  <strong>English</strong> | <a href="https://github.com/SymphonyIceAttack/CrawlClaim/blob/main/README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/crawlclaim"><img src="https://img.shields.io/npm/v/crawlclaim?color=34D399&label=npm" alt="npm version" /></a>
  <a href="https://github.com/SymphonyIceAttack/CrawlClaim/actions/workflows/ci.yml"><img src="https://github.com/SymphonyIceAttack/CrawlClaim/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT License" /></a>
</p>

# CrawlClaim

Enter a domain to compare what its `robots.txt` declares for AI crawlers against what the server actually returns when requested with each User-Agent. Outputs a terminal Markdown table, optional JSON, and a shareable comparison card PNG for X.

> **Important Note**
> **Simulated UA ≠ real crawler.** Every result only describes the raw HTML response returned **when requested with that User-Agent** (no JavaScript execution, no real crawler IP or fingerprint spoofing).
> **No 0–100 scores. No "can AI learn from your site" marketing claims.** Strictly a factual side-by-side of declared `robots.txt` policy versus observed HTTP responses.

---

## Quick Start (via `npx`, no install needed)

Requires Node.js >= 18. Run directly with `npx`:

```bash
npx crawlclaim example.com
# Or always pull the latest release
npx crawlclaim@latest example.com
```

Test multiple paths with a custom output image and footer verdict:

```bash
npx crawlclaim vovv.ai --paths /,/pricing --out card.png --verdict "robots.txt says Allow, but raw HTML is a shell for all 5 UAs"
```

Export JSON for scripted weekly digests:

```bash
npx crawlclaim example.com --json-out report.json
# Or print JSON directly to stdout
npx crawlclaim example.com --json --no-out
```

Optional global install (to use `crawlclaim` without `npx`):

```bash
npm install -g crawlclaim
crawlclaim example.com
```

## Default User-Agents (5)

| Name | Description |
| :--- | :--- |
| `Browser` | Desktop Chrome UA (raw HTML baseline; `robots` column shown as `—`) |
| `Googlebot` | `Googlebot/2.1` |
| `GPTBot` | `GPTBot/1.2` |
| `ClaudeBot` | `ClaudeBot/1.0` |
| `Bytespider` | `Bytespider` |

Override the default list anytime with `--uas Browser,GPTBot,PerplexityBot`.

## Fields Recorded (per UA × path)

- **`robots`**: Parsed from the target host's `/robots.txt` using RFC 9309 longest-match rules:
  - `Allow` / `Disallow`: Explicit matching rule group for that crawler
  - `Allow (*)` / `Disallow (*)`: Crawler not explicitly listed; inherited from `User-agent: *`
  - `unlisted`: No `robots.txt` (404 / HTML fallback page), or neither the crawler nor `*` is mentioned
  - `—`: `Browser` baseline (not governed by `robots.txt`)
- **`status`**: HTTP status code, or `TIMEOUT` / `REDIRECT_LIMIT` / `ERR`
- **`bytes`**: Response body size in bytes
- **`readable`**: Visible character count after stripping `<head>`, `<script>`, `<style>`, `<noscript>`, `<template>`, `<svg>`, HTML comments, and tags
- **`note`**: Short factual annotation
  - `shell`: `status === 200` and `readable < 200`
  - `blocked`: `robots` allows (or doesn't mention), yet the request returns `401 / 403 / 429 / 451`
  - `timeout` / `redirect-limit` / `err:...`: Network or redirect failure

## CLI Options

```text
Usage:
  npx crawlclaim <domain> [options]
  crawlclaim <domain> [options]   # if installed globally

Options:
  --paths <list>         Comma-separated paths to test (default: /)
  --out <file>           Output PNG path (default: crawlclaim-<domain>.png)
  --no-out               Skip PNG generation (terminal output only)
  --verdict <text>       Footer note after "ice:" on the card and terminal output (blank if omitted)
  --author <name>        Footer label prefix (default: ice)
  --theme <dark|light>   Card theme (default: dark)
  --json                 Print JSON to stdout instead of Markdown table
  --json-out <file>      Write full JSON report to a file
  --uas <list>           Override UA list
  --timeout <ms>         Per-request timeout in ms (default: 10000)
  --max-redirects <n>    Max HTTP redirects to follow (default: 5)
  -h, --help             Show help
  -v, --version          Show version
```

## Example Output

```markdown
### CrawlClaim · vovv.ai
> robots.txt: `200` · paths: `/` · Simulated UA ≠ real crawler (raw HTML response per UA)

| UA | robots | status | bytes | readable | note |
| :--- | :--- | ---: | ---: | ---: | :--- |
| Browser | — | 200 | 10.7 KB | 7 | `shell` |
| Googlebot | Allow | 200 | 10.7 KB | 7 | `shell` |
| GPTBot | Allow | 200 | 10.7 KB | 7 | `shell` |
| ClaudeBot | Allow | 200 | 10.7 KB | 7 | `shell` |
| Bytespider | Allow | 200 | 10.7 KB | 7 | `shell` |

ice: robots.txt declares Allow for all 4 bots, but raw HTML returns a 7-char shell across all 5 UAs.
```

Generated comparison card (`crawlclaim-vovv.ai.png`, 2x high-DPI, supports `--theme dark|light`):

<p align="center">
  <img src="https://raw.githubusercontent.com/SymphonyIceAttack/CrawlClaim/main/assets/example-vovv.ai.png" alt="CrawlClaim comparison card for vovv.ai" width="760" />
</p>

## Explicit Non-Goals (v0)

- Full-site crawling
- WAF / bot-fingerprint databases
- Historical monitoring / scheduling
- Authenticated / cookie sessions
- JavaScript rendering (raw HTML only)
- SaaS, user accounts, or auto-posting

## Local Development

Stack: TypeScript (`strict`) + Vite 8 (builds `dist/cli.js` and `dist/index.js`) + Vitest.

```bash
npm install
npm run typecheck          # TypeScript type checking
npm test                   # Run Vitest unit tests
npm run dev -- vovv.ai     # Run TypeScript source directly via tsx
npm run build              # Vite bundle + emit .d.ts declarations
./dist/cli.js vovv.ai      # Run built CLI artifact
```

## License

MIT
