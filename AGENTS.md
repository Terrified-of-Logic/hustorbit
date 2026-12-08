# Hustorbit 前端约定

## 仓库

pnpm workspace：

- `apps/web`：Vite 8 + React 19 + TypeScript 7 + Tailwind 4 + shadcn/ui（Nova）+ framer-motion
- `packages/rules`：规则引擎，纯函数 + vitest，28 个测试
- `packages/data`：示例数据（竞赛、培养方案、推免细则、模拟课表）

命令（都在根目录跑）：

- `pnpm --filter @hustorbit/web build`：类型检查加构建，改完前端必须跑通
- `pnpm --filter @hustorbit/rules test`：规则引擎测试
- `pnpm --filter @hustorbit/web dev`：开发服务器，端口 5173

## 目录

```
apps/web/src/
  app/          store.tsx（账号、画像、冰岩、计划、状态模拟、数据）、chat-context.ts、storage.ts
  components/   AppShell、ChatPanel、common.tsx、ui/（shadcn）
  pages/        Landing、Auth、Onboarding、Account
  modules/      competitions、courses、academic、teams
```

每个模块只改自己的目录。`app/`、`components/`、`pages/`、`packages/` 没有明确要求不要动。

## 数据和规则

只读，用就 import，不要在 UI 里重算。

- `@hustorbit/rules`
  - `rankCompetitions(profile, competitions, policy, { today })` → `RankedCompetition[]`，带 `status`、`score`、`whyYou`、`whyNow`、`recognition`、`daysToDeadline`、`daysToOpen`、`eligible`
  - `buildPrepTimeline(competition, today)` → `PrepNode[]`
  - `weightedScore` / `whatIf` / `requiredAverage` / `curriculumProgress` / `suggestedCourses` / `currentSemester`
  - `courseLeverage` / `reviewPriority` / `estimateScore`
- `@hustorbit/data`：`loadPolicy(college)`、`loadCurriculum(college)`、`COLLEGES`、`GRADES`、`INTERESTS`
- `@/app/store` 的 hooks
  - `useApp()`：账号和全部动作
  - `useProfile()`：`profile`、`saveProfile`；工作区里一定有画像
  - `useSettings()`：目标加权 `target`、`setTarget`
  - `useBingyan()`：`status`、`keyMasked`、`updatedAt`、`bingyanCourses`、`manualCourses`、`courses`、`connect`、`disconnect`、`addManualCourse`、`removeManualCourse`、`setDifficulty`
  - `usePlan()`：`ids`、`has`、`toggle`、`isChecked`、`toggleNode`
  - `useData()`：`today`、`loading`、`error`、`competitions`、`crawledAt`、`reload`
  - `useQa()`：`offline`、`partialData`
- `@/lib/format`：`shortDate`、`score`、`signed`、`dateTime`

## 设计规则

设计系统是 shadcn/ui Nova 加 Tailwind v4 token（`src/index.css`），不要另起一套。

- 只用 `@/components/ui/*` 和 `@/components/common` 里的东西，不新增组件库，不新增依赖。
- 配色：品牌蓝主轴（`brand #007cff`），直角体系（radius 0），无阴影。粉彩做面（`*-soft`），高饱和只做点和线，彩色面积不超过 5%。灰阶和粉彩取自 Kimi 品牌手册。
- 语义色：比赛 `competition`（蓝）、课程 `course`（绿）、学业 `academic`（紫）、组队 `team`（红）。图形用 `text-competition` / `text-course` / `text-academic`；小字用对应的 `*-ink`（`text-competition-ink` 等）；底色块用 `*-soft`。形状跟着语义走：比赛三角、课程方、学业圆（`<AccentGlyph>`）。
- 状态色用 token：`text-success-ink`、`bg-warning-soft`、`text-destructive`。不要写死 `text-emerald-700`、`text-amber-700` 这类 Tailwind 色。
- 星轨：`<StarTrailField>` 是 SVG 同心圆弧，绕极点慢转（300 秒一圈），reduced motion 下停住。只放在工作区顶部 `<ProfileBand>`、落地页首屏和结尾、登录品牌面板。深色底统一用 `bg-night`（`#002f5b`），带内最小中文字号 14px，文字不超过 40 字。
- 页面骨架：`<PageHeader>` 开头；内容用 `<SectionCard>`（可传 `accent`）；0 到 100 的分用 `<ScoreRing>`；指标用 `<Metric>`；空态用 `<EmptyState>`；降级和错误用 `<StateBanner kind="info|warning|error">`。
- 间距走 8px 节奏；卡片不嵌套卡片；一个工作区只有一个最强的主行动。
- 动效只用淡入上移、hover 抬升和星轨慢转，尊重 reduced motion。不做 3D、WebGL、粒子。
- 文案用中文，不写 emoji，不写"敬请期待"。示例数据要带 `<SampleTag />` 或"示例"字样。竞赛数据旁边必须带 `<DataFreshness>`。
- 状态要齐：加载、空、错误、禁用、降级（429 快照、401 失效、断网）。
- 375px 下不横向溢出；表格在窄屏转卡片或横向滚动，并保留主操作。

## 验收

- `pnpm --filter @hustorbit/web build` 通过。
- 1707px 宽排版正常，375px 不溢出。
