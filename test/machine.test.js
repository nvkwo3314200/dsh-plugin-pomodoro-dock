import test from 'node:test'
import assert from 'node:assert/strict'
import {
  PHASE, applyConfig, createState, elapsedOf, pause, remainingOf, reset, resume,
  shouldConfirmReset, start, tick,
} from '../src/core/machine.js'
import { DEFAULT_CONFIG } from '../src/core/config.js'

const MIN = 60_000
const T0 = 1_000_000

function startedAt(config = DEFAULT_CONFIG, now = T0) {
  return start(createState(config), now)
}

test('machine: 初始为待开始，剩余为专注时长', () => {
  const state = createState()
  assert.equal(state.phase, PHASE.IDLE)
  assert.equal(remainingOf(state, T0), 25 * MIN)
  assert.equal(state.completedRounds, 0)
  assert.equal(state.config.rounds, 0)
})

test('machine: 开始后按 endAt 派生剩余，tick 未到点不变', () => {
  const state = startedAt()
  assert.equal(state.phase, PHASE.FOCUS)
  assert.equal(state.endAt, T0 + 25 * MIN)
  assert.equal(remainingOf(state, T0 + MIN), 24 * MIN)
  const result = tick(state, T0 + MIN)
  assert.equal(result.state, state)
  assert.deepEqual(result.completed, [])
})

test('machine: 重复开始无效；暂停冻结、继续重建 endAt', () => {
  const running = startedAt()
  assert.equal(start(running, T0 + MIN).endAt, running.endAt)

  const paused = pause(running, T0 + 10 * MIN)
  assert.equal(paused.phase, PHASE.PAUSED)
  assert.equal(remainingOf(paused, T0 + 60 * MIN), 15 * MIN)
  // 暂停期间过了原结束时间也不推进
  assert.deepEqual(tick(paused, T0 + 40 * MIN).completed, [])

  const resumed = resume(paused, T0 + 60 * MIN)
  assert.equal(resumed.phase, PHASE.FOCUS)
  assert.equal(resumed.endAt, T0 + 75 * MIN)
})

test('machine: 休息中暂停/继续', () => {
  const breakState = tick(startedAt(), T0 + 25 * MIN).state
  assert.equal(breakState.phase, PHASE.BREAK)
  const paused = pause(breakState, T0 + 26 * MIN)
  assert.equal(paused.phase, PHASE.BREAK_PAUSED)
  assert.equal(resume(paused, T0 + 30 * MIN).phase, PHASE.BREAK)
})

test('machine: 专注结束进入短休息，轮次 +1，锚点不漂移', () => {
  const endAt = T0 + 25 * MIN
  const result = tick(startedAt(), endAt + 300)
  assert.deepEqual(result.completed, [PHASE.FOCUS])
  assert.equal(result.state.phase, PHASE.BREAK)
  assert.equal(result.state.completedRounds, 1)
  assert.equal(result.state.breakKind, 'short')
  // 总时长按原结束点推进：休息在 endAt + 5min 结束
  assert.equal(result.state.endAt, endAt + 5 * MIN)
})

test('machine: 默认轮次 0：休息结束自动开始下一轮专注', () => {
  const config = { ...DEFAULT_CONFIG, focusMin: 1, breakMin: 1 }
  const started = startedAt(config)
  const breakState = tick(started, T0 + MIN).state
  assert.equal(breakState.phase, PHASE.BREAK)
  const result = tick(breakState, breakState.endAt)
  assert.deepEqual(result.completed, [PHASE.BREAK])
  assert.equal(result.state.phase, PHASE.FOCUS)
  assert.equal(result.state.completedRounds, 1)
  assert.equal(result.state.endAt, breakState.endAt + MIN)
  assert.equal(remainingOf(result.state, breakState.endAt), MIN)
})

/** 走 rounds 轮「专注→休息→自动下一轮（最后一轮休息后停在待开始）」，返回每轮休息的 kind。 */
function runRounds(config, rounds) {
  let state = createState(config)
  let at = T0
  const kinds = []
  let lastBreakMs = 0
  state = start(state, at)
  for (let round = 1; round <= rounds; round += 1) {
    state = tick(state, at + config.focusMin * MIN).state
    assert.equal(state.phase, PHASE.BREAK)
    assert.equal(state.completedRounds, round)
    kinds.push(state.breakKind)
    lastBreakMs = state.durationMs
    const breakEnd = state.endAt
    state = tick(state, breakEnd).state
    at = breakEnd
    if (round < rounds) assert.equal(state.phase, PHASE.FOCUS)
  }
  return { state, kinds, lastBreakMs }
}

test('machine: 第 4 轮进长休息，第 4 轮休息后停在待开始', () => {
  const { kinds, lastBreakMs, state } = runRounds(
    { ...DEFAULT_CONFIG, focusMin: 1, breakMin: 1, rounds: 4 },
    4,
  )
  assert.deepEqual(kinds, ['short', 'short', 'short', 'long'])
  assert.equal(lastBreakMs, 15 * MIN)
  assert.equal(state.phase, PHASE.IDLE)
  assert.equal(state.completedRounds, 4)
})

test('machine: 关闭长休息后第 4 轮仍是短休息', () => {
  const { kinds, state } = runRounds(
    { ...DEFAULT_CONFIG, focusMin: 1, breakMin: 1, longBreakEnabled: false, rounds: 4 },
    4,
  )
  assert.deepEqual(kinds, ['short', 'short', 'short', 'short'])
  assert.equal(state.phase, PHASE.IDLE)
})

