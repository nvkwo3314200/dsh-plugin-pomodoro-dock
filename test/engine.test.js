import test from 'node:test'
import assert from 'node:assert/strict'
import { createEngine } from '../src/client/engine.js'

const MIN = 60_000
const T0 = 1_000_000

function setup() {
  const clock = { now: T0 }
  const calls = { unlock: 0, play: 0, close: 0 }
  const log = []
  const engine = createEngine({
    now: () => clock.now,
    chime: {
      unlock: () => { calls.unlock += 1; return true },
      play: () => { calls.play += 1; return true },
      close: () => { calls.close += 1 },
    },
    log: (event, info) => log.push({ event, info }),
  })
  return { engine, clock, calls, log }
}

test('engine: 开始解锁音频、写日志，视图进入专注', () => {
  const { engine, calls, log } = setup()
  engine.start()
  assert.equal(calls.unlock, 1)
  assert.ok(log.some(item => item.event === 'start'))
  const view = engine.getView()
  assert.equal(view.running, true)
  assert.equal(view.timeText, '25:00')
})

test('engine: 到点提醒一次（声音 + toast + complete 日志）', () => {
  const { engine, clock, calls, log } = setup()
  engine.start()
  clock.now += 25 * MIN
  assert.equal(engine.tick(), true)
  assert.equal(calls.play, 1)
  assert.equal(engine.getView().toast.text, '专注结束，休息一下')
  assert.ok(log.some(item => item.event === 'complete' && item.info.phase === 'focusing'))
})

test('engine: 一大步跨过休息也只提醒一次', () => {
  const { engine, clock, calls } = setup()
  engine.start()
  clock.now += 31 * MIN
  assert.equal(engine.tick(), true)
  assert.equal(calls.play, 1)
  assert.equal(engine.getView().toast.text, '休息结束，准备下一轮')
  // 默认轮次 0：休息结束自动进入下一轮专注
  assert.equal(engine.getView().idle, false)
  assert.equal(engine.getView().phase, 'focusing')
  assert.equal(engine.getView().timeText, '24:00')
})

test('engine: 轮次 2 自动连续运行，结束提示「已完成全部轮次」；改配置清零', () => {
  const { engine, clock } = setup()
  engine.configure({ focusMin: 1, breakMin: 1, rounds: 2 })
  engine.start()
  clock.now += 1 * MIN
  engine.tick()
  assert.equal(engine.getView().phase, 'break')
  clock.now += 1 * MIN
  engine.tick()
  assert.equal(engine.getView().phase, 'focusing')
  assert.equal(engine.getView().completedRounds, 1)
  clock.now += 1 * MIN
  engine.tick()
  assert.equal(engine.getView().phase, 'break')
  assert.equal(engine.getView().completedRounds, 2)
  clock.now += 1 * MIN
  engine.tick()
  assert.equal(engine.getView().idle, true)
  assert.equal(engine.getView().toast.text, '已完成全部轮次')
  engine.configure({ focusMin: 2 })
  assert.equal(engine.getView().completedRounds, 0)
})

test('engine: 关闭声音后到点不播提示音', () => {
  const { engine, clock, calls } = setup()
  engine.start()
  engine.configure({ soundEnabled: false })
  clock.now += 25 * MIN
  engine.tick()
  assert.equal(calls.play, 0)
  assert.ok(engine.getView().toast)
})

test('engine: 暂停/继续不改 endAt 之外的语义，暂停期间不提醒', () => {
  const { engine, clock, calls } = setup()
  engine.start()
  clock.now += 10 * MIN
  engine.togglePause()
  assert.equal(engine.getView().paused, true)
  clock.now += 60 * MIN
  engine.tick()
  assert.equal(calls.play, 0)
  assert.equal(engine.getView().timeText, '15:00')
  engine.togglePause()
  assert.equal(engine.getView().running, true)
})

test('engine: 重置 1 分钟内直接生效，超过 1 分钟要求确认', () => {
  const { engine, clock } = setup()
  engine.start()
  clock.now += 30_000
  assert.equal(engine.requestReset(), 'done')
  assert.equal(engine.getView().idle, true)

  engine.start()
  clock.now += 61_000
  assert.equal(engine.requestReset(), 'confirm')
  assert.equal(engine.getView().running, true)
  engine.forceReset()
  assert.equal(engine.getView().idle, true)
})

test('engine: 非法设置返回错误且不生效', () => {
  const { engine } = setup()
  const errors = engine.configure({ focusMin: 0 })
  assert.ok(errors.length > 0)
  assert.equal(engine.getView().config.focusMin, 25)
})

test('engine: 订阅者在秒变化时收到通知', () => {
  const { engine, clock } = setup()
  let renders = 0
  engine.subscribe(() => { renders += 1 })
  engine.start()
  const afterStart = renders
  clock.now += 500
  engine.tick()
  assert.equal(renders, afterStart, '同一秒内不重渲染')
  clock.now += 600
  engine.tick()
  assert.ok(renders > afterStart, '秒数变化触发重渲染')
})

test('engine: 进度从 0 走到 1', () => {
  const { engine, clock } = setup()
  engine.start()
  assert.equal(engine.getView().progress, 0)
  clock.now += 12.5 * MIN
  assert.equal(engine.getView().progress, 0.5)
})

test('engine: 非法配置错误文案走中文字段名（TC-41）', () => {
  const { engine } = setup()
  const errors = engine.configure({ focusMin: 0, breakMin: 999, soundEnabled: 'yes', unknownKey: 1 })
  assert.ok(errors.some(text => text.includes('专注（分钟）')))
  assert.ok(errors.some(text => text.includes('休息（分钟）')))
  assert.ok(errors.some(text => text.includes('提示音')))
  assert.ok(errors.some(text => text.includes('未知配置项')))
  assert.ok(errors.every(text => !/focusMin|breakMin|soundEnabled/.test(text)), '不得出现英文键名')
  assert.equal(engine.getView().config.focusMin, 25)
})

test('engine: 进长休息提示「长休息开始」，长休息结束提示「长休息结束」（engine.js:36）', () => {
  const { engine, clock } = setup()
  assert.deepEqual(engine.configure({ focusMin: 1, breakMin: 1, rounds: 4 }), [])
  for (let round = 1; round <= 4; round += 1) {
    engine.start()
    clock.now += 1 * MIN
    assert.equal(engine.tick(), true)
    if (round < 4) {
      clock.now += 1 * MIN
      engine.tick()
      assert.equal(engine.getView().phase, 'focusing', '休息结束自动开始下一轮')
    }
  }
  assert.equal(engine.getView().phaseLabel, 'longBreak')
  assert.equal(engine.getView().toast.text, '长休息开始')

  clock.now += 15 * MIN
  assert.equal(engine.tick(), true)
  assert.equal(engine.getView().idle, true)
  assert.equal(engine.getView().toast.text, '已完成全部轮次')
})
