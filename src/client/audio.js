/**
 * 提示音：WebAudio 两声短哔。AudioContext 在用户点「开始」时创建/解锁
 * （FR-7），之后复用；插件卸载时 close()。环境不支持时静默降级。
 */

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

  function beep(ctx, startAt, frequency) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, startAt)
    gain.gain.exponentialRampToValueAtTime(0.2, startAt + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.18)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(startAt)
    osc.stop(startAt + 0.2)
  }

  function play() {
    if (audio === null) return false
    try {
      const startAt = audio.currentTime + 0.01
      beep(audio, startAt, 880)
      beep(audio, startAt + 0.24, 1320)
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
