# 后端 API 契约调整分析

- 日期：2026-12-10
- 状态：提案
- 范围：大学生涯分析改版所需的新接口、现有接口扩展，以及改版后暂时不再被前端消费的接口
- 原则：后端只返回数据和规则配置，推荐、学期汇总、加分汇总仍在 `packages/rules` 计算

## 1. 结论

课程、成绩、培养方案、计划、竞赛目录这几块，现有后端数据基本够用。

真正缺的是三个领域：

1. **参赛履历**：用户打过哪场、什么角色、得了什么奖
2. **课外学分记录**：劳动、军事、社会实践这些是否完成
3. **保研加分口径**：奖励分权重、上限、奖项对应分数

其中参赛履历是前置依赖。没有它，“我的比赛”“机会缺口”“保研加分”“首页生涯轨迹”都做不了。

## 2. 新增 API：参赛履历

### 2.1 路径

不要用 `/competitions/participations`，会和现有 `/competitions/:id` 冲突。使用独立资源：

```text
GET    /api/v1/competition-records
GET    /api/v1/competition-records/:id
POST   /api/v1/competition-records
PUT    /api/v1/competition-records/:id
DELETE /api/v1/competition-records/:id
```

全部使用 `Authorization: Bearer <Hustorbit JWT>`，按当前账号隔离。

### 2.2 数据字段

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 返回 | 记录 ID |
| `competitionId` | string | 是 | 赛事家族 ID，例如 `national-collegiate-life-sciences` |
| `editionId` | string | 是 | 届次 ID，例如 `culsc-2027` |
| `competitionName` | string | 返回 | 保存时的赛事名称快照 |
| `editionYear` | number | 返回 | 届次年份 |
| `status` | enum | 是 | `participated` / `awarded` / `withdrawn` |
| `awardLevel` | string | 获奖时必填 | 奖项，例如 `国家级二等奖` |
| `role` | string | 否 | `个人`、`队长`、`队员` 等 |
| `memberOrder` | string | 否 | 队内顺序或规则要求 |
| `teamName` | string | 否 | 队伍名称 |
| `certificateUrl` | string | 否 | 证书或证明链接，只接受 HTTP(S) |
| `note` | string | 否 | 备注 |
| `createdAt` | string | 返回 | ISO 时间 |
| `updatedAt` | string | 返回 | ISO 时间 |

不存 `recognitionStatus`。认定结果由前端拿赛事认定规则和奖项现算，避免政策变更后历史记录过期。

### 2.3 创建请求

```json
{
  "competitionId": "national-collegiate-life-sciences",
  "editionId": "culsc-2027",
  "status": "awarded",
  "awardLevel": "国家级二等奖",
  "role": "队长",
  "memberOrder": "前 4 位",
  "teamName": "华科生命一队",
  "certificateUrl": "https://example.com/cert.pdf",
  "note": ""
}
```

服务端校验：

- `editionId` 存在，且属于 `competitionId`
- `status=awarded` 时 `awardLevel` 不能为空
- `certificateUrl` 只接受 HTTP(S)
- 字符串长度限制：奖项 100、角色 30、队名 100、备注 500
- 同一用户、同一 `editionId` 默认只保留一条记录；重复提交返回 `409 COMPETITION_RECORD_EXISTS`

### 2.4 列表响应

```json
{
  "items": [
    {
      "id": "rec_01JCV",
      "competitionId": "national-collegiate-life-sciences",
      "editionId": "culsc-2027",
      "competitionName": "全国大学生生命科学竞赛",
      "editionYear": 2027,
      "status": "awarded",
      "awardLevel": "国家级二等奖",
      "role": "队长",
      "memberOrder": "前 4 位",
      "teamName": "华科生命一队",
      "certificateUrl": "https://example.com/cert.pdf",
      "note": "",
      "createdAt": "2026-12-10T18:00:00+08:00",
      "updatedAt": "2026-12-10T18:00:00+08:00"
    }
  ]
}
```

支持查询：

```text
?competitionId=
?year=
?status=
```

参赛记录量小，先不做游标分页。

### 2.5 错误

| 状态 | 错误码 | 说明 |
|---|---|---|
| 400 | `VALIDATION_FAILED` | 字段不合法 |
| 401 | `AUTH_REQUIRED` | 未登录 |
| 404 | `NOT_FOUND` | 记录或届次不存在 |
| 409 | `COMPETITION_RECORD_EXISTS` | 同一届次已有记录 |
| 409 | `COMPETITION_RECORD_CONFLICT` | 并发更新冲突 |

## 3. 新增 API：课外学分记录

### 3.1 为什么不能只靠培养方案

培养方案能给出“应修 10 学分必修 + 4 学分选修”，但不能知道学生是否完成劳动教育、军事训练、社会实践。

这些需要学生确认，并保留证据或备注。

### 3.2 路径

```text
GET /api/v1/academic/extracurricular
PUT /api/v1/academic/extracurricular/:key
```

