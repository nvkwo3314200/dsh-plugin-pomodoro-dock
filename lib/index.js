/**
 * Host 半：番茄钟没有 Host 侧业务能力，这个条目只负责让 Client 模块图
 * 能在 Host Loader 里找到本包（client-modules 按 Host entry 扫描 dsh.client）。
 */
export const name = 'dsh-plugin-pomodoro-dock'

export function apply() {}
