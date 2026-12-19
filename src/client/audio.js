/**
 * 提示音：2 秒系统提示音，由 WebAudio 本地合成（不下载任何音频文件）。
 *
 * AudioContext 在用户点「开始」时创建/解锁（FR-7），之后复用；插件卸载时 close()。
 * 环境不支持 AudioContext 时静默降级为纯视觉提示。
 */

/** 2 秒三音提示音：三个依次上扬的音，各带起音与指数衰减；起止 0 → 2.0 秒。 */
const CHIME_NOTES = Object.freeze([
  { at: 0.0, freq: 880.0, dur: 0.55 },
  { at: 0.625, freq: 1108.73, dur: 0.55 },
  { at: 1.25, freq: 1318.51, dur: 0.75 },
])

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

  function tone(ctx, startAt, frequency, dur) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, startAt)
    gain.gain.exponentialRampToValueAtTime(0.2, startAt + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + dur)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(startAt)
    osc.stop(startAt + dur)
  }

  function play() {
    if (audio === null) return false
    try {
      const startAt = audio.currentTime + 0.01
      for (const note of CHIME_NOTES) tone(audio, startAt + note.at, note.freq, note.dur)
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