`key` 由培养方案里的课外要求生成，例如 `labor-education`、`military-training`。

### 3.3 查询响应

返回培养方案要求和学生记录，不返回“结论汇总”：

```json
{
  "requirements": [
    {
      "key": "labor-education",
      "name": "劳动教育",
      "requiredCredits": 2,
      "type": "required",
      "source": "curriculum"
    },
    {
      "key": "extracurricular-elective",
      "name": "课外选修",
      "requiredCredits": 4,
      "type": "elective",
      "source": "curriculum"
    }
  ],
  "records": [
    {
      "key": "labor-education",
      "status": "completed",
      "evidence": "2026 年暑期社会实践",
      "note": "",
      "confirmedAt": "2026-12-10T18:00:00+08:00"
    }
  ]
}
```

### 3.4 更新请求

```json
{
  "status": "completed",
  "evidence": "2026 年暑期社会实践",
  "note": ""
}
```

`status` 枚举：

- `not_started`
- `in_progress`
- `completed`

校验：

- `key` 必须在当前培养方案的课外要求里
- `status=completed` 时 `evidence` 至少 2 个字符
- `evidence`、`note` 长度上限 500
- 只能修改当前账号的记录

汇总由前端 `packages/rules` 计算，后端不返回“已完成 6 学分”这种结论。

## 4. 现有接口扩展：保研加分

不新增 `/academic/bonus`。扩展现有：

```text
GET /api/v1/academic/policies?college=&cohort=
```

在 `Policy` 上增加：

```json
{
  "bonus": {
    "weight": 0.1,
    "cap": 10,
    "formula": "weighted + bonus * 0.1",
    "status": "verified",
    "sourceUrl": "https://phys.hust.edu.cn/info/1069/10025.htm"
  },
  "coverage": "verified"
}
```

字段：

| 字段 | 类型 | 说明 |
|---|---|---|
| `weight` | number | 奖励分进入综合成绩的权重，例如 0.1 |
| `cap` | number | 奖励分上限 |
| `formula` | string | 展示给用户的公式，不参与计算 |
| `status` | enum | `verified` / `partial` / `unverified` |
| `sourceUrl` | string | 官方来源 |
| `coverage` | enum | 学院政策覆盖状态 |

没有核实政策时返回：

```json
{
  "bonus": null,
  "coverage": "unverified"
}
```

奖项对应的具体分数继续用现有：

```text
GET /api/v1/competitions/:id/recognitions?college=&cohort=&major=
```

不把“某个学生的加分结果”存到后端。  
前端用“参赛记录 + 认定规则 + 政策权重”计算。

## 5. 现有接口扩展：`/courses` 增加考试条目

冰岩课表里已经有 `[考试]xxxx` 条目，不需要新增考试表，也不允许手动设置考试日期。

这些条目不是课程，后端必须在聚合时分类：

- `[考试]` 开头的条目从 `schedule` 剔除
- 不写入课程索引、学分候选和成绩匹配
- 在 `/courses` 响应的 `exams[]` 里单独返回
- 只有当前学期有 `[考试]` 条目时才返回

### 5.1 响应

```json
{
  "binding": {},
  "term": { "id": "20261", "name": "2026-2027(秋)", "weeks": 20, "current": true },
  "schedule": [],
  "completed": [],
  "exams": [
    {
      "id": "by-c24f88690c6a",
      "name": "军事理论",
      "term": "20261",
      "lessons": [
        {
          "weekday": 7,
          "weeks": [15],
          "startPeriod": 5,
          "endPeriod": 7,
          "location": "未公开考场"
        }
      ]
    }
  ]
}
```

### 5.2 分类规则

- `strings.HasPrefix(strings.TrimSpace(name), "[考试]")` 判定为考试
- 名称去掉 `[考试]` 前缀后返回
- 保留原 ID，便于前端 key
- 保留 `weekday`、`weeks`、`startPeriod`、`endPeriod`、`location`
- 没有 lessons 的考试条目不返回
- `exams` 不参与 `schedule` 数量、课程列表、学分候选和加权

### 5.3 前端显示

- 只有 `term.current === true` 时显示
- 日期由 `term.startDate + (week-1)*7 + weekday-1` 推算
- 只显示今天及以后的考试，已过考试次日移除
- 今天显示“今天”，未来显示“剩 X 天”
- 没有 `[考试]` 条目的课程不显示考试，也不提供手动设置
- 冰岩没有独立开考时刻字段；前端按学校冬/夏令时固定作息表和节次换算开考时刻，并同时显示节次，例如“第 5–7 节”

倒计时由前端按北京时间自然日计算，不在后端算。考试不进入历史成绩、培养方案或保研计算。

## 6. 暂不需要的新接口

这些先不要加，避免后端替前端算结论：

