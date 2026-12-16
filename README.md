# Hustorbit

面向华中科技大学本科生的学业规划工作区。学生可以按兴趣和报名时间挑选比赛，结合培养方案核对学分，再用在修课程的预估分反推离目标加权还差多少。

[产品需求与用户流程](product/README.md) · [实现说明](src/README.md) · [数据范围](src/data/README.md) · [API 契约](docs/openapi.yaml)

**只需克隆本仓库即可运行演示。** 前端、Go 服务和演示数据均已包含。浏览赛事、保存备赛计划、手动录课和加权推演均可在没有冰岩 Key 和模型密钥的情况下使用。

## 本地部署

以下命令适用于 Linux、macOS 或 WSL 的 Bash。准备 Git、Go 1.26、Node.js 24（CI 使用 24.x）和 pnpm 12.6.0。SQLite 随 Go 服务运行，无需另装数据库服务。

```bash
git clone https://github.com/Terrified-of-Logic/hustorbit.git
cd hustorbit
pnpm install --frozen-lockfile
```

若没有 pnpm，或 Corepack 提示找不到 `pnpm.cjs`，可在仓库根目录执行下列命令后重试安装。该函数仅在当前 Bash 终端生效。

```bash
pnpm() { npm exec --yes --package=pnpm@12.6.0 -- pnpm "$@"; }
pnpm --version
```

### 1. 导入数据并启动后端

在仓库根目录执行。首次导入会自动建表，后续启动只需在 `src/backend` 下执行最后一行。

```bash
cd src/backend
go run . import-competitions ../data/competitions
go run . import-academic ../data/academic/physics-pilot.json
go run . import-academic ../data/academic/majors-pilot.json
HOST=127.0.0.1 go run .
```

默认数据库为 `src/backend/data/hustorbit.db`，与只读的导入源 `src/data/` 分开。已有个人数据时，在 `cd src/backend` 后、首次导入前设置 `export DATABASE_PATH="$PWD/data/demo.db"`，并让服务继续使用同一路径。两份学业样本共含 12 套 2026 级培养方案和 3 份 2027 届政策样本，包含模拟内容，详见[随仓数据说明](src/data/README.md)。

### 2. 启动前端

保留后端进程，另开终端，进入仓库根目录执行。

```bash
pnpm dev --host 127.0.0.1 --strictPort
```

