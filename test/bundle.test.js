/**
 * bundle 冒烟测试：在假模块表里执行 lib/client.js 的 closure factory，
 * 验证外壳注册、外部依赖解析和插件接线（不渲染 React 树）。
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

const BUNDLE = new URL('../lib/client.js', import.meta.url)

const reactStub = {
  createElement: (...args) => ({ args }),
  useEffect: () => {},
  useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}],
}
const stubs = {
  react: reactStub,
  '@deepseek-ai/dsh-client-ui-primitives': { Toast: () => null },
}

function loadBundle() {
  const registrations = []
  globalThis.window = { __ModuleLoader__: { load: registration => registrations.push(registration) } }
  // eslint-disable-next-line no-eval -- 被测产物就是闭包工厂
  ;(0, eval)(readFileSync(BUNDLE, 'utf8'))
  return registrations
}

test('bundle: 注册 id 与包名一致，外部依赖全部来自模块表', { skip: !existsSync(BUNDLE) && '未构建 lib/client.js' }, () => {
  const registrations = loadBundle()
  assert.equal(registrations.length, 1)
  assert.equal(registrations[0].id, 'dsh-plugin-pomodoro-dock')
  const exports = registrations[0].factory(spec => {
    if (Object.hasOwn(stubs, spec)) return stubs[spec]
    throw new Error(`模块表未命中 ${spec}`)
  })
  assert.equal(exports.name, 'dsh-plugin-pomodoro-dock')
  assert.deepEqual(exports.inject, ['slots', 'timer'])
  assert.equal(typeof exports.apply, 'function')
})

test('bundle: apply 注册 dock 插槽并挂上计时 interval，卸载时清理', { skip: !existsSync(BUNDLE) && '未构建 lib/client.js' }, () => {
  const [registration] = loadBundle()
  const exports = registration.factory(spec => stubs[spec])
  const registered = []
  let intervalStopped = false
  let effectCleanup
  const ctx = {
    effect(factory, _label) {
      effectCleanup = factory()
    },
    interval(_fn, _ms) {
      return () => { intervalStopped = true }
    },
    slots: {
      inject(slot, callback) {
        callback()
      },
      register(options, _component) {
        registered.push(options)
        return () => {}
      },
    },
  }
  exports.apply(ctx)
  assert.equal(registered.length, 1)
  assert.equal(registered[0].name, 'conversation.input.dock')
  assert.equal(registered[0].id, 'pomodoro-dock')
  effectCleanup()
  assert.equal(intervalStopped, true)
})
