/**
 * TC-33 回归护栏：locale 定义了 refreshNote 还不够，dock 组件必须有渲染点。
 * 单测无 DOM 环境，这里退回源码契约检查；真实渲染由真机用例覆盖。
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const UI = readFileSync(new URL('../src/client/ui.js', import.meta.url), 'utf8')
const LOCALE = readFileSync(new URL('../src/client/locale.js', import.meta.url), 'utf8')

test('ui: dock 渲染「刷新会重置计时」说明（TC-33）', () => {
  assert.match(LOCALE, /refreshNote:\s*'刷新页面会重置计时'/)
  assert.match(UI, /t\('refreshNote'\)/)
})
