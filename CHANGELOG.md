# Changelog

## 0.1.2

- 提示音改为固定的 2 秒系统提示音（WebAudio 本地合成；仍可用「提示音」按钮开关）
- 新增 `test/audio.test.js` 验证提示音时长约 2 秒与降级行为

## 0.1.1

- 安全说明：README 补充不联网、不存储、无动态执行、安装期无脚本、零运行时依赖说明
- 收紧 `peerDependencies` 为验证过的范围：`@deepseek-ai/cordis >=4.1.0`、`@deepseek-ai/dsh-client-ui-primitives >=0.0.1-rc.1`、`react >=18`
- 增加 npm `keywords`
- 修正 README 安装说明措辞（去掉「发布后」）

## 0.1.0

- 首个公开发布：专注/短休息/长休息倒计时、暂停/继续/重置、页面内提醒与提示音、可配置时长与长休息间隔