- `/academic/semesters`：`grades.term` 足够，前端聚合
- `/academic/transcript`：现有 `/grades` 和 `/courses` 足够
- `/competitions/opportunities`：前端用赛事目录和参赛记录做差集
- `/home` 或 `/home/diagnosis`：前端组合，先不做聚合接口
- `/academic/credit-audit`：培养方案和课程匹配在前端规则层做

等前端版本稳定、移动端也需要同一套结果时，再考虑后端聚合。

## 7. 改版后暂时不再被消费的接口

先标 `deprecated`，加一条访问日志，至少保留一个版本再删。不要直接删。

| 接口 | 当前消费方 | 改版后 | 建议 |
|---|---|---|---|
| `GET /api/v1/bingyan/hot/posts` | 首页校园热点 | 首页移除热点 | 废弃后删除 |
| `GET /api/v1/bingyan/hot/search` | 首页校园热点搜索 | 同上 | 废弃后删除 |
| `GET /api/v1/bingyan/schedule/days` | 当前无前端消费 | 课表视图移除 | 直接删除 |
| `GET /api/v1/bingyan/schedule/terms` | 课程页周次选择 | 课表移除后前端不再调用；`/courses` 内部仍会用到冰岩 `terms` | 删除公共代理，保留内部调用 |
| `GET /api/v1/bingyan/schedule/terms/:termId` | 当前无直接消费 | 同上 | 删除公共代理 |
| `GET /api/v1/bingyan/me` | 当前无前端消费 | 连接状态从 `/me` 读 | 可删除，或留作调试 |
| `GET /api/v1/bingyan/courses/completed` | 当前无直接消费，`/courses` 内部使用 | 保留内部能力 | 删除公共代理，保留 service |
| `GET /api/v1/bingyan/wiki/search` | 当前无直接消费，资料接口内部使用 | 保留资料能力 | 删除公共代理，保留 service |
| `GET /api/v1/bingyan/wiki/pages/:pageId` | 同上 | 同上 | 同上 |
| `GET /api/v1/content/curricula/{college}` | 当前无前端消费 | 不进入新主流程 | 暂留或删除 |
| `GET /api/v1/content/policies/{college}` | 当前无前端消费 | 不进入新主流程 | 暂留或删除 |
| `GET /api/v1/competitions` | 当前无前端消费 | 公开页仍走 `/content/competitions` | 废弃 |
| `GET /api/v1/competitions/:id` | 当前无前端消费 | 详情走 `/content/competitions/:id` | 废弃 |
| `GET /api/v1/academic/policies/general` | 当前无前端消费 | 前端已有通用口径兜底 | 废弃或接入 |
| `POST /api/v1/auth/logout` | 当前无前端调用 | 退出只清本地 token | 要么前端补调用，要么删除 |
| `GET /api/v1/auth/me` | 当前无前端调用 | 旧兼容接口 | 删除 |
| `GET /api/v1/me/profile` | 当前无前端调用 | 旧兼容接口 | 删除 |
| `PUT /api/v1/me/profile` | 当前无前端调用 | 旧兼容接口 | 删除 |

### 注意

- `bingyan` 的 `/schedule/terms`、`/courses/completed`、`/wiki/*` 即使前端不直接调用，后端 `/courses` 和 `/courses/:id/materials` 仍然在内部使用。不要误删 service。
- 删除公共代理前先确认真实访问日志；这些路径可能被旧版本前端或调试脚本使用。
- `auth/logout` 目前是安全缺口：前端只清本地 token，服务端 JWT 仍有效。要么补前端调用，要么明确接受“退出只清本地”。

## 8. 数据迁移

### 新表

```text
competition_records
- id
- user_id
- competition_id
- edition_id
- competition_name
- edition_year
- status
- award_level
- role
- member_order
- team_name
- certificate_url
- note
- created_at
- updated_at
```

```text
extracurricular_records
- id
- user_id
- requirement_key
- status
- evidence
- note
- confirmed_at
- updated_at
```

### 现有表

- `grades` 不需要改，`term` 已经能支持学期账本
- `competitions` 不需要改，只补 `edition_year` 等已有字段的导入
- `academic_policies` 需要补 `bonus` 相关字段，或单独建 `policy_bonus` 表
- `users` 不需要改

## 9. 实施顺序

1. `competition_records` 表和 CRUD
2. 比赛页“我的比赛”
3. `academic_policies` 补 bonus 字段
4. 学业页保研加分
5. `extracurricular_records` 和课外清单
6. `[考试]` 条目分类和本学期倒计时
7. 旧接口标 deprecated，观察一个版本后删除

## 10. 验收

- 新增参赛记录后，比赛页能显示“我的比赛”
- 学业页能用参赛记录和认定规则算出加分
- 课外学分能显示“已完成/进行中/未开始”
- 本学期课程能显示考试时间和剩余天数，其他学期不显示
- 没有政策数据的学院显示“待核实”，不显示假加分
- 旧接口删除前有访问日志，不出现前端 404
