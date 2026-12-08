import { chmodSync, existsSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const __dirname = dirname(fileURLToPath(import.meta.url));
const nodeExternals = [
  ...builtinModules,
  ...builtinModules.map((mod) => `node:${mod}`),
];

function cliShebangPlugin(): Plugin {
  let outDir = resolve(__dirname, 'dist');

  return {
    name: 'crawlclaim-cli-shebang',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    generateBundle(_options, bundle) {
      const cliChunk = bundle['cli.js'];
      if (cliChunk && cliChunk.type === 'chunk') {
        if (!cliChunk.code.startsWith('#!/usr/bin/env node')) {
          cliChunk.code = `#!/usr/bin/env node\n${cliChunk.code}`;
        }
      }
    },
    writeBundle() {
      const cliPath = resolve(outDir, 'cli.js');
      if (existsSync(cliPath)) {
        chmodSync(cliPath, 0o755);
      }
    },
  };
}

export default defineConfig({
  plugins: [cliShebangPlugin()],
  build: {
    target: 'node20',
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    minify: false,
    lib: {
      entry: {
        index: resolve(__dirname, 'src/index.ts'),
        cli: resolve(__dirname, 'src/bin.ts'),
      },
      formats: ['es'],
    },
    rolldownOptions: {
      external: [...nodeExternals, '@resvg/resvg-js'],
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
      },
    },
  },
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
  },
});
