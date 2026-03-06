# 发布文档目录（public）

## 简明总结

本目录只放“面向发布/面向外部协作”的正式文档。  
内容必须稳定、可引用、低歧义，不记录会话过程细节。

## 当前文档

1. `docs/public/DEPLOY_CLOUDFLARE.md`：部署与初始化
2. `docs/public/DESIGN_INTENT.md`：产品边界与架构取舍
3. `docs/public/LINUXDO_AUTH_PAYMENT_TECH.md`：登录/支付协议对接
4. `docs/public/RELEASE_PROCESS.md`：发布流程与版本升级规范

## 更新规则

1. 仅在里程碑完成或对外行为发生变化时更新。
2. 更新前先确认实现已稳定（至少通过 `check + build + dev` 最小验证）。
3. 禁止写会话流水、临时假设、未验证结论。
4. 如果结论仍在讨论，先写入 `docs/local/`，稳定后再上提到 `public/`。
