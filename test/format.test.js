import test from 'node:test'
import assert from 'node:assert/strict'
import { formatRemaining } from '../src/core/format.js'

test('format: 正常值', () => {
  assert.equal(formatRemaining(25 * 60_000), '25:00')
  assert.equal(formatRemaining(5 * 60_000), '05:00')
  assert.equal(formatRemaining(61_000), '01:01')
})

test('format: 边界（0、负数、非数字、不足 1 秒）', () => {
  assert.equal(formatRemaining(0), '00:00')
  assert.equal(formatRemaining(-5), '00:00')
  assert.equal(formatRemaining(Number.NaN), '00:00')
  assert.equal(formatRemaining(1), '00:01')
  assert.equal(formatRemaining(999), '00:01')
  assert.equal(formatRemaining(1_000), '00:01')
  assert.equal(formatRemaining(1_001), '00:02')
})

test('format: 超过 60 分钟不截断', () => {
  assert.equal(formatRemaining(120 * 60_000), '120:00')
})
