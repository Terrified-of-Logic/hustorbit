# Hustorbit Frontend

Hustorbit 的前端与规则引擎开发仓库。

- 产品提交仓库：[Terrified-of-Logic/hustorbit](https://github.com/Terrified-of-Logic/hustorbit)
- 后端仓库：[Terrified-of-Logic/hustorbit-backend](https://github.com/Terrified-of-Logic/hustorbit-backend)
- 内容数据：[Terrified-of-Logic/hustorbit-data](https://github.com/Terrified-of-Logic/hustorbit-data)

## 目录

- `apps/web`：React 前端
- `packages/rules`：规则引擎
- `packages/data`：示例内容数据
- `docs/`：契约、PRD、设计规范与缺口清单

## 本地开发

```bash
pnpm install
pnpm --filter @hustorbit/web dev
pnpm --filter @hustorbit/rules test
```

前端校验：

```bash
pnpm --filter @hustorbit/web typecheck
pnpm --filter @hustorbit/web test
pnpm --filter @hustorbit/web lint
pnpm --filter @hustorbit/web build
pnpm gen:api
pnpm check:bundle
```

完整产品启动方式、数据导入和部署说明见提交仓库的 `README.md`。
