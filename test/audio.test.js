import test from 'node:test'
import assert from 'node:assert/strict'
import { createChime } from '../src/client/audio.js'

function makeScope() {
  const log = []
  class FakeCtx {
    constructor() {
      this.state = 'running'
      this.currentTime = 0
      this.destination = {}
      log.push(['ctx'])
    }
    resume() { this.state = 'running'; return Promise.resolve() }
    close() { log.push(['ctx.close']); return Promise.resolve() }
    createOscillator() {
      return {
        type: 'sine',
        frequency: { value: 0 },
        connect() {},
        start(t) { log.push(['osc.start', t]) },
        stop(t) { log.push(['osc.stop', t]) },
      }
    }
    createGain() {
      return {
        gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
      }
    }
  }
  return { scope: { AudioContext: FakeCtx }, log }
}

test('audio: 提示音总长约 2 秒', () => {
  const { scope, log } = makeScope()
  const chime = createChime(scope)
  assert.equal(chime.unlock(), true)
  assert.equal(chime.play(), true)
  const starts = log.filter(x => x[0] === 'osc.start').map(x => x[1])
  const stops = log.filter(x => x[0] === 'osc.stop').map(x => x[1])
  assert.equal(starts.length, 3)
  const span = Math.max(...stops) - Math.min(...starts)
  assert.ok(span >= 1.9 && span <= 2.1, `提示音总长应约 2 秒，实际 ${span}`)
})

test('audio: 没有 AudioContext 时静默降级，play 返回 false', () => {
  const chime = createChime({})
  assert.equal(chime.unlock(), false)
  assert.equal(chime.play(), false)
  chime.close()
})

test('audio: close 关闭 AudioContext', () => {
  const { scope, log } = makeScope()
  const chime = createChime(scope)
  chime.unlock()
  chime.close()
  assert.ok(log.some(x => x[0] === 'ctx.close'))
})
