# Hustorbit 实现说明

[部署指南](../README.md) · [产品需求与验收](../product/README.md) · [数据说明](data/README.md) · [OpenAPI 核心接口](../docs/openapi.yaml)

Hustorbit 使用 pnpm 工作区组织 React 前端与共享规则包，Go 服务提供 JSON API，SQLite 保存内容目录和账号数据。前端在仓库根目录的 `apps/`、`packages/`，后端源码和导入数据在 `src/`。运行提交版无需拼接其他仓库。

前端使用 TanStack Query 管理服务端数据；登录/注册、画像/账号、课程编辑与组队表单使用 React Hook Form + Zod resolver；支持 PWA 安装与离线静态资源缓存（API 不进入 Service Worker 缓存）。

## 代码入口

| 路径 | 职责 |
| --- | --- |
| [apps/web/src/App.tsx](../apps/web/src/App.tsx) | React 19、React Router 页面路由，区分公开页、登录和资料填写状态 |
| [apps/web/src/app](../apps/web/src/app/) | 会话恢复、请求封装、课程与竞赛数据、学业计算上下文 |
| [apps/web/src/modules](../apps/web/src/modules/) | 比赛、组队、课程、学业页面。首页、账号和星伴入口位于 [pages](../apps/web/src/pages/) |
| [packages/rules](../packages/rules/src/) | 纯 TypeScript 函数，计算加权、目标均分、学分进度和复习优先级，整理赛事展示数据 |
| [packages/data](../packages/data/src/) | 前端选项与示例内容。实际赛事目录由服务端提供 |
| [backend/main.go](backend/main.go) | 解析导入和账号管理命令，启动 HTTP 服务、通知与偏好提取任务 |
| [backend/internal/server](backend/internal/server/) | Gin 路由、访问控制、输入校验、业务接口和外部服务调用 |
| [backend/internal/store](backend/internal/store/) | SQLite 迁移、事务、账号隔离和版本检查 |
| [data](data/) | 赛事 JSON、培养方案与推免政策样本 |

## 请求与数据流

```mermaid
flowchart LR
    UI["浏览器 · React"] <-->|"页面计算"| Rules["TypeScript 规则包"]
    UI -->|"/api/v1"| Proxy["Vite 或 Nginx"]
    Proxy --> API["Go / Gin"]
    API <-->|"读写"| DB[("SQLite")]
    JSON["src/data"] --> CLI["导入命令"]
    CLI --> DB
    API --> Rank["赛事推荐与资格判断"]
    API -->|"已绑定"| BY["冰岩开放平台"]
    API -->|"按授权提供工具"| Agent["星伴 Agent"]
    Agent --> Model["模型服务"]
```

前端通过 [api.ts](../apps/web/src/app/api.ts) 统一发送请求，默认前缀为 `/api/v1`。下文接口均省略此前缀。完整路由从 [server.go](backend/internal/server/server.go) 及其注册函数查阅，OpenAPI 文件只覆盖部分接口。

### 登录与工作区

1. 访客通过 `GET /content/competitions` 浏览已发布赛事。注册或登录后，服务端签发有效期 7 天的 JWT。
2. [backend-session.ts](../apps/web/src/app/backend-session.ts) 将令牌保存在 `localStorage` 的 `hustorbit.token` 中，通过 `Authorization: Bearer …` 访问账号接口。刷新时调用 `GET /me` 恢复账号、画像、角色、冰岩连接状态与 AI 授权。
3. 缺少画像时，路由转到 `/onboarding`。保存 `PUT /profile` 时后端按入学年重新计算年级，校验画像版本。遇到 `409 PROFILE_CHANGED` 时应重新读取最新值。
4. [运营接口](backend/internal/server/catalog_admin.go) 在服务端检查角色。内容维护人员可审核比赛线索、编辑目录草稿和查看审计记录。

### 比赛推荐、计划与组队

[推荐逻辑](backend/internal/recommend/recommend.go) 将「数模」和「数学建模」等同义词归一，结合年级、兴趣、组队方式、可投入时间和认定信息计算匹配度。明确不满足的资格条件会影响推荐，缺失信息列为待核实项。首页和比赛列表共用该逻辑。

- [前端适配层](../apps/web/src/app/competition-data.ts) 读取 `eligible`、`fit`、`reason` 和 `unknowns`。公开浏览或未返回个性化结果时不补造分数。页面按学年、报名状态等条件筛选展示。
- 「加入计划」通过 `POST /favorites/competitions/:id` 关联账号和赛事。`GET /plans/:competitionId` 返回官方节点和个人任务。提交任务时附带版本号，若返回 `409 PLAN_CHANGED`，重新核对节点和任务后再保存。
- [组队接口](backend/internal/server/teams.go) 在 `/teams` 下处理招募、入队申请、成员关系与团队任务。[参加过的比赛](../apps/web/src/app/participated.ts) 中手填的参赛快照、获奖和加分记录按账号保存在本机浏览器，与服务端计划分开存储。

### 课程同步与资料匹配

