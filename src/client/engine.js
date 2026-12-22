/**
 * 运行时引擎：把纯状态机接到最近一次真实时间、提示音和事件日志上。
 * React 组件只订阅它，不自己算时间。
 */

import {
  PHASE, applyConfig, createState, isRunning, pause, remainingOf, reset, resume,
  shouldConfirmReset, start, tick,
} from '../core/machine.js'
import { formatRemaining } from '../core/format.js'
import { formatConfigError, t } from './locale.js'

const PHASE_LABEL = Object.freeze({
  [PHASE.IDLE]: 'idle',
  [PHASE.FOCUS]: 'focusing',
  [PHASE.PAUSED]: 'paused',
  [PHASE.BREAK]: 'break',
  [PHASE.BREAK_PAUSED]: 'breakPaused',
})

export function createEngine({ now, chime, log = () => {} }) {
  let state = createState()
  let toast = null
  let toastSeq = 0
  let lastTimeText = ''
  const listeners = new Set()

  function emit() {
    lastTimeText = formatRemaining(remainingOf(state, now()))
    for (const listener of listeners) listener()
  }

  function notifyComplete(completed, before) {
    const last = completed[completed.length - 1]
    const enteringBreak = last === PHASE.FOCUS
    // 进休息取推进后的 state；休息结束取推进前的 state（此时 breakKind 已被清空）。
    const breakKind = enteringBreak
      ? state.breakKind
      : (before.phase === PHASE.BREAK ? before.breakKind : null)
    let text
    if (enteringBreak) {
      text = breakKind === 'long' ? t('longBreakStart') : t('focusDone')
    } else if (state.phase === PHASE.IDLE && state.config.rounds > 0 && state.completedRounds >= state.config.rounds) {
      text = t('allRoundsDone')
    } else {
      text = breakKind === 'long' ? t('longBreakDone') : t('breakDone')
    }
    toast = { text, seq: ++toastSeq }
    if (state.config.soundEnabled) chime.play()
    log('complete', {
      phase: last,
      completedRounds: state.completedRounds,
      longBreak: breakKind === 'long',
    })
  }

  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },

    getState() {
      return state
    },

    /** 视图快照：一次 now() 派生展示值，避免一次渲染里时间前后不一。 */
    getView() {
      const at = now()
      const running = isRunning(state)
      const remaining = remainingOf(state, at)
      const progress = state.durationMs > 0
        ? Math.min(1, Math.max(0, (state.durationMs - remaining) / state.durationMs))
        : 0
      const phaseLabel = state.phase === PHASE.BREAK && state.breakKind === 'long'
        ? 'longBreak'
        : PHASE_LABEL[state.phase]
      return {
        phase: state.phase,
        phaseLabel,
        timeText: formatRemaining(remaining),
        progress,
        running,
        paused: state.phase === PHASE.PAUSED || state.phase === PHASE.BREAK_PAUSED,
        idle: state.phase === PHASE.IDLE,
        config: state.config,
        completedRounds: state.completedRounds,
        toast,
      }
    },

    start() {
      const before = state.phase
      state = start(state, now())
      if (state.phase !== before) {
        chime.unlock()
        log('start', { phase: state.phase, focusMin: state.config.focusMin })
        emit()
      }
    },

    togglePause() {
      if (isRunning(state)) {
        state = pause(state, now())
        log('pause', { phase: state.phase, remainingMs: remainingOf(state, now()) })
      } else if (state.phase === PHASE.PAUSED || state.phase === PHASE.BREAK_PAUSED) {
        state = resume(state, now())
        log('start', { phase: state.phase, resumed: true })
      }
      emit()
    },

    /** @returns 'done' 已重置；'confirm' 需要界面先确认。 */
    requestReset() {
      if (shouldConfirmReset(state, now())) return 'confirm'
      this.forceReset()
      return 'done'
    },

    forceReset() {
      state = reset(state)
      log('reset', { phase: state.phase, focusMin: state.config.focusMin })
      emit()
    },

    /** 合并设置；校验失败返回错误列表且不生效（FR-8）。 */
    configure(patch) {
      const result = applyConfig(state, patch)
      if (!result.ok) return result.errors.map(formatConfigError)
      state = result.state
      emit()
      return []
    },

    /** 由 apply() 里注册的 interval 驱动；返回是否跨过阶段。每 250ms 调用，仅秒变化才重渲染。 */
    tick() {
      const at = now()
      const before = state
      const result = tick(state, at)
      const transition = result.completed.length > 0
      state = result.state
      if (transition) notifyComplete(result.completed, before)
      const text = formatRemaining(remainingOf(state, at))
      if (transition || text !== lastTimeText) {
        lastTimeText = text
        emit()
      }
      return transition
    },

    dismissToast() {
      toast = null
      emit()
    },

    fail(error) {
      log('error', { message: String(error?.message ?? error) })
    },
  }
}
