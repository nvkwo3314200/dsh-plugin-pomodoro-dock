/**
 * Client 半入口：把番茄钟挂到输入框上方的 `conversation.input.dock`。
 * 计时器用 ctx.interval 注册，disposer 交给 ctx.effect，插件卸载即清零。
 */

import { createElement } from 'react'
import { createEngine } from './engine.js'
import { createChime } from './audio.js'
import { createDock } from './ui.js'

export const name = 'dsh-plugin-pomodoro-dock'

/** slots：注册界面；timer：ctx.interval 的硬依赖。 */
export const inject = ['slots', 'timer']

const SLOT = 'conversation.input.dock'
const TICK_MS = 250

export function apply(ctx) {
  const chime = createChime()
  const engine = createEngine({
    now: () => Date.now(),
    chime,
    log: (event, info) => console.debug(`[pomodoro] ${event}`, info),
  })

  ctx.effect(() => {
    const stop = ctx.interval(() => {
      try {
        engine.tick()
      } catch (error) {
        engine.fail(error)
      }
    }, TICK_MS)
    return () => {
      stop()
      chime.close()
    }
  }, 'pomodoro: tick loop')

  const Dock = createDock(engine)

  ctx.slots.inject(SLOT, () => ctx.slots.register({
    name: SLOT,
    id: 'pomodoro-dock',
    order: 50,
    label: '番茄钟',
  }, () => createElement(Dock)))
}
