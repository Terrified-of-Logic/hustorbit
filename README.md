# Hustorbit

> 华科本科生学业规划：比赛、课程、学业共用一份画像。

- 参赛赛道：校园产品
- 提交形式：公开 GitHub 仓库
- 演示方式：本地启动 + 闭幕式摊位现场演示

## 这是什么

Hustorbit 把分散在学院网站、培养方案 PDF、课程平台和推免细则里的信息，整理成学生能直接行动的结果：

- **比赛**：按年级、兴趣和时间推荐；查看报名节点、官方来源和学院认定。
- **课程**：连接冰岩后同步课表、已修课程、评价和 1037wiki 资料；学分缺失可手动确认。
- **学业**：按培养方案核对学分进度，录入成绩，推演不同预期分数对加权的影响。
- **AI**：基于用户授权的画像、课程和规则摘要回答问题；可以在后台提取明确的学业偏好，自动更新的值可在设置中恢复。

## 目录

```text
.
├── README.md                 # 部署与评审入口
├── src/
│   ├── README.md             # 实现说明
│   ├── apps/web/             # React 前端
│   ├── packages/rules/       # 规则引擎
│   ├── packages/data/        # 示例内容数据
│   ├── backend/              # Go API
│   └── data/                 # 可导入的 demo 数据
└── product/
    ├── README.md             # PRD
    ├── user-flow.svg         # 用户流程图
    └── ui/                   # 界面截图
```

## 快速启动

### 1. 启动后端

需要 Go 1.26+。

```bash
cd src/backend
go run . import-competitions ../data/competitions
go run . import-academic ../data/academic/physics-pilot.json
HOST=127.0.0.1 PORT=8080 go run .
```

Windows PowerShell：

```powershell
cd src\backend
go run . import-competitions ..\data\competitions
go run . import-academic ..\data\academic\physics-pilot.json
$env:HOST='127.0.0.1'; $env:PORT='8080'; go run .
```

后端首次启动会创建 SQLite 数据库 `data/hustorbit.db`。开发环境不配置 `JWT_SECRET` 也能启动；正式部署必须设置至少 32 字节的随机值。冰岩连接需要额外的 `BINGYAN_ENCRYPTION_KEY`，不配置时课程同步不可用，其余功能仍可使用。

### 2. 启动前端

需要 Node.js 22+ 和 pnpm 12+。

```bash
cd src
pnpm install --frozen-lockfile
pnpm --filter @hustorbit/web dev
```

打开 `http://127.0.0.1:5173`。

如果后端端口不是 8080：

```bash
HUSTORBIT_API_TARGET=http://127.0.0.1:3002 pnpm --filter @hustorbit/web dev
```

### 3. 演示账号

注册任意昵称和密码即可。学业页的 demo 数据对应：

- 学院：物理学院
- 专业：物理学
- 入学年份：2026
- 目标届别：2027

不连接冰岩也能使用画像、比赛、收藏、备赛计划、成绩录入和加权推演。连接冰岩后才会出现课表、已修课程、课程搜索、评价和 1037wiki 资料。

## 环境变量

| 变量 | 用途 |
|---|---|
| `PORT` | 后端端口，默认 `8080` |
| `HOST` | 后端监听地址，默认空 |
| `DATABASE_PATH` | SQLite 路径，默认 `data/hustorbit.db` |
| `JWT_SECRET` | JWT 签名密钥，生产环境至少 32 字节 |
| `BINGYAN_ENCRYPTION_KEY` | 冰岩 Key 加密密钥，32 字节随机值的 Base64 |
| `HUSTORBIT_API_TARGET` | 前端开发代理目标，默认 `http://127.0.0.1:8080` |
| `VITE_API_BASE` | 前端 API 前缀，默认 `/api/v1` |
| `AI_CONFIG_PATH` | 可选，AI 配置文件路径；未配置时对话接口不可用 |

生成冰岩加密密钥：

```bash
openssl rand -base64 32
```

## 生产部署

1. 构建前端：

```bash
cd src
pnpm install --frozen-lockfile
pnpm --filter @hustorbit/web build
```

2. 启动后端，设置 `APP_ENV=production`、`JWT_SECRET`，按需设置 `BINGYAN_ENCRYPTION_KEY` 和 `AI_CONFIG_PATH`。

3. 用 Nginx/Caddy 托管 `src/apps/web/dist`，开启 SPA 回退，并把 `/api` 反代到后端。最小 Nginx 配置：

```nginx
location / {
  try_files $uri /index.html;
}

location /api/ {
  proxy_pass http://127.0.0.1:8080;
  proxy_set_header Host $host;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}
```

## 数据说明

- `src/data/competitions/` 收录 21 场有官方来源的赛事，导入后可在比赛页查看。
- `src/data/academic/physics-pilot.json` 是物理学院 2026 级培养方案和 2027 届学业口径样本。
- `src/data/academic/recommendation-policies.json` 是随仓推免口径。可在后端目录执行 `go run . import-academic ../data/academic/recommendation-policies.json` 单独更新政策数据。
- 首次初始化完整目录时，在后端目录执行 `go run . import-academic <hustorbit-data 路径>/data/academic/bundle.json`，替代快速启动中的试点方案导入。目录按学院、专业和入学年份匹配，有多个班型时可在学业页选择。[hustorbit-data](https://github.com/Terrified-of-Logic/hustorbit-data)

演示数据只用于功能展示，不代表学校官方最终结论。页面中的来源链接、页码和核验时间以原始文件为准。

## 当前范围

比赛、课程和学业工作区支持站内通知、跨账号组队和个人数据管理。运营后台提供目录审核发布、数据导入预览和回滚。注册后的账号可由维护人员授予运营或管理员角色。

```bash
cd src/backend
go run . set-role '<昵称>' operator
```

当前包包含赛事目录和物理学院样本。其他学院的培养方案可从独立数据仓库导入。官方来源通过人工核验和更新工具维护。详细联调步骤见 [验收记录](src/docs/qa/README.md)。

## 测试

```bash
cd src
pnpm --filter @hustorbit/rules test
pnpm --filter @hustorbit/web build

cd backend
go test ./...
```

## 参考与许可

- 视觉参考：Kandinsky 的《Circles in a Circle》（1923，公版作品）；项目中的界面为原创实现，不直接复制画作。
- 字体：Inter、JetBrains Mono，遵循 SIL Open Font License。
- 第三方依赖遵循各自仓库的许可证。
