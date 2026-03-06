# AGENTS（docs/public）

## 目录定位

- 本目录只放“可发布、可复用、面向外部”的正式文档。
- 内容要求：结论稳定、结构清晰、术语统一、低歧义。
- 禁止写入：会话流水、临时猜测、未验证方案。

## 阅读顺序（进入 public 时）

1. `docs/public/README.md`
2. `docs/public/DEPLOY_CLOUDFLARE.md`
3. `docs/public/RELEASE_PROCESS.md`
4. `docs/public/DESIGN_INTENT.md`
5. `docs/public/LINUXDO_AUTH_PAYMENT_TECH.md`

## 更新规则

1. 仅在里程碑完成或对外行为变化时更新。
2. 更新前至少确认当前实现已通过最小验证：`check + build + dev`。
3. 若内容仍在讨论，先写 `docs/local/`，稳定后再提炼到 `public`。
4. 变更 `public` 文档时，避免复制粘贴过程细节，优先写结论与边界。

## 写作风格

1. 先写“简明总结”，再写细节。
2. 明确文档边界：这份文档回答什么，不回答什么。
3. 跨文档信息优先链接，不重复大段相同内容。
4. 禁止写开发过程口吻（如“本次做了什么”“当前实现中”），仅保留稳定结论。
5. 面向用户的操作说明必须简短直接，不堆叠过程性解释。