test('machine: 轮次达到后停在待开始，手动开始重新计数', () => {
  const config = { ...DEFAULT_CONFIG, focusMin: 1, breakMin: 1, rounds: 2 }
  let state = start(createState(config), T0)
  state = tick(state, T0 + 1 * MIN).state       // 第 1 轮专注结束 → 休息
  state = tick(state, T0 + 2 * MIN).state       // 休息结束 → 自动第 2 轮专注
  assert.equal(state.phase, PHASE.FOCUS)
  state = tick(state, T0 + 3 * MIN).state       // 第 2 轮专注结束 → 休息
  state = tick(state, T0 + 4 * MIN).state       // 休息结束 → 停止
  assert.equal(state.phase, PHASE.IDLE)
  assert.equal(state.completedRounds, 2)
  // 停止后再 tick 不会自动开始
  assert.equal(tick(state, T0 + 5 * MIN).state.phase, PHASE.IDLE)
  // 手动重新开始：已完成轮次清零
  const restarted = start(state, T0 + 10 * MIN)
  assert.equal(restarted.phase, PHASE.FOCUS)
  assert.equal(restarted.completedRounds, 0)
})

test('machine: 休眠/时间跳变跨过整个休息时一次落到待开始', () => {
  const config = { ...DEFAULT_CONFIG, focusMin: 1, breakMin: 1, rounds: 1 }
  const result = tick(startedAt(config), T0 + 3 * MIN)
  assert.deepEqual(result.completed, [PHASE.FOCUS, PHASE.BREAK])
  assert.equal(result.state.phase, PHASE.IDLE)
  assert.equal(result.state.completedRounds, 1)
})

test('machine: 休眠/时间跳变跨过休息后自动进入下一轮专注', () => {
  const result = tick(startedAt(), T0 + 31 * MIN)
  assert.deepEqual(result.completed, [PHASE.FOCUS, PHASE.BREAK])
  assert.equal(result.state.phase, PHASE.FOCUS)
  assert.equal(result.state.completedRounds, 1)
  assert.equal(remainingOf(result.state, T0 + 31 * MIN), 24 * MIN)
})

test('machine: 重置回待开始，保留轮次', () => {
  const config = { ...DEFAULT_CONFIG, focusMin: 1, breakMin: 1, rounds: 2 }
  let state = start(createState(config), T0)
  state = tick(state, T0 + MIN).state       // 休息，轮次 1
  state = tick(state, state.endAt).state    // 自动第 2 轮专注
  const back = reset(state)
  assert.equal(back.phase, PHASE.IDLE)
  assert.equal(back.completedRounds, 1)
  assert.equal(remainingOf(back, T0), 1 * MIN)
})

test('machine: 重置确认阈值 1 分钟（边界 59999/60000）', () => {
  const state = startedAt()
  assert.equal(shouldConfirmReset(state, T0 + 59_999), false)
  assert.equal(shouldConfirmReset(state, T0 + 60_000), true)
  assert.equal(elapsedOf(state, T0 + 60_000), 60_000)
  // 休息中不触发确认
  const breakState = tick(state, T0 + 25 * MIN).state
  assert.equal(shouldConfirmReset(breakState, breakState.endAt), false)
})

test('machine: 配置只影响下一轮，不打断进行中的计时', () => {
  const running = startedAt()
  const { ok, state } = applyConfig(running, { focusMin: 30 })
  assert.equal(ok, true)
  assert.equal(state.endAt, running.endAt)
  assert.equal(state.config.focusMin, 30)
  // 下一轮（自动开始时）按 30 分钟
  const breakState = tick(state, state.endAt).state
  const nextFocus = tick(breakState, breakState.endAt).state
  assert.equal(nextFocus.phase, PHASE.FOCUS)
  assert.equal(remainingOf(nextFocus, breakState.endAt), 30 * MIN)
})

test('machine: 修改设置清零已完成轮次，提示音快捷开关和未改动不清零', () => {
  const config = { ...DEFAULT_CONFIG, focusMin: 1, breakMin: 1, rounds: 3 }
  let state = start(createState(config), T0)
  state = tick(state, T0 + MIN).state
  assert.equal(state.completedRounds, 1)

  const sound = applyConfig(state, { soundEnabled: false })
  assert.equal(sound.ok, true)
  assert.equal(sound.state.completedRounds, 1)

  const same = applyConfig(state, { focusMin: 1 })
  assert.equal(same.state.completedRounds, 1)

  const changed = applyConfig(state, { rounds: 2 })
  assert.equal(changed.ok, true)
  assert.equal(changed.state.completedRounds, 0)
  assert.equal(changed.state.phase, PHASE.BREAK, '不打断当前阶段')
})

test('machine: 待开始时改时长，剩余立即跟随', () => {
  const idle = createState()
  const { state } = applyConfig(idle, { focusMin: 45 })
  assert.equal(remainingOf(state, T0), 45 * MIN)
})

test('machine: 非法配置不改状态', () => {
  const running = startedAt()
  const result = applyConfig(running, { focusMin: 0 })
  assert.equal(result.ok, false)
  assert.equal(result.state, running)
  assert.ok(result.errors.length > 0)
})
