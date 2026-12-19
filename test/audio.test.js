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
        frequency: {
          _v: 0,
          get value() { return this._v },
          set value(v) { this._v = v; log.push(['osc.freq', v]) },
        },
        connect() {},
        start(t) { log.push(['osc.start', t]) },
        stop(t) { log.push(['osc.stop', t]) },
      }
    }
    createGain() {
      return {
        gain: {
          setValueAtTime(v, t) { log.push(['gain.set', v, t]) },
          linearRampToValueAtTime(v, t) { log.push(['gain.lin', v, t]) },
          exponentialRampToValueAtTime(v, t) { log.push(['gain.exp', v, t]) },
        },
        connect() {},
      }
    }
  }
  return { scope: { AudioContext: FakeCtx }, log }
}

test('audio: 1.85 秒「当——」钟声，含 10 个分音', () => {
  const { scope, log } = makeScope()
  const chime = createChime(scope)
  assert.equal(chime.unlock(), true)
  assert.equal(chime.play(), true)
  const starts = log.filter(x => x[0] === 'osc.start').map(x => x[1])
  const stops = log.filter(x => x[0] === 'osc.stop').map(x => x[1])
  const freqs = log.filter(x => x[0] === 'osc.freq').map(x => x[1])
  assert.equal(starts.length, 10)
  const span = Math.max(...stops) - Math.min(...starts)
  assert.ok(span >= 1.8 && span <= 1.95, `提示音总长应约 1.85 秒，实际 ${span}`)
  for (const f of [77.6, 163.9, 219.5, 292.9, 329.2, 391.6, 440.2, 497.4, 586.4, 660.5]) {
    assert.ok(freqs.includes(f), `分音应包含 ${f} Hz`)
  }
})

test('audio: 音量峰值高于原来的 0.2，末尾渐隐', () => {
  const { scope, log } = makeScope()
  const chime = createChime(scope)
  chime.unlock()
  assert.equal(chime.play(), true)
  const peaks = log.filter(x => (x[0] === 'gain.exp' || x[0] === 'gain.lin') && x[1] > 0.2)
  assert.ok(peaks.length > 0, '应有高于 0.2 的包络峰值')
  assert.ok(peaks.every(x => x[1] <= 1), '峰值不应超过 1')
  assert.ok(log.some(x => x[0] === 'gain.lin' && x[1] === 0), '应有一条渐隐到 0 的自动化')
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
