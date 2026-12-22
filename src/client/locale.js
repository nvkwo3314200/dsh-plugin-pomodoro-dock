/** 界面文案集中在此；MVP 只有简体中文（NFR-7）。 */

export const NS = 'pomodoro'

export const zh = Object.freeze({
  idle: '待开始',
  focusing: '专注',
  paused: '已暂停',
  break: '休息',
  breakPaused: '休息已暂停',
  longBreak: '长休息',
  start: '开始',
  pause: '暂停',
  resume: '继续',
  reset: '重置',
  settings: '设置',
  soundOn: '提示音开',
  soundOff: '提示音关',
  completed: '已完成',
  roundUnit: '轮',
  rounds: '轮次',
  confirmTitle: '放弃当前番茄？',
  confirmOk: '放弃',
  confirmCancel: '继续',
  focusMin: '专注（分钟）',
  breakMin: '休息（分钟）',
  longBreakMin: '长休息（分钟）',
  longBreakEnabled: '启用长休息',
  save: '保存',
  saved: '已保存，下一轮生效',
  focusDone: '专注结束，休息一下',
  breakDone: '休息结束，准备下一轮',
  longBreakStart: '长休息开始',
  longBreakDone: '长休息结束，准备下一轮',
  allRoundsDone: '已完成全部轮次',
  longBreakEvery: '长休息间隔（轮）',
  soundEnabled: '提示音',
  refreshNote: '刷新页面会重置计时',
})

export function t(key, locale = zh) {
  return locale[key] ?? key
}

/** 把 core/config.js 的结构化校验错误转成中文提示（TC-41：字段名走 locale）。 */
export function formatConfigError(error) {
  if (error?.type === 'range') return `${t(error.key)} 需为 ${error.min}–${error.max} 的整数`
  if (error?.type === 'boolean') return `${t(error.key)} 需为布尔值`
  if (error?.type === 'unknown') return `未知配置项 ${error.key}`
  return '配置必须是对象'
}