打开 [本地首页](http://127.0.0.1:5173/) 或直接浏览[公开赛事](http://127.0.0.1:5173/competitions)。Vite 将 `/api` 转发到 `http://127.0.0.1:8080`。

### 3. 检查部署

```bash
curl -fsS http://127.0.0.1:8080/healthz
curl -fsS http://127.0.0.1:5173/api/v1/ping
```

两次请求应分别返回 `{"status":"ok"}` 和 `{"message":"pong"}`。再按下面的路径确认数据已加载。

1. 注册昵称和密码，选择「物理学院 → 物理学」，入学年份填 `2026`，进入工作区。
2. 打开「比赛 → 赛事」，切换到「全部比赛」。查看详情并点击「加入计划」，回到「我参加的比赛」核对记录。实际报名请走赛事官方入口。
3. 打开「学业 → 培养方案」，核对「物理学 · 2026 级」和 160 学分要求。按[推演示例](product/README.md#加权推演示例)录入两门课，可验证计算和保存功能。

## 管理后台

先注册一个普通账号。在仓库根目录另开终端，**使用与运行中服务相同的 `DATABASE_PATH`**，给已注册的昵称授权：

```bash
cd src/backend
go run . set-role '已注册昵称' admin
```

授权后重新登录，从工作区左侧的账号菜单（手机端为个人设置）选择「管理后台」，或直接打开 [本地管理后台](http://127.0.0.1:5173/app/admin)。如果站点有访问前缀，请把 `/app/admin` 接在前缀之后。直接进入后台不要求填写学生画像。

- **运营人员 `operator`**：查看站点汇总、近 7 / 30 天趋势及比赛收藏排行，处理学生线索、维护比赛、培养方案和推免口径。新增或修改内容需经过「保存草稿 → 提交审核 → 通过审核 → 发布内容」，批量导入先预览差异。
- **管理员 `admin`**：另可回滚内容、查找用户、调整其他账号的角色及启停状态、查看用户操作日志。停用保留数据；角色或状态发生变更后，受影响账号的旧会话失效。后台不提供默认管理员账号或密码。

统计按北京时间汇总当前保留的记录；删除记录、取消收藏都会影响统计结果。收藏和计划不代表官方报名人数，星伴仅统计问答轮数，不提供对话正文。

## 可选服务

Go 进程读取环境变量，**不会自动加载 `.env`**。在启动后端的终端中设置变量，修改后重启。密钥只保存在服务端，不要放入 `VITE_*` 或提交到仓库。

| 功能 | 配置方式 | 未配置时的行为 |
| --- | --- | --- |
| 保持登录 | 将 `JWT_SECRET` 设为至少 32 字节的固定随机值。可用 `openssl rand -hex 32` 生成一次并妥善保存 | 开发环境每次启动生成临时密钥，重启后需重新登录。生产环境拒绝启动 |
| 冰岩同步 | 用 `openssl rand -base64 32` 生成一次 `BINGYAN_ENCRYPTION_KEY` 并持续复用。学生在「课程 → 冰岩连接」填入[个人 Key](https://open.bingyan.net/keys) | 无法新建绑定，仍可手动管理课程。更换加密密钥会影响已有绑定的解密 |
| 星伴对话 | 在 `src/backend` 将 [ai.example.json](src/backend/config/ai.example.json) 复制为 `config/ai.local.json`，填入 `apiKey`。可另设 `model` 和完整的 `endpoint`，或用 `AI_CONFIG_PATH` 指向配置文件 | 缺省文件不存在时，对话接口返回 `503 AI_UNAVAILABLE`。显式指定的文件缺失或内容无效会阻止启动和导入 |

## 服务器部署

以下示例将前端部署在站点根路径，Go 服务与反向代理运行在同一台主机。先完成依赖安装和数据导入，在仓库根目录构建。

```bash
pnpm build
(cd src/backend && go build -o bin/hustorbit .)
```

1. 将 `apps/web/dist/` **目录内的文件**发布到静态站点目录，例如 `/srv/hustorbit/web/`。
2. 由进程管理器注入 `APP_ENV=production`、`HOST=127.0.0.1`、`PORT=8080`、固定的 `JWT_SECRET` 和 `DATABASE_PATH`。后者使用已导入数据库的绝对路径，服务账号需要对所在目录有读写权限。数据库和密钥应放在静态目录之外。
3. 以 `src/backend` 为工作目录运行 `./bin/hustorbit`。单独发布二进制时，按需用绝对路径指定 `AI_CONFIG_PATH`。
4. 在已配置 HTTPS 的 Nginx `server` 中加入以下片段。保留 `/api/v1` 前缀，其他页面回退到 React 入口。

```nginx
root /srv/hustorbit/web;

location /api/ {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 60s;
}

location / {
    try_files $uri $uri/ /index.html;
}
```

部署后访问站点的 `/api/v1/ping`，再直接刷新 `/app/academic`。前者应返回 JSON，后者应加载工作区或引导登录。

<details>
<summary>部署到 /hustorbit/ 子路径</summary>

在仓库根目录用以下命令替代 `pnpm build`。Vite 的 `--base` 控制资源路径，React Router 通过 `VITE_ROUTER_BASE` 设置同一路径。`VITE_API_BASE` 在构建时写入前端。

```bash
VITE_ROUTER_BASE=/hustorbit/ VITE_API_BASE=/hustorbit/api/v1 pnpm --filter @hustorbit/web exec vite build --base=/hustorbit/
```

将产物放入 `/srv/hustorbit/web/hustorbit/`。在同一 `root` 下用以下规则替换上面的两个 `location`。代理会将 `/hustorbit/api/v1/ping` 转成后端的 `/api/v1/ping`。

```nginx
location = /hustorbit { return 301 /hustorbit/; }
location /hustorbit/api/ {
    proxy_pass http://127.0.0.1:8080/api/;
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 60s;
}
location /hustorbit/ {
    try_files $uri $uri/ /hustorbit/index.html;
}
```

</details>

### 当前生产部署

- 线上地址：<https://8.148.13.142/hustorbit/>（子路径部署，HTTPS 复用服务器现有证书）
- 服务器：`aliyun_server`（`8.148.13.142`）。服务器没有 Node、Go、pnpm，前端与 Go 二进制在本地构建后上传。
- 运行方式：systemd 服务 `hustorbit.service`（用户 `hustorbit`，工作目录 `/opt/hustorbit/current`，监听 `127.0.0.1:8791`）；Nginx 片段 `/etc/nginx/snippets/hustorbit-https.conf` 将 `/hustorbit/api/` 反代到后端 `/api/`，静态文件来自 `/opt/hustorbit/current/www`。
- 发布目录：`/opt/hustorbit/releases/<commit>`，`/opt/hustorbit/current` 为指向当前版本的符号链接；release 包含 `www/hustorbit`、`hustorbit-backend`、`data/`、`config -> /etc/hustorbit`、`release-versions` 和校验文件。
- 数据与环境：数据库在 `/var/lib/hustorbit/hustorbit.db`（`DATABASE_PATH`），环境变量在 `/etc/hustorbit/backend.env`，模型配置在 `/etc/hustorbit/ai.local.json`。发布时不要覆盖数据库和 `/etc/hustorbit`；只有数据文件变化时才执行导入，导入前先 `--dry-run` 并备份数据库。
- 构建：

  ```bash
  VITE_ROUTER_BASE=/hustorbit/ VITE_API_BASE=/hustorbit/api/v1 \
    pnpm --filter @hustorbit/web exec vite build --base=/hustorbit/
  (cd src/backend && CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -o /tmp/hustorbit-backend .)
  ```

- 发布：上传前端产物、二进制和数据到临时目录，组装 release；将 `current` 原子切到新 release，`systemctl restart hustorbit`，再验证：

  ```bash
  systemctl is-active hustorbit
  curl -fsS http://127.0.0.1:8791/healthz
  curl -fsk -H 'Host: 8.148.13.142' https://127.0.0.1/hustorbit/healthz
  ```

- 回滚：把 `current` 指回上一个 release 并重启 `hustorbit.service`；旧版本保留在 `/opt/hustorbit/releases/`。

## 常见问题

| 现象 | 排查方法 |
| --- | --- |
| 端口占用 | 后端改用 `HOST=127.0.0.1 PORT=18080 go run .`，前端用 `HUSTORBIT_API_TARGET=http://127.0.0.1:18080 pnpm dev --host 127.0.0.1 --port 15173 --strictPort`。同步修改检查地址 |
| 赛事为空 | 先选「全部比赛」并检查学年，再访问 `/api/v1/content/competitions`。若返回空数组，核对导入与启动时的工作目录和 `DATABASE_PATH` |
| 有培养方案却提示学院口径待核实 | 培养方案按入学年匹配，推免细则按毕业届别匹配。2026 级物理学默认对应 2030 届，物理学院的 2027 届样本不覆盖这一届 |

## 仓库分工

本仓库是完整的参赛版本。前端位于 [apps/web](apps/web/)，共享包位于 [packages](packages/)，后端和数据位于 [src](src/)。日常维护分别在 [hustorbit-frontend](https://github.com/Terrified-of-Logic/hustorbit-frontend)、[hustorbit-backend](https://github.com/Terrified-of-Logic/hustorbit-backend) 和 [hustorbit-data](https://github.com/Terrified-of-Logic/hustorbit-data) 进行。

## 前端校验

```bash
pnpm --filter @hustorbit/web typecheck
pnpm --filter @hustorbit/web test
pnpm --filter @hustorbit/web lint
pnpm --filter @hustorbit/web build
pnpm gen:api
pnpm check:bundle
```

GitHub Actions（`.github/workflows/ci.yml`）在 push 和 PR 上运行同一套检查。修改 `docs/openapi.yaml` 后必须运行 `pnpm gen:api` 并提交 `apps/web/src/app/api-schema.d.ts`，否则 CI 会在生成文件 diff 检查处失败。

端到端回归（真实 Go 后端，不使用 mock API）：

```bash
pnpm exec playwright install chromium   # 首次；本机有 Chrome 时可用 E2E_CHANNEL=chrome
pnpm test:e2e
```

E2E 会自动构建前端、编译后端、用临时 SQLite 导入 `src/data` 并启动独立端口，覆盖注册→Onboarding→录课→星伴降级/流式与重试→退出；细节见 [e2e/README.md](e2e/README.md)。CI 的 `e2e` job 使用同一套命令。

## PWA 安装与验证

在仓库根目录运行 `pnpm build` 和 `pnpm --filter @hustorbit/web preview`，用 localhost 或 HTTPS 访问。开发模式不注册 Service Worker。根路径部署时将 `apps/web/dist` 整体发布到站点根目录，确保 `/sw.js` 和 `/manifest.webmanifest` 直接返回文件。子路径部署时构建需同时指定 Vite 的 `--base`、`VITE_ROUTER_BASE` 和 `VITE_API_BASE`，安装清单和 Service Worker 随应用路径加载。仅带内容哈希的静态资源适合长期缓存，入口 HTML 和 Service Worker 应允许重新验证。

- 从首页右上角或「个人设置」点击「添加到桌面」。支持原生安装提示时直接打开系统安装框，否则显示浏览器操作说明。独立窗口内隐藏入口。
- 首次联网打开后，断网刷新任意应用路由，应看到「暂时无法连接」。恢复网络后点击「重新加载」重试原地址。
- Service Worker 仅缓存请求过的本次构建静态资源。页面走网络，离线时显示内置提示页。API 不经过此缓存。新版本等待旧页面关闭后再接管并清除过期的 Hustorbit 静态缓存。
