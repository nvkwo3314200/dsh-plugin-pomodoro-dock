/** 时长与开关配置：默认值、范围校验。纯函数，不碰 DOM。 */

export const DEFAULT_CONFIG = Object.freeze({
  focusMin: 25,
  breakMin: 5,
  longBreakMin: 15,
  longBreakEvery: 4,
  longBreakEnabled: true,
  soundEnabled: true,
  rounds: 0,
})

/** 各数值项允许的闭区间（时长项为分钟，rounds 为轮次，均为整数）。 */
const NUMERIC_RANGES = Object.freeze({
  focusMin: [1, 120],
  breakMin: [1, 60],
  longBreakMin: [5, 60],
  longBreakEvery: [2, 12],
  rounds: [0, 99],
})

const BOOLEAN_KEYS = Object.freeze(['longBreakEnabled', 'soundEnabled'])

/**
 * 校验一份配置补丁，合法项合入，非法项给出结构化错误且不生效。
 * 错误只带类型与字段名，中文文案由 client 侧走 locale 渲染（NFR-7）。
 * @param patch - 待应用的字段，可只给一部分。
 * @param base - 当前生效配置。
 * @returns `{ ok, config, errors }`：errors 为 `{ type, key?, min?, max? }` 列表。
 */
export function validateConfigPatch(patch, base = DEFAULT_CONFIG) {
  const errors = []
  const config = { ...base }

  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) {
    return { ok: false, config, errors: [{ type: 'notObject' }] }
  }

  for (const [key, value] of Object.entries(patch)) {
    if (Object.hasOwn(NUMERIC_RANGES, key)) {
      const [min, max] = NUMERIC_RANGES[key]
      if (!Number.isInteger(value) || value < min || value > max) {
        errors.push({ type: 'range', key, min, max })
        continue
      }
      config[key] = value
      continue
    }
    if (BOOLEAN_KEYS.includes(key)) {
      if (typeof value !== 'boolean') {
        errors.push({ type: 'boolean', key })
        continue
      }
      config[key] = value
      continue
    }
    errors.push({ type: 'unknown', key })
  }

  return { ok: errors.length === 0, config, errors }
}

export const focusMs = config => config.focusMin * 60_000
export const breakMs = config => config.breakMin * 60_000
export const longBreakMs = config => config.longBreakMin * 60_000
