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

端到端回归（真实 Go 后端，不使用 mock API）：

```bash
pnpm exec playwright install chromium   # 首次；本机有 Chrome 时可用 E2E_CHANNEL=chrome
pnpm test:e2e
```

E2E 会自动构建前端、编译后端、用临时 SQLite 导入 `src/data` 并启动独立端口，覆盖注册→Onboarding→录课→星伴降级/流式与重试→退出；细节见 [e2e/README.md](e2e/README.md)。

完整产品启动方式、数据导入和部署说明见提交仓库的 `README.md`。

## 线上部署

- 当前地址：<https://8.148.13.142/hustorbit/>（子路径部署，HTTPS 复用服务器现有证书）
- 主机：`aliyun_server`（`8.148.13.142`）；systemd 服务 `hustorbit.service`，Nginx 反向代理，发布目录 `/opt/hustorbit/current`，数据库位于 `/var/lib/hustorbit/hustorbit.db`
- 发布：产品仓库按提交生成 `/opt/hustorbit/releases/<commit>`，切换 `current` 后重启后端；详细步骤见产品仓库 `README.md` 的「当前生产部署」
- CI：`.github/workflows/ci.yml` 在 push 和 PR 上运行 typecheck、OpenAPI 生成差异、测试、构建、体积预算、lint 和 `e2e` job；修改 `docs/openapi.yaml` 后必须运行 `pnpm gen:api` 并提交生成文件

## PWA 安装与验证

在仓库根目录运行 `pnpm build` 和 `pnpm --filter @hustorbit/web preview`，用 localhost 或 HTTPS 访问。开发模式不注册 Service Worker。根路径部署时将 `apps/web/dist` 整体发布到站点根目录，确保 `/sw.js` 和 `/manifest.webmanifest` 直接返回文件。子路径部署时构建需同时指定 Vite 的 `--base`、`VITE_ROUTER_BASE` 和 `VITE_API_BASE`，安装清单和 Service Worker 随应用路径加载。仅带内容哈希的静态资源适合长期缓存，入口 HTML 和 Service Worker 应允许重新验证。

- 从首页右上角或「个人设置」点击「添加到桌面」。支持原生安装提示时直接打开系统安装框，否则显示浏览器操作说明。独立窗口内隐藏入口。
- 首次联网打开后，断网刷新任意应用路由，应看到「暂时无法连接」。恢复网络后点击「重新加载」重试原地址。
- Service Worker 仅缓存请求过的本次构建静态资源。页面走网络，离线时显示内置提示页。API 不经过此缓存。新版本等待旧页面关闭后再接管并清除过期的 Hustorbit 静态缓存。
