/**
 * 提示音：1.85 秒「当——」钟声，由 WebAudio 本地加法合成（不下载任何音频文件）。
 *
 * 分音频率、幅度与衰减取自对网页参考钟声（悠扬的钟的撞击声）的频谱测量：
 * 164 Hz 低音缓慢增强并持续，220 / 293 Hz 为主体，329–660 Hz 高频快速衰减。
 *
 * AudioContext 在用户点「开始」时创建/解锁（FR-7），之后复用；插件卸载时 close()。
 * 环境不支持 AudioContext 时静默降级为纯视觉提示。
 */

/** 分音：f 频率 Hz、a 相对幅度、attack 起音秒、hold 持续到该秒、tau 指数衰减时间常数秒。 */
const PARTIALS = Object.freeze([
  { f: 77.6, a: 0.08, attack: 0.03, hold: 0.06, tau: 0.22 },
  { f: 219.5, a: 1, attack: 0.05, hold: 0.85, tau: 0.35 },
  { f: 292.9, a: 0.95, attack: 0.12, hold: 0.45, tau: 1 },
  { f: 329.2, a: 0.165, attack: 0.05, hold: 0.35, tau: 1.3 },
  { f: 391.6, a: 0.055, attack: 0.04, hold: 0.08, tau: 0.4 },
  { f: 440.2, a: 0.16, attack: 0.05, hold: 0.2, tau: 1.8 },
  { f: 497.4, a: 0.16, attack: 0.06, hold: 0.2, tau: 1.8 },
  { f: 586.4, a: 0.105, attack: 0.06, hold: 0.2, tau: 1 },
  { f: 660.5, a: 0.085, attack: 0.05, hold: 0.12, tau: 0.85 },
])

/** 164 Hz 低音嗡鸣：0.05 秒起音到 0.38，1.6 秒渐强到 0.82，1.75 秒后保持。 */
const HUM = Object.freeze({ freq: 163.9, attack: 0.05, riseAt: 1.6, holdAt: 1.75, from: 0.38, to: 0.82 })

const DURATION = 1.85
const FADE_START = 1.77
/** 整体缩放：所有分音叠加后峰值约 0.85（与试听版一致）。 */
const GAIN = 0.308

export function createChime(scope = globalThis) {
  let audio = null
  let warned = false

  function ensure() {
    if (audio !== null) return audio
    const Ctor = scope.AudioContext ?? scope.webkitAudioContext
    if (typeof Ctor !== 'function') {
      if (!warned) {
        warned = true
        console.debug('[pomodoro] 环境无 AudioContext，提示音降级为纯视觉提示')
      }
      return null
    }
    audio = new Ctor()
    return audio
  }

  function unlock() {
    const ctx = ensure()
    if (ctx === null) return false
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    return true
  }

  function addPartial(ctx, dest, t0, p) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const peak = p.a * GAIN
    const tail = Math.max(peak * Math.exp(-(DURATION - p.hold) / p.tau), 0.0001)
    osc.type = 'sine'
    osc.frequency.value = p.f
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.linearRampToValueAtTime(peak, t0 + p.attack)
    gain.gain.setValueAtTime(peak, t0 + p.hold)
    gain.gain.exponentialRampToValueAtTime(tail, t0 + DURATION)
    osc.connect(gain)
    gain.connect(dest)
    osc.start(t0)
    osc.stop(t0 + DURATION)
  }

  function addHum(ctx, dest, t0) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = HUM.freq
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.linearRampToValueAtTime(HUM.from * GAIN, t0 + HUM.attack)
    gain.gain.linearRampToValueAtTime(HUM.to * GAIN, t0 + HUM.riseAt)
    gain.gain.setValueAtTime(HUM.to * GAIN, t0 + HUM.holdAt)
    osc.connect(gain)
    gain.connect(dest)
    osc.start(t0)
    osc.stop(t0 + DURATION)
  }

  function play() {
    if (audio === null) return false
    try {
      const startAt = audio.currentTime + 0.01
      const master = audio.createGain()
      master.gain.setValueAtTime(1, startAt)
      master.gain.linearRampToValueAtTime(1, startAt + FADE_START)
      master.gain.linearRampToValueAtTime(0, startAt + DURATION)
      master.connect(audio.destination)
      addHum(audio, master, startAt)
      for (const p of PARTIALS) addPartial(audio, master, startAt, p)
      return true
    } catch {
      return false
    }
  }

  function close() {
    if (audio === null) return
    try {
      void audio.close()
    } catch {
      // 关闭失败不影响卸载
    }
    audio = null
  }

  return { unlock, play, close }
}
