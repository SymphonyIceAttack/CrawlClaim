<p align="center">
  <img src="https://raw.githubusercontent.com/SymphonyIceAttack/CrawlClaim/main/assets/logo-banner.svg" alt="CrawlClaim — robots.txt 声明 vs. 原始 HTTP 实测" width="760" />
</p>

<p align="center">
  <a href="https://github.com/SymphonyIceAttack/CrawlClaim/blob/main/README.md">English</a> | <strong>简体中文</strong>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/crawlclaim"><img src="https://img.shields.io/npm/v/crawlclaim?color=34D399&label=npm" alt="npm version" /></a>
  <a href="https://github.com/SymphonyIceAttack/CrawlClaim/actions/workflows/ci.yml"><img src="https://github.com/SymphonyIceAttack/CrawlClaim/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT License" /></a>
</p>

# CrawlClaim

输入一个域名，对照 `robots.txt` 对各 AI 爬虫的声明，和用该 UA 实际请求时拿到的原始 HTML 结果，输出终端 Markdown 表、可选 JSON，以及一张可直接发 X 的对照卡 PNG。

> **重要说明（必读）**
> **模拟 UA ≠ 真实爬虫。** 本工具所有结果一律仅代表「**用该 UA 请求时**」目标站点返回的原始 HTML 响应（不执行 JS、不伪造真实爬虫 IP / 指纹）。
> **不打 0–100 分，不做「能不能被 AI 学到」的营销话术。** 只陈述声明（`robots.txt`）与实测（HTTP 原始响应）之间的事实对照。

---

## 快速开始（`npx` 免安装直接运行）

需要 Node.js >= 18，无需安装即可直接用 `npx` 调用：

```bash
npx crawlclaim example.com
# 或强制使用最新版本
npx crawlclaim@latest example.com
```

多路径 + 自定义输出图片和底注判断：

```bash
npx crawlclaim vovv.ai --paths /,/pricing --out card.png --verdict "robots 写 Allow，但用这 5 个 UA 请求原始 HTML 全是空壳"
```

同时导出 JSON（方便脚本化周报）：

```bash
npx crawlclaim example.com --json-out report.json
# 或直接输出 JSON 到 stdout
npx crawlclaim example.com --json --no-out
```

如果需要频繁使用，也可以全局安装后直接运行 `crawlclaim`：

```bash
npm install -g crawlclaim
crawlclaim example.com
```

## 默认测试的 5 个 UA

| 名称 | 说明 |
| :--- | :--- |
| `Browser` | Chrome 桌面端 UA（作为原始 HTML 基线，`robots` 列记为 `—`） |
| `Googlebot` | `Googlebot/2.1` |
| `GPTBot` | `GPTBot/1.2` |
| `ClaudeBot` | `ClaudeBot/1.0` |
| `Bytespider` | `Bytespider` |

可通过 `--uas Browser,GPTBot,PerplexityBot` 覆盖默认列表。

## 字段说明

对每个 `UA × path` 记录以下字段：

- **`robots`**：从该 host 的 `/robots.txt` 按 RFC 9309 最具体规则解析出的声明：
  - `Allow` / `Disallow`：明确匹配到该 UA 规则组
  - `Allow (*)` / `Disallow (*)`：未单独提及该 UA，继承自 `User-agent: *`
  - `unlisted`：无 `robots.txt`（或 404/HTML 回退页），或未提及该 UA 且无 `*` 规则
  - `—`：`Browser` 基线不适用 `robots.txt`
- **`status`**：HTTP 状态码，超时标 `TIMEOUT`，过多跳转标 `REDIRECT_LIMIT`，连接失败标 `ERR`
- **`bytes`**：响应体字节大小
- **`readable`**：去掉 `<head>`、`<script>`、`<style>`、`<noscript>`、`<template>`、`<svg>`、注释及 HTML 标签后的可见文本字符数
- **`note`**：客观短注
  - `shell`：`status === 200` 且 `readable < 200`（疑似空壳原始 HTML）
  - `blocked`：`robots` 允许或未提及，但用该 UA 请求时返回 `401 / 403 / 429 / 451`
  - `timeout` / `redirect-limit` / `err:...`：网络异常

## CLI 参数

```text
Usage:
  npx crawlclaim <domain> [options]
  crawlclaim <domain> [options]   # 全局安装后可省略 npx

Options:
  --paths <list>         逗号分隔的路径列表（默认: /）
  --out <file>           输出 PNG 路径（默认: crawlclaim-<domain>.png）
  --no-out               跳过生成 PNG，仅输出终端表格
  --verdict <text>       底部 "ice:" 后的判断文案（不传则留空行）
  --author <name>        底部前缀名（默认: ice）
  --theme <dark|light>   卡片配色主题（默认: dark）
  --json                 向 stdout 输出 JSON（替代 Markdown 表格）
  --json-out <file>      将完整 JSON 结果写入指定文件
  --uas <list>           自定义 UA 列表
  --timeout <ms>         单次请求超时毫秒数（默认: 10000）
  --max-redirects <n>    最大跳转次数（默认: 5）
  -h, --help             显示帮助
  -v, --version          显示版本
```

## 示例输出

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

同时生成 `crawlclaim-vovv.ai.png`（默认英文、极简排版 2x 高清对照卡，支持 `--theme dark|light`）：

<p align="center">
  <img src="https://raw.githubusercontent.com/SymphonyIceAttack/CrawlClaim/main/assets/example-vovv.ai.png" alt="CrawlClaim vovv.ai 对照卡示例" width="760" />
</p>

## 刻意不做（v0）

- 整站爬取
- WAF / 指纹识别库
- 历史监控 / 定时追踪
- 登录态 / Cookie
- JS 渲染（只看原始 HTML）
- SaaS / 账号系统 / 自动发帖

## 本地开发

技术栈：TypeScript（strict） + Vite 8（构建 `dist/cli.js` 与 `dist/index.js`） + Vitest。

```bash
npm install
npm run typecheck          # TypeScript 类型检查
npm test                   # 运行 Vitest 单元测试
npm run dev -- vovv.ai     # tsx 直接运行 TypeScript 源码
npm run build              # Vite 打包 + 生成 .d.ts 声明文件
./dist/cli.js vovv.ai      # 运行构建后的 CLI 产物
```

## License

MIT
