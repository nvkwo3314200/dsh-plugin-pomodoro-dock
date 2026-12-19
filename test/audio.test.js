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
          _v: 1,
          get value() { return this._v },
          set value(v) { this._v = v; log.push(['gain.value', v]) },
          setValueAtTime() {},
          exponentialRampToValueAtTime(v) { log.push(['gain.ramp', v]) },
        },
        connect() {},
      }
    }
  }
  return { scope: { AudioContext: FakeCtx }, log }
}

test('audio: 叮咚两声钟声，先高后低，总长约 2 秒', () => {
  const { scope, log } = makeScope()
  const chime = createChime(scope)
  assert.equal(chime.unlock(), true)
  assert.equal(chime.play(), true)
  const starts = log.filter(x => x[0] === 'osc.start').map(x => x[1])
  const stops = log.filter(x => x[0] === 'osc.stop').map(x => x[1])
  const freqs = log.filter(x => x[0] === 'osc.freq').map(x => x[1])
  // 2 个音，每个由基频 + 2 次 + 3 次泛音组成 = 6 个振荡器
  assert.equal(starts.length, 6)
  const span = Math.max(...stops) - Math.min(...starts)
  assert.ok(span >= 1.9 && span <= 2.1, `提示音总长应约 2 秒，实际 ${span}`)
  // 基频先 1318.51 Hz（叮），后 1046.5 Hz（咚）
  const bases = freqs.filter(f => f === 1318.51 || f === 1046.5)
  assert.deepEqual(bases, [1318.51, 1046.5])
})

test('audio: 音量峰值高于原来的 0.2', () => {
  const { scope, log } = makeScope()
  const chime = createChime(scope)
  chime.unlock()
  assert.equal(chime.play(), true)
  const peaks = log.filter(x => x[0] === 'gain.ramp' && x[1] > 0.2).map(x => x[1])
  assert.equal(peaks.length, 2, '应有两个音的包络峰值')
  assert.ok(peaks.every(v => v > 0.2 && v <= 1), '包络峰值应在 (0.2, 1] 内')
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
