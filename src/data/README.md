# 随仓数据

本目录包含可直接导入的竞赛目录和学业演示样本。竞赛数据同步自 [hustorbit-data e32ec65](https://github.com/Terrified-of-Logic/hustorbit-data/commit/e32ec65)。

## 内容

- `competitions/` 收录 199 项赛事、201 条记录。67 条有结构化年级资格，121 条学院认定名录仍待核实具体届次。
- `academic/physics-pilot.json`：物理学院 2026 级培养方案和 2027 届学业口径样本。
- `academic/majors-pilot.json`：其余 6 个学院 11 个专业的 2026 级示例培养方案，以及计算机、人工智能两个学院的 2027 届推免细则样本。用于保证在画像里切换任意专业后，学业页仍有培养方案和进度可看。

## 使用四个年级的正式数据

将 hustorbit-data 与本仓库放在同一父目录。使用下列命令可按入学年加载 2023–2026 级培养方案及推免条款。两个培养方案包均需要导入。随仓的 recommendation-policies.json 可以单独更新推免条款。演示样本含同 ID 的模拟规则，请使用独立的演示数据库。

```bash
cd src/backend
go run . import-academic ../../../hustorbit-data/data/academic/bundle-2023-2025.json
go run . import-academic ../../../hustorbit-data/data/academic/bundle.json
go run . import-academic ../data/academic/recommendation-policies.json
go run . import-competitions ../data/competitions
```

## 导入演示样本

```bash
cd src/backend
go run . import-competitions ../data/competitions
go run . import-academic ../data/academic/physics-pilot.json
go run . import-academic ../data/academic/majors-pilot.json
```

导入后重启后端，比赛页和学业页即可看到内容。

## 说明

- `competitions/` 和 `physics-pilot.json` 保留公开官方来源。`majors-pilot.json` 提供演示课程与学分。
- 这些文件都只用于功能展示，页面会显示来源、页码或核验时间；具体认定以学校/学院正式文件为准。
- 没有推免细则的学院，学业页会显示「该学院与届别的学业口径待核实，可先选用通用估算」，不会留空。
- 完整数据、校验报告和更新记录见 `hustorbit-data`。
