# 随仓数据说明

[部署指南](../../README.md) · [实现说明](../README.md) · [产品验收示例](../../product/README.md#加权推演示例)

本目录保存可重复导入的 JSON 文件。运行时数据由 Go 服务写入 `DATABASE_PATH` 指向的 SQLite 数据库。直接修改 JSON 不会更新运行中的目录。

## 演示库包含什么

| 来源 | 内容 | 用途 |
| --- | --- | --- |
| [competitions/](competitions/) | 199 项赛事，共 201 条届次或认定名录记录 | 浏览、推荐、核对认定来源和制定计划 |
| [physics-pilot.json](academic/physics-pilot.json) | 物理学院物理学普通班 2026 级培养方案，附 2027 届学业口径样本 | 演示课程匹配、模块进度和方案原文 |
| [majors-pilot.json](academic/majors-pilot.json) | 另 6 个学院、11 个专业的 2026 级示例方案，附计算机、人工智能相关学院的 2 份 2027 届政策样本 | 演示专业切换和规则计算，含模拟课程、学分及规则 |
| [recommendation-policies.json](academic/recommendation-policies.json) | 15 份政策记录，含 13 份 2027 届、1 份 2025 届和 1 份 2023 届文件，不含培养方案 | 单独更新政策，默认演示流程不导入此文件 |

赛事快照基于 [hustorbit-data 的 e32ec65 版本](https://github.com/Terrified-of-Logic/hustorbit-data/commit/e32ec651eb342bab5f0bd519509df934f01e5b68)。其中 67 条记录有结构化年级条件，121 条记录的具体届次待核实。目录条数包含往届及时间待公布的记录，页面还会按学年、报名状态和专业筛选。详见[赛事字段与核验约定](competitions/README.md)。

**入学年与毕业届别分别匹配。** 例如 2026 级物理学可以查看对应方案，但默认目标是 2030 届，物理学院的 2027 届样本未声明可沿用至该届。此时页面会提示学院口径待核实，并提供通用估算。实际培养要求和推免认定以适用的校院文件为准。

2026-12-13 同步管理学院 30 条赛事认定，补齐外研社赛项说明。`academic/recommendation-policies.json` 含 15 份政策，新增外国语、经济、管理三院的 314 条奖励规则，限对应毕业届别。默认演示导入仍使用两份 pilot 文件。

## 导入演示库

从仓库根目录执行[本地部署步骤](../../README.md#本地部署)，依次导入赛事目录和两份 `pilot` 文件即可。想先检查内容时可执行[导入预览](../README.md#数据导入与验证)。

## 扩展到 2023–2026 级

此步骤需要将 [hustorbit-data](https://github.com/Terrified-of-Logic/hustorbit-data) 与本仓库放在同一父目录。默认演示无需此仓库。

学业导入按 ID 更新记录，演示文件与政策文件存在相同 ID，例如 `pol-physics-2027`。下面使用独立数据库，避免演示规则覆盖其他版本。请先确认该路径适合写入。

```bash
cd src/backend
export DATABASE_PATH="$PWD/data/catalog.db"
go run . import-academic ../../../hustorbit-data/data/academic/bundle-2023-2025.json
go run . import-academic ../../../hustorbit-data/data/academic/bundle.json
go run . import-competitions ../data/competitions
HOST=127.0.0.1 go run .
```

如需将同一数据库的政策更新到本仓库快照，可在启动前执行 `go run . import-academic ../data/academic/recommendation-policies.json`。这一步会更新相同 ID 的条款，请先比较文件版本。
