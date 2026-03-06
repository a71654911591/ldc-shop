# vX.Y.Z: one-line summary

## 简明总结

- 这次版本主要解决了什么（1~2 句话）。

## 变更摘要

- Added: 
- Changed: 
- Fixed: 

## 兼容性说明

- 是否有破坏性变更：`Yes / No`
- 是否需要新增迁移：`Yes / No`
- 是否需要调整环境变量：`Yes / No`

## 升级动作（运维必看）

1. 拉取代码到 `vX.Y.Z`。
2. 执行 `npm run check`。
3. 执行 `npm run build`。
4. 如有迁移，按顺序执行数据库迁移。
5. 按部署文档做最小验收链路。

## 验收结果

- [ ] 首页可访问
- [ ] 登录可用
- [ ] 下单与支付跳转正常
- [ ] notify 回调后可发货
- [ ] 订单查询正常

## 相关文档

- 部署：`docs/public/DEPLOY_CLOUDFLARE.md`
- 发布流程：`docs/public/RELEASE_PROCESS.md`
- 技术边界：`docs/public/DESIGN_INTENT.md`
