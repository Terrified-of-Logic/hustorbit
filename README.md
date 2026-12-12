# Hustorbit

Hustorbit 面向华科本科生，将课程、学业、竞赛和星伴放在同一个工作区。本仓库是完整的参赛提交与独立演示版本。

## 仓库分工

| 仓库 | 用途 |
| --- | --- |
| [hustorbit](https://github.com/Terrified-of-Logic/hustorbit) | 提交和演示。随仓提供前端、Go API 和可导入的演示数据。 |
| [hustorbit-frontend](https://github.com/Terrified-of-Logic/hustorbit-frontend) | 日常维护 React 页面、前端规则和前端接口契约。 |
| [hustorbit-backend](https://github.com/Terrified-of-Logic/hustorbit-backend) | 日常维护 Go API、SQLite 迁移、模型接入和导入命令。 |
| [hustorbit-data](https://github.com/Terrified-of-Logic/hustorbit-data) | 维护完整的竞赛、培养方案和推免政策数据及核验记录。 |

提交版的前端在 `apps/web`，规则和示例内容在 `packages/`，Go API 在 `src/backend`，演示数据在 `src/data`。日常开发从对应的源码仓库开始。发布提交版时，选取各仓库经过联调的提交组成快照。

## 快速启动

需要 Go 1.26、Node.js 22 和 pnpm 12。先在本仓库根目录启动后端。

```bash
cd src/backend
go run . import-competitions ../data/competitions
go run . import-academic ../data/academic/physics-pilot.json
go run . import-academic ../data/academic/majors-pilot.json
HOST=127.0.0.1 go run .
```

另开终端，在本仓库根目录启动前端。

```bash
pnpm install --frozen-lockfile
pnpm dev --host 127.0.0.1 --strictPort
```

打开 [本地演示](http://127.0.0.1:5173/)。Vite 默认将 `/api` 转发到 `127.0.0.1:8080`，可用 `HUSTORBIT_API_TARGET` 指向其他后端地址。

[实现说明](src/README.md) · [随仓数据](src/data/README.md) · [产品文档](docs/Hustorbit-产品文档.md) · [API 契约](docs/openapi.yaml)
