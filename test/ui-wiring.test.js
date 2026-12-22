/**
 * TC-33 回归护栏：refreshNote 只在设置面板里渲染，dock 常驻区不再显示。
 * 单测无 DOM 环境，这里退回源码契约检查；真实渲染由真机用例覆盖。
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const UI = readFileSync(new URL('../src/client/ui.js', import.meta.url), 'utf8')
const LOCALE = readFileSync(new URL('../src/client/locale.js', import.meta.url), 'utf8')

test('ui: 「刷新会重置计时」只在设置面板里显示（TC-33）', () => {
  assert.match(LOCALE, /refreshNote:\s*'刷新页面会重置计时'/)
  const panelStart = UI.indexOf('function SettingsPanel')
  const dockStart = UI.indexOf('export function createDock')
  assert.ok(panelStart >= 0 && dockStart > panelStart, '应能找到设置面板与 dock 组件')
  const panelBody = UI.slice(panelStart, dockStart)
  const dockBody = UI.slice(dockStart)
  assert.match(panelBody, /t\('refreshNote'\)/, '设置面板应渲染刷新提示')
  assert.doesNotMatch(dockBody, /refreshNote/, 'dock 常驻区不应再渲染刷新提示')
})

test('ui: 设置面板有「轮次」项，dock 显示已完成/总轮次', () => {
  assert.match(LOCALE, /rounds:\s*'轮次'/)
  assert.match(LOCALE, /completed:\s*'已完成'/)
  assert.match(UI, /field\('rounds',\s*'rounds'\)/)
  assert.match(UI, /view\.config\.rounds > 0/)
  assert.match(UI, /rounds:\s*Number\(draft\.rounds\)/)
})
