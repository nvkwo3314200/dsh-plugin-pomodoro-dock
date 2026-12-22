/**
 * 番茄钟状态机：纯函数，时间只从调用方传入。
 *
 * 计时模型按需求 FR-2：运行态只存 `endAt` 时间戳，剩余时间由
 * `endAt - now` 派生，不用自增计数，后台节流/休眠唤醒后仍与真实时间一致。
 */

import { DEFAULT_CONFIG, validateConfigPatch, focusMs, breakMs, longBreakMs } from './config.js'

export const PHASE = Object.freeze({
  IDLE: 'idle',
  FOCUS: 'focusing',
  PAUSED: 'paused',
  BREAK: 'break',
  BREAK_PAUSED: 'breakPaused',
})

const RUNNING = new Set([PHASE.FOCUS, PHASE.BREAK])
const PAUSED = new Set([PHASE.PAUSED, PHASE.BREAK_PAUSED])

/** 一次性切换上限，防系统时间大跳变时死循环。 */
const MAX_TRANSITIONS_PER_TICK = 8

export function createState(config = DEFAULT_CONFIG) {
  const duration = focusMs(config)
  return Object.freeze({
    phase: PHASE.IDLE,
    config,
    endAt: null,
    remainingMs: null,
    durationMs: duration,
    completedRounds: 0,
    breakKind: null,
  })
}

export function isRunning(state) {
  return RUNNING.has(state.phase)
}

/** 剩余毫秒：运行态派生，暂停冻结，待开始显示完整专注时长。 */
export function remainingOf(state, now) {
  if (RUNNING.has(state.phase)) return Math.max(0, state.endAt - now)
  if (PAUSED.has(state.phase)) return Math.max(0, state.remainingMs)
  return focusMs(state.config)
}

/** 当前阶段已进行毫秒，用于「重置」确认阈值。 */
export function elapsedOf(state, now) {
  return Math.max(0, state.durationMs - remainingOf(state, now))
}

export function shouldConfirmReset(state, now) {
  return state.phase === PHASE.FOCUS && elapsedOf(state, now) >= 60_000
}

export function start(state, now) {
  if (state.phase !== PHASE.IDLE) return state
  const duration = focusMs(state.config)
  const total = state.config.rounds
  const completedRounds = total > 0 && state.completedRounds >= total ? 0 : state.completedRounds
  return Object.freeze({
    ...state,
    phase: PHASE.FOCUS,
    endAt: now + duration,
    durationMs: duration,
    remainingMs: null,
    breakKind: null,
    completedRounds,
  })
}

export function pause(state, now) {
  if (!RUNNING.has(state.phase)) return state
  return Object.freeze({
    ...state,
    phase: state.phase === PHASE.FOCUS ? PHASE.PAUSED : PHASE.BREAK_PAUSED,
    endAt: null,
    remainingMs: Math.max(0, state.endAt - now),
  })
}

export function resume(state, now) {
  if (!PAUSED.has(state.phase)) return state
  return Object.freeze({
    ...state,
    phase: state.phase === PHASE.PAUSED ? PHASE.FOCUS : PHASE.BREAK,
    endAt: now + state.remainingMs,
    remainingMs: null,
  })
}

export function reset(state) {
  const duration = focusMs(state.config)
  return Object.freeze({
    ...state,
    phase: PHASE.IDLE,
    endAt: null,
    remainingMs: null,
    durationMs: duration,
    breakKind: null,
  })
}

/**
 * 合并配置补丁。运行中的倒计时不改 `endAt`；待开始时剩余时长立即跟随新配置。
 * @returns `{ state, ok, errors }`；ok=false 时 state 原样返回。
 */
export function applyConfig(state, patch) {
  const result = validateConfigPatch(patch, state.config)
  if (!result.ok) return { state, ok: false, errors: result.errors }
  const config = result.config
  const idle = state.phase === PHASE.IDLE
  const changedKeys = Object.keys(config).filter(key => config[key] !== state.config[key])
  // 修改设置（提示音快捷开关除外）后已完成轮次清零；只改声音开关不清零。
  const resetRounds = changedKeys.some(key => key !== 'soundEnabled')
  return {
    ok: true,
    errors: [],
    state: Object.freeze({
      ...state,
      config,
      completedRounds: resetRounds ? 0 : state.completedRounds,
      durationMs: idle ? focusMs(config) : state.durationMs,
    }),
  }
}

/**
 * 按当前真实时间推进一次。
 * 超时（含休眠/时间跳变）会连续落到正确的阶段，`completed` 记录跨过的阶段，
 * 调用方只提醒一次。
 */
export function tick(state, now) {
  const completed = []
  let next = state
  for (let i = 0; i < MAX_TRANSITIONS_PER_TICK; i += 1) {
    if (!RUNNING.has(next.phase) || now < next.endAt) break
    if (next.phase === PHASE.FOCUS) {
      const rounds = next.completedRounds + 1
      const long = next.config.longBreakEnabled && rounds % next.config.longBreakEvery === 0
      const duration = long ? longBreakMs(next.config) : breakMs(next.config)
      // 以原结束时间为锚推进，欠下的时间进入休息，不因一次 tick 晚到而延长总时长。
      next = Object.freeze({
        ...next,
        phase: PHASE.BREAK,
        breakKind: long ? 'long' : 'short',
        completedRounds: rounds,
        durationMs: duration,
        endAt: next.endAt + duration,
        remainingMs: null,
      })
      completed.push(PHASE.FOCUS)
      continue
    }
    const breakEnd = next.endAt
    const total = next.config.rounds
    const hasMore = total === 0 || next.completedRounds < total
    if (hasMore) {
      // 自动连续运行：休息结束直接进入下一轮专注，锚点继续沿用原结束时间。
      const focusDuration = focusMs(next.config)
      next = Object.freeze({
        ...next,
        phase: PHASE.FOCUS,
        breakKind: null,
        endAt: breakEnd + focusDuration,
        remainingMs: null,
        durationMs: focusDuration,
      })
    } else {
      next = Object.freeze({
        ...next,
        phase: PHASE.IDLE,
        breakKind: null,
        endAt: null,
        remainingMs: null,
        durationMs: focusMs(next.config),
      })
    }
    completed.push(PHASE.BREAK)
  }
  return { state: next, completed }
}
