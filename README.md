# dsh-plugin-pomodoro-dock

[![npm version](https://img.shields.io/npm/v/dsh-plugin-pomodoro-dock.svg)](https://www.npmjs.com/package/dsh-plugin-pomodoro-dock)
[![npm downloads](https://img.shields.io/npm/dm/dsh-plugin-pomodoro-dock.svg)](https://www.npmjs.com/package/dsh-plugin-pomodoro-dock)
[![License: MIT](https://img.shields.io/github/license/nvkwo3314200/dsh-plugin-pomodoro-dock.svg)](https://github.com/nvkwo3314200/dsh-plugin-pomodoro-dock/blob/main/LICENSE)

番茄钟（Pomodoro）—— [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness) 的 Client 插件：把专注 / 休息倒计时挂在对话输入框上方的 dock 里，不用切窗口或开外部计时器。

- npm：https://www.npmjs.com/package/dsh-plugin-pomodoro-dock
- GitHub：https://github.com/nvkwo3314200/dsh-plugin-pomodoro-dock

## 功能

- 专注 / 短休息 / 长休息倒计时，阶段自动切换
- 开始、暂停、继续、重置
- 第 N 个番茄后进长休息（可关）
- 设置「轮次」：按 专注→休息 自动连续运行 N 轮后停止；轮次 0 = 不限，一直循环；修改设置会把已完成轮次清零
- 阶段结束页面内提醒 + **1.85 秒「当——」钟声提示音**（可关）
- 状态一目了然：当前阶段、剩余时间、已完成轮次 / 总轮次

## 已知限制

- 刷新或重启页面后计时归零（不做持久化，设置面板里有文案提示）
- 只在本机运行，不做服务端、云同步、多设备
- 不做任务管理、统计报表、打卡日历

## 环境要求

- DeepSeek Harness（DSH）桌面端 / Web
- 验证环境：DSH `0.2.2-rc.5`（搭配 DS Bot `0.4.9`，Windows 11）
- 开发 / 测试需要 Node.js ≥ 18

## 安装

本插件是 DSH profile bundle（`package.json` + `cordis.patch.yml` + `src/` + 构建好的 `lib/`）。

**方式一：npm**

```bash
npm install dsh-plugin-pomodoro-dock
```

再把 `"dsh-plugin-pomodoro-dock"` 加入 DSH profile 的 `dsh.profile.bundles`。

**方式二：本地 link（开发用）**

1. 把本仓库克隆到本地，例如 `D:\plugins\dsh-plugin-pomodoro-dock`
2. 编辑你的 DSH profile 的 `package.json`（在 `<DSH_HOME>/profiles/<profile>/` 下）：
   - `dependencies` 加入 `"dsh-plugin-pomodoro-dock": "link:<仓库目录的绝对路径>"`
   - `dsh.profile.bundles` 加入 `"dsh-plugin-pomodoro-dock"`
3. 重启 DSH（或让 profile 重新加载），输入框上方出现番茄钟 dock 即安装成功。

**方式三：插件管理**

在 DSH / DS Bot 的插件管理中安装本仓库（`plugin_manager` 的 `install_bundle`，目标为本仓库或打包产物）。DSH 版本不满足要求时会给出可读的失败原因。

## 配置

默认配置在 `src/core/config.js`，合法范围如下：

| 字段 | 含义 | 默认 | 范围 |
|---|---|---|---|
| `focusMin` | 专注时长（分钟） | 25 | 1–120 |
| `breakMin` | 短休息时长（分钟） | 5 | 1–60 |
| `longBreakMin` | 长休息时长（分钟） | 15 | 5–60 |
| `longBreakEvery` | 每几个番茄后进长休息 | 4 | 2–12 |
| `rounds` | 总轮次（0 = 不限，一直循环） | 0 | 0–99 |
| `longBreakEnabled` | 是否启用长休息 | `true` | 布尔 |
| `soundEnabled` | 是否播放提示音 | `true` | 布尔 |

提示音为固定的 1.85 秒单次「当——」钟声（WebAudio 加法合成，10 个分音），不开自定义。

## 开发

```bash
npm ci        # 安装开发依赖（esbuild）
npm test      # 运行 45 个单元测试（Node 内置 test runner）
npm run build # 重新构建 lib/client.js（esbuild → closure-factory 外壳）
```

### 目录结构

```
.
├── cordis.patch.yml     bundle 的 profile 层，插入插件条目
├── package.json         dsh 字段声明：bundle.patch、client 平台
├── src/
│   ├── core/            纯函数：状态机、配置校验、时间格式化
│   └── client/          React 组件、计时引擎、提示音、文案、入口
├── test/                7 个测试文件，45 个用例
├── lib/                 构建产物（已提交，克隆即可用）
├── scripts/build.mjs    构建脚本（esbuild 外壳）
└── docs/                需求规格说明书、测试用例与报告
```

### 实现要点

- **入口**：`src/client/index.js` 的 `apply(ctx)` 把组件注册到官方插槽 `conversation.input.dock`
- **计时**：状态机以 `endAt` 时间戳派生剩余时间，`ctx.interval` 每 250ms tick，`ctx.effect` 负责卸载时清理
- **构建**：`lib/client.js` 需以 closure-factory 形式注册到 `window.__ModuleLoader__.load({ id, factory })`，依赖（react、cordis、ui-primitives 等）由 shell 模块表提供，不打进产物 —— 详见 `scripts/build.mjs`

## 安全说明

- **不联网**：没有 `fetch` / `XMLHttpRequest` / `WebSocket` 调用，也不加载任何外部脚本、图片或字体
- **不存储**：不使用 `localStorage` / `sessionStorage` / `indexedDB`，不写 Cookie
- **无动态执行**：不使用 `eval` / `new Function` / `dangerouslySetInnerHTML`
- **提示音**：1.85 秒「当——」钟声由 WebAudio 本地加法合成，不下载音频文件、不读本地文件、不联网
- **安装期无脚本**：没有 `preinstall` / `install` / `postinstall` / `prepare`；`prepublishOnly` 只在维护者发布时运行
- **零运行时依赖**：`peerDependencies` 仅要求宿主提供 `react`、`@deepseek-ai/cordis`、`@deepseek-ai/dsh-client-ui-primitives`；`esbuild` 仅为开发依赖
- **依赖说明**：`npm audit` 可能报告经由 `@deepseek-ai/dsh-client-ui-primitives` 传递的 `katex` 低危告警（GHSA-238p-pmpm-9mq7）。该告警来自宿主提供的组件库（本插件只用其中的 `Toast`，不涉及 katex 渲染），且不随本包分发；待宿主/上游升级即可

## 许可

[MIT](LICENSE) © 2026 PeakPan
