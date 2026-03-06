# Changelog

本文件记录 `ldc-shop-lite` 的对外版本变更，便于升级前快速判断影响范围。

## [Unreleased]

### Added

- 预留条目：下一次发布前在这里补充。

## [0.1.0] - 2026-02-13

### Added

- 建立首个可发布基线（Cloudflare Workers + D1 + Vue 前台 + Hono 后端）。
- 补齐 GitHub 发布支撑文件：`CONTRIBUTING.md`、`SECURITY.md`、`.github/RELEASE_TEMPLATE.md`。

### Changed

- CI 类型检查入口统一为 `npm run check`，避免工作流脚本名不一致。
- 手动部署工作流在 `wrangler deploy` 前增加 `check + build`，确保干净环境可部署。
- 版本号从 `0.0.0` 更新为 `0.1.0`，并同步 README 版本展示。
