/**
 * 提示音：2 秒系统提示音，由 WebAudio 本地合成（不下载任何音频文件）。
 *
 * AudioContext 在用户点「开始」时创建/解锁（FR-7），之后复用；插件卸载时 close()。
 * 环境不支持 AudioContext 时静默降级为纯视觉提示。
 */

/**
 * 2 秒「叮咚」两声钟声：先高后低（1318.51 → 1046.50 Hz），
 * 每个音由基频 + 2、3 次泛音叠加；起止 0 → 1.9 秒。
 */
const CHIME_NOTES = Object.freeze([
  { at: 0.0, freq: 1318.51, dur: 0.8, harmonics: [[1, 1.0], [2, 0.35], [3, 0.12]] },
  { at: 0.5, freq: 1046.5, dur: 1.4, harmonics: [[1, 1.0], [2, 0.35], [3, 0.12]] },
])

/** 包络峰值：与试听版峰值 0.85 对齐；比原来的 0.2 响约 4 倍。 */
const PEAK = 0.72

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

  function tone(ctx, startAt, note) {
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, startAt)
    env.gain.exponentialRampToValueAtTime(PEAK, startAt + 0.02)
    env.gain.exponentialRampToValueAtTime(0.0001, startAt + note.dur)
    env.connect(ctx.destination)
    for (const [mult, amp] of note.harmonics) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = note.freq * mult
      gain.gain.value = amp
      osc.connect(gain)
      gain.connect(env)
      osc.start(startAt)
      osc.stop(startAt + note.dur)
    }
  }

  function play() {
    if (audio === null) return false
    try {
      const startAt = audio.currentTime + 0.01
      for (const note of CHIME_NOTES) tone(audio, startAt + note.at, note)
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
