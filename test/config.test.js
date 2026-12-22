import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_CONFIG, validateConfigPatch } from '../src/core/config.js'

test('config: 正常补丁合入，未给字段保持原值', () => {
  const result = validateConfigPatch({ focusMin: 30, soundEnabled: false })
  assert.equal(result.ok, true)
  assert.equal(result.config.focusMin, 30)
  assert.equal(result.config.soundEnabled, false)
  assert.equal(result.config.breakMin, DEFAULT_CONFIG.breakMin)
})

test('config: 边界值 1/120、5/60 接受', () => {
  const low = validateConfigPatch({ focusMin: 1, breakMin: 1, longBreakMin: 5, longBreakEvery: 2, rounds: 0 })
  assert.equal(low.ok, true)
  assert.equal(low.config.rounds, 0)
  const high = validateConfigPatch({ focusMin: 120, breakMin: 60, longBreakMin: 60, longBreakEvery: 12, rounds: 99 })
  assert.equal(high.ok, true)
  assert.equal(high.config.rounds, 99)
})

test('config: 非法值拒绝且不污染基础配置', () => {
  const base = { ...DEFAULT_CONFIG }
  for (const patch of [
    { focusMin: 0 },
    { focusMin: 121 },
    { focusMin: 2.5 },
    { focusMin: 'abc' },
    { breakMin: 61 },
    { longBreakMin: 4 },
    { longBreakEvery: 1 },
    { rounds: -1 },
    { rounds: 100 },
    { rounds: 1.5 },
    { soundEnabled: 'yes' },
    { unknownKey: 1 },
  ]) {
    const result = validateConfigPatch(patch, base)
    assert.equal(result.ok, false, JSON.stringify(patch))
    assert.equal(result.config.focusMin, base.focusMin)
    assert.ok(result.errors.length > 0)
  }
})

test('config: 非对象补丁报错', () => {
  assert.equal(validateConfigPatch(null).ok, false)
  assert.equal(validateConfigPatch([]).ok, false)
  assert.equal(validateConfigPatch('x').ok, false)
})

test('config: 非法项返回结构化错误，供 client 走 locale 渲染（TC-41）', () => {
  const [range] = validateConfigPatch({ focusMin: 0 }).errors
  assert.deepEqual(range, { type: 'range', key: 'focusMin', min: 1, max: 120 })
  assert.deepEqual(validateConfigPatch({ soundEnabled: 'yes' }).errors, [{ type: 'boolean', key: 'soundEnabled' }])
  assert.deepEqual(validateConfigPatch({ unknownKey: 1 }).errors, [{ type: 'unknown', key: 'unknownKey' }])
  assert.deepEqual(validateConfigPatch(null).errors, [{ type: 'notObject' }])
  assert.deepEqual(validateConfigPatch({ rounds: 100 }).errors, [{ type: 'range', key: 'rounds', min: 0, max: 99 }])
})
