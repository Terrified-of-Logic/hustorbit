# Playwright E2E（真实 Go 后端）

本目录是 Hustorbit 的端到端回归：**不使用 mock API**，每次运行时自动编译 `src/backend`、用临时 SQLite 导入 `src/data` 的竞赛与学业数据、写入种子账号，再启动两个真实后端与本地模型桩，用浏览器跑完整用户主链路。

## 运行

```bash
# 首次需要浏览器（本机已装系统 Chrome 时可跳过并改用 E2E_CHANNEL=chrome）
pnpm exec playwright install chromium

# 一条命令：构建前端产物 + 启动真实栈 + 运行全部 E2E
pnpm test:e2e

# 已经构建过 apps/web/dist 时可跳过构建
pnpm test:e2e:only

# 复用本机系统 Chrome（不下载 Playwright Chromium）
E2E_CHANNEL=chrome pnpm test:e2e:only
# Windows PowerShell：
# $env:E2E_CHANNEL='chrome'; pnpm test:e2e:only
```

结束后 Playwright 会终止所有临时进程并删除 `e2e/.tmp/run`（为空时连 `e2e/.tmp` 一并删除），日志会复制到 `test-results/e2e-logs/`；可用 `E2E_KEEP_ARTIFACTS=1` 保留临时数据库、日志与 stub 配置以便排查。

## 覆盖的链路

| 项目 | 测试栈 | 覆盖内容 |
| --- | --- | --- |
| `real-backend` | 前端 `15173` → 真实后端 `18080`（未配置模型） | 注册 → Onboarding → 手动录入「工程制图（一）」并保存 → 校验 UI 与 `/api/v1/courses/manual` → 星伴提问（真实返回 `503 AI_UNAVAILABLE`，界面显示「AI 服务尚未配置」且可继续输入）→ 退出登录 → 受保护页面跳回登录页 → 重新登录后课程仍在 |
| `real-backend` | 同上 | 用后端 CLI 创建的种子账号登录 → Onboarding → 工作区，刷新后会话保持 |
| `stub-model` | 前端 `15174` → 真实后端 `18081` → 本地模型桩 `18090` | 星伴流式回答（SSE 分片经 Go 后端转 ndjson）→ 模型上游失败（两次 503，后端自动重试一次）→ 界面显示「模型服务暂不可用」+「重试上一条」→ 重试成功 → 后端保存两轮问答并生成会话标题 |

## 端口与进程

| 角色 | 端口 | 说明 |
| --- | --- | --- |
| 前端（无模型栈） | `15173` | 托管 `apps/web/dist` 生产构建，`/api/*` 代理到 `18080` |
| 真实后端（无模型） | `18080` | 临时 SQLite；工作目录没有 `config/ai.local.json`，`/ai/chat` 返回 `503 AI_UNAVAILABLE` |
| 前端（stub 模型栈） | `15174` | 同一个静态服务器进程，`/api/*` 代理到 `18081` |
| 真实后端（stub 模型） | `18081` | 同一个二进制、另一份数据库副本；`AI_CONFIG_PATH` 指向 `e2e/.tmp/run/config/ai.stub.json` |
| 本地模型桩 | `18090` | 仅充当 OpenAI 兼容的模型上游，不是后端 API mock |

均避开开发端口 `5173` / `8080`。可用 `E2E_WEB_PORT`、`E2E_STUB_WEB_PORT`、`E2E_API_PORT`、`E2E_STUB_API_PORT`、`E2E_STUB_MODEL_PORT` 覆盖。

`e2e/support/stack.ts` 负责：构建 Go 二进制到 `e2e/.tmp/run/bin`（不改仓库内文件）、`import-competitions` / `import-academic`、`create-user` 种子账号、启动与健康检查、异常或结束时清理。若上次运行被强制终止，下次启动会依据 `e2e/.tmp/run/state.json` 清理残留进程。

## 数据与隔离

- 数据库为每次运行新建的 `e2e/.tmp/run/db/no-model.db`，stub 栈使用其副本 `stub-model.db`；导入源是仓库内 `src/data/`。
- 测试用户使用随机昵称注册，不依赖上一次运行的数据；种子账号为 `e2e_seed_student`（密码只在 `e2e/support/config.ts` 中，仅用于临时数据库）。
- 模型桩行为（`e2e/scripts/stub-model.mjs`）：
  - 普通提问：分片返回 SSE 文本，标记为「本地模型桩返回的流式回答」。
  - 提问包含「触发失败」：前两次请求返回 `503`（后端自动重试一次），第 3 次成功并返回「重试成功」。
  - 会话标题请求（system 提示含「标题生成器」）：返回非流式 JSON 标题，用于验证真实后端的标题生成路径。
  - 画像抽取请求（system 提示含「画像整理助手」）：返回合法的空结果，匹配后端默认开启的画像抽取授权。
  - `GET /__state` 暴露请求记录（`kind` 区分 `chat-stream` / `title` / `profile-extract`），测试据此断言 `stream: true`、失败次数与重试顺序。

## 失败后的排查

失败时自动保留：

- `test-results/`：截图、视频、trace（`pnpm exec playwright show-trace <trace.zip>`）与 `e2e-logs/`（Go 后端、模型桩、前端静态服务器、导入与构建日志）。
- `playwright-report/`：HTML 报告。

常见问题：

- `端口 15173… 已被占用`：停止占用进程，或用上面的 `E2E_*_PORT` 换端口。
- `找不到前端构建产物`：运行 `pnpm build`，或直接使用 `pnpm test:e2e`（会自动构建）。
- 无头浏览器缺失：`pnpm exec playwright install chromium`，或 `E2E_CHANNEL=chrome` 使用本机 Chrome。

## CI

`.github/workflows/ci.yml` 的 `e2e` job 使用 `ubuntu-latest`，安装 Node 24、pnpm 12.6.0、Go（版本取自 `src/backend/go.mod`）与 Playwright Chromium，执行 `pnpm test:e2e`（构建前端 + 真实后端栈），失败时上传 `playwright-report/` 与 `test-results/`。`verify` job 不受影响。

## 已知行为

- 桌面端从侧栏账号菜单「退出登录」后，当前版本会落到 `/auth`（`AppShell` 的 `navigate('/')` 与落地页对已登录用户的 `/app` 重定向存在竞态），而不是营销页。退出登录的断言只要求：本地 token 被清除、离开 `/app/*`，之后访问 `/` 能看到公开营销页；无论落到 `/` 或 `/auth` 都算通过。
- 该套件依赖 `apps/web/dist` 生产构建（验证真实产物与 API 代理），不启动 Vite 开发服务器，因此不会注册 Service Worker 或依赖 HMR。
