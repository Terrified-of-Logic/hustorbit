# 实现说明

## 技术栈

- 前端：React 19、Vite 8、TypeScript 7、Tailwind CSS 4、shadcn/ui、TanStack Query、React Hook Form；动效使用 CSS
- 规则引擎：纯 TypeScript，`packages/rules`
- 后端：Go、Gin、SQLite
- AI：Go Agent 调用服务端配置的模型，前端只带 Hustorbit JWT
- 内容数据：竞赛、培养方案、推免口径以 JSON 导入，前端不重复实现规则
- 工程：Vitest + Testing Library、Biome、`go test` / `go vet`、GitHub Actions

## 目录

```text
src/
├── apps/web/
│   ├── src/app/          # 会话、API、数据资源、画像候选
│   ├── src/components/   # AppShell、页面骨架、品牌与星轨组件
│   ├── src/pages/        # 落地页、登录、画像、首页、账号
│   ├── src/modules/      # 比赛、课程、学业、组队
│   └── src/lib/          # 格式化工具
├── packages/rules/       # 推荐、资格、加权、推演、进度、复习优先级
├── packages/data/        # 学院、示例竞赛、示例课程、示例政策
├── backend/              # Go API、鉴权、冰岩透传、AI、数据导入
└── data/                 # 可导入的竞赛目录与学业演示样本
```

## 架构

```text
浏览器
  ├── React 页面
  ├── packages/rules（本地计算）
  └── /api/v1
        └── Go 后端
              ├── 账号 / 画像 / 收藏 / 计划 / 成绩 / 场景
              ├── 冰岩开放平台透传 + 缓存
              ├── 内容数据只读托管
              └── AI Agent + 画像候选
```

关键边界：

- 比赛排序、资格判定和推荐理由只在后端 `internal/recommend` 实现一次，首页、列表和详情共用；前端不再重复打分。
- `packages/rules` 负责加权、推演、进度和复习优先级，以及整理服务端给出的比赛结果。
- 冰岩接口是透传层，原样保留上游 snake_case；Hustorbit 自己的接口统一 camelCase。
- 内容数据由 `backend` 的导入命令写入 SQLite。`src/data` 包含可导入的竞赛目录与学业演示样本。

## 主要实现

### 规则引擎

`packages/rules` 负责：

- `presentCompetition` / `competitionStatus` / `buildPrepTimeline`：整理服务端给出的资格、合适度、理由和倒计时，并倒推备战节点。排序本身由后端 `internal/recommend` 统一计算。
- `weightedScore` / `whatIf` / `requiredAverage`：加权、推演、目标反推。
- `estimateScore`：按在修课程学分和复习时长估算提分收益。
- `curriculumProgress`：按培养方案类别汇总已修、在修、缺口。
- `reviewPriority` / `courseLeverage`：复习优先级和单科提分影响。
- `matchCurriculum` / `policyRecords` / `curriculumRecords` / `inferredCurriculumCourses`：培养方案匹配、口径筛选与缺失课程推断，隐藏课程统一走 `/course-dismissals`。
- `exams.ts`：按学校官方冬/夏令时节次表换算开考时刻；复习规划在冰岩本学期接管时只保留有考试且未开考的课程，24 小时内显示小时/分钟倒计时，超过 24 小时只显示天数。

规则引擎有独立测试，不依赖 React 或网络。

### 前端

- 登录态存 `localStorage` 的 `hustorbit.token`，启动时用 `GET /me` 恢复。
- API 请求集中在 `apps/web/src/app/api.ts`，错误统一映射成中文提示。
- 服务端数据用 TanStack Query 缓存，按路由挂载 Provider；写操作后按资源失效缓存。
- 登录/注册、画像/账号、课程编辑与组队表单使用 React Hook Form + Zod resolver；Bingyan Key、场景/计划/线索/运营等小表单仍是受控表单。
- 页面使用 `PageHeader`、`SectionCard`、`StateBanner`、`EmptyState` 等骨架组件。
- 落地页首屏是 Three.js 星轨场景；工作区保持暖纸表面，不铺暗色。
- `prefers-reduced-motion` 下关闭持续动画。
- 支持 PWA 安装与离线静态资源缓存；API 不进入 Service Worker 缓存。

### 后端

- `POST /auth/register`、`POST /auth/login` 签发 7 天 JWT。
- 画像、收藏、备赛任务、成绩、推演场景、AI 授权均按账号隔离。
- 冰岩 Key 用 AES-256-GCM 加密存储；透传层做缓存、限流和失效处理。
- 内容导入：

```bash
cd backend
go run . import-competitions ../data/competitions
go run . import-academic ../data/academic/physics-pilot.json
```

- 星伴可以按用户授权查询学业页的加权和学分缺口、做指定在修课的分数推演，以及查询原文支持的竞赛认定。备赛草稿使用已核验的官方节点。推演和备赛草稿在对话中确认后保存。
- `get_course_summary` 合并手动课程与冰岩课程；未连接冰岩时仍会返回手动课程。AI 未连接时不纳入考试日期；缺少课表时提示数据缺失。
- AI 未配置时，`/ai/chat` 返回 503；其余功能不受影响。

星伴调用 `POST /ai/chat` 时发送 `Accept: application/x-ndjson`。浏览器按行读取 JSON，收到 `delta` 时追加正文，收到 `reset` 时清空当前临时回答。只有 `done.result` 包含最终回答和来源、草稿等信息。若收到 `error` 或连接提前关闭，可重试当前问题。反向代理应关闭该接口的响应缓冲。

## 本地命令

```bash
pnpm install --frozen-lockfile
pnpm --filter @hustorbit/web dev
pnpm --filter @hustorbit/web build
pnpm --filter @hustorbit/rules test
pnpm test
pnpm typecheck
pnpm lint
pnpm check:bundle
pnpm test:e2e
```

```bash
cd src/backend
go test ./...
go vet ./...
```

## 已知限制

- 随包数据包含 201 条赛事记录及学业演示样本。数据版本和覆盖范围见 [随仓数据说明](data/README.md)。
- 冰岩连接依赖用户自己的 API Key；未连接时课表、已修、课程搜索和评价不可用。
- 成绩必须手动录入或 CSV 导入；上游没有成绩字段。
- 线上部署在子路径 `/hustorbit/`，当前地址与发版步骤见根目录 [README](README.md)。

联调与产品验收见[产品说明](https://github.com/Terrified-of-Logic/hustorbit/blob/main/product/README.md)，接口见 [OpenAPI](docs/openapi.yaml)。
