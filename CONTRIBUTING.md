# 贡献指南（Contributing）

## 简明总结

欢迎提交 Issue 和 PR。请先对齐目标，再用小步可验证的方式提交改动，避免一次混入多类变更。

## 提交前先确认

1. 先阅读 `README.md` 与 `docs/public/RELEASE_PROCESS.md`。
2. 保持术语一致：
   - 发布：代码到 GitHub。
   - 部署：Cloudflare 上线动作。
3. 避免无关重构，优先修根因。

## Issue 提交格式（标准）

仓库已启用 GitHub Issue 模板，请按类型选择：

- Bug：`.github/ISSUE_TEMPLATE/bug_report.yml`
- Feature：`.github/ISSUE_TEMPLATE/feature_request.yml`
- Question：`.github/ISSUE_TEMPLATE/question.yml`

最少信息要求：

1. 背景与问题概述。
2. 可复现步骤（或已尝试方案）。
3. 预期行为与实际行为（Bug 场景）。
4. 版本信息与影响范围。

说明：安全漏洞请不要走公开 Issue，统一按 `SECURITY.md` 私下报告。

## Commit 与 PR 标题格式（建议）

建议使用统一前缀，便于检索与生成发布说明：

- `feat: ...` 新功能
- `fix: ...` 缺陷修复
- `docs: ...` 文档更新
- `refactor: ...` 重构（无行为变更）
- `chore: ...` 杂项维护
- `test: ...` 测试相关

PR 标题建议与 commit 前缀一致，例如：

- `fix: align CI script with npm run check`
- `docs: add release and issue templates`

## 本地开发与验证

```bash
npm ci
npm run check
npm run build
```

如涉及运行态行为，补充一次最小启动验证：

```bash
npm run dev
```

## PR 建议结构

1. 背景：当前问题是什么。
2. 方案：这次改动做了什么。
3. 验证：你本地跑了哪些命令，结果如何。
4. 风险：是否影响登录、下单、支付、notify、订单查询闭环。

仓库已启用 PR 模板：`.github/PULL_REQUEST_TEMPLATE.md`。

## 文档更新规则

- 对外稳定结论：更新到 `docs/public/`。
- 会话过程与临时记录：写入 `docs/local/`（不入库）。
- 若改动影响部署或发布，请同步更新对应文档。

## 不建议的改动方式

- 一个 PR 同时混入功能、重构、格式化大扫除。
- 未验证就改发布文档。
- 把开发过程说明写到前台页面文案。