- 手动录入时，[store.tsx](../apps/web/src/app/store.tsx) 将未出分课程送到 `POST /courses/manual`，已有成绩的记录送到 `POST /grades`。后端也提供 [CSV 预览和提交接口](backend/internal/server/grade_import.go)，当前课程页采用手动录入。
- `POST /bingyan/connect` 接收用户的冰岩 Key。[冰岩服务](backend/internal/bingyan/service.go) 使用 AES-256-GCM 加密保存 Key，按绑定和请求缓存上游响应。上游限流或暂不可用时，可返回已有缓存和提示。已修列表不提供可直接用于加权的成绩。
- [课程资料检索](backend/internal/server/course_resources.go) 逐步剥离括号和版本后缀。例如「微积分（B）」可用「微积分」查询，再按分类、别名、标签和标题筛选排序。该匹配用于发现资料，培养方案归属由独立逻辑核对。

### 学业计算

[学业数据层](../apps/web/src/app/academic-data.tsx) 根据学院、专业和入学年查询 `/curricula`，按学院和目标毕业届别查询 `/academic/policies`。课程优先按代码匹配，再尝试名称和唯一候选。政策优先使用当届已发布版本，旧版仅在 `referenceThrough` 覆盖目标届别时可供参考。没有适用条款则使用通用估算。

| 函数 | 计算约定 |
| --- | --- |
| `weightedScore` | 对计入范围内、已出分且学分有效的已修课程，计算 `Σ(成绩 × 学分) ÷ Σ学分`。分母为零时返回 `null` |
| `whatIf` | 在已出分基线上加入指定在修课的预估分。页面默认预估为 85 分，函数只计算传入的课程分数 |
| `requiredAverage` | 计算 `(目标加权 × 总计入学分 − 已出分课程的 Σ(成绩 × 学分)) ÷ 计入的在修学分`。无在修学分时返回空值，所需均分超过 100 时标记不可达 |
| `curriculumProgress` | 分类累计已获和在修学分，按各类要求封顶。按学期推断的已修记录可以贡献进度，缺失分数不进入实际加权 |
| `courseLeverage`、`reviewPriority` | 分别计算单科提高 10 分对总加权的影响，以及结合学分、提分空间和风险的复习顺序 |

计算代码见 [academic.ts](../packages/rules/src/academic.ts) 和 [courses.ts](../packages/rules/src/courses.ts)。命名推演通过 `/scenarios` 保存，课程预估与正式成绩分开处理。可用[两门课的验收示例](../product/README.md#加权推演示例)复核结果。

### 星伴与授权

`POST /ai/chat` 由 [Go Agent](backend/internal/agent/opencode.go) 请求模型。模型密钥由后端加载。未配置模型时返回 `503 AI_UNAVAILABLE`。
星伴调用 `POST /ai/chat` 时发送 `Accept: application/x-ndjson`。浏览器按行读取 JSON，收到 `delta` 时追加正文，收到 `reset` 时清空当前临时回答。只有 `done.result` 包含最终回答和来源、草稿等信息。若收到 `error` 或连接提前关闭，可重试当前问题。反向代理应关闭该接口的响应缓冲。

1. [工具注册](backend/internal/server/ai_tools.go) 提供公开赛事和政策查询，并按个性化开关及摘要授权添加个人工具。新账号默认共享画像摘要，课程、成绩和课表摘要默认关闭。`get_course_summary` 合并手动课程与冰岩课程；未连接冰岩时仍返回手动课程，但不包含课表和考试日期。
2. [学业工具](backend/internal/server/ai_planning.go) 复用学业页的计算结果。读取加权需要个性化与成绩授权，读取在修课还需课程授权，读取目标还需画像授权。服务端会移除未授权的字段。
3. [草稿组件](../apps/web/src/components/AgentDrafts.tsx) 在学生确认后才调用 `POST /scenarios` 或 `POST /plans/:id/tasks`。学业数据或授权变化时，旧推演草稿需要重新生成。
4. [偏好提取](backend/internal/store/profile_extraction.go) 独立于草稿保存。开启自动应用后，明确且无冲突的偏好可以直接生效。手动值、已确认值与有歧义的内容受保护，学生可以处理建议或恢复偏好。

## 数据导入与验证

[数据库初始化](backend/internal/store/store.go) 自动应用内嵌的 [SQL 迁移](backend/internal/store/migrations/)。两个导入命令与 HTTP 服务读取相同的 [运行配置](backend/internal/config/config.go)。建议先预览变更，尤其要检查同 ID 的政策是否会被替换。

```bash
# 从仓库根目录执行
cd src/backend
go run . import-competitions --dry-run ../data/competitions
go run . import-academic --dry-run ../data/academic/physics-pilot.json
go run . import-academic --dry-run ../data/academic/majors-pilot.json
```

竞赛预览会与指定数据库比较，学业预览只验证文件结构和内容。正式导入与服务启动见[部署指南](../README.md#本地部署)。

## 开发检查

安装依赖后，在仓库根目录执行以下命令。

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
(cd src/backend && go test ./... && go vet ./...)
```

`pnpm test` 运行 [TypeScript 规则测试](../packages/rules/tests/) 和 Web 单元测试；`pnpm test:e2e` 会构建前端、编译真实 Go 后端并跑 Playwright 回归（见 [e2e/README.md](../e2e/README.md)）。Go 测试覆盖接口、导入、存储和授权等行为。真实冰岩账号和模型服务需要额外配置，验收步骤见[产品清单](../product/README.md#验收清单)。
