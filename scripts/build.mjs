/**
 * 构建 lib/client.js。
 *
 * DSH 的 Client 半不是普通 ESM：它必须以 closure-factory 形式注册到
 * window.__ModuleLoader__.load({ id, factory })，依赖通过注入的 require
 * 从模块表解析（见 dsh-core-src packages/client/tsdown.client.ts 的
 * banner/footer 约定）。这里用 esbuild 出 CJS，再套同样外壳。
 */

import { readFileSync } from 'node:fs'
import { build } from 'esbuild'

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

/** 模块表 baseline：react / cordis / ui-slots / ui-primitives 由 shell 共享。 */
const PLATFORM_MODULES = [
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  '@deepseek-ai/cordis',
  '@deepseek-ai/dsh-client-store',
  '@deepseek-ai/dsh-client-ui-slots',
  '@deepseek-ai/dsh-client-ui-primitives',
]

const id = pkg.name

await build({
  entryPoints: ['src/client/index.js'],
  outfile: 'lib/client.js',
  bundle: true,
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  external: PLATFORM_MODULES,
  sourcemap: true,
  legalComments: 'none',
  banner: {
    js: `window.__ModuleLoader__.load({ id: ${JSON.stringify(id)}, factory: (require) => {\n`
      + 'var module = { exports: {} }; var exports = module.exports;',
  },
  footer: {
    js: 'return module.exports; } });',
  },
  logLevel: 'info',
})
