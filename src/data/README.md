# Demo 数据

本目录只保留让项目开箱可演示的最小数据，完整内容在 [hustorbit-data](https://github.com/Terrified-of-Logic/hustorbit-data)。

## 内容

- `competitions/`：4 届公开赛事样本。
- `academic/physics-pilot.json`：物理学院 2026 级培养方案和 2027 届学业口径样本。
- `academic/majors-pilot.json`：其余 6 个学院 11 个专业的 2026 级示例培养方案，以及计算机、人工智能两个学院的 2027 届推免细则样本。用于保证在画像里切换任意专业后，学业页仍有培养方案和进度可看。

## 导入

```bash
cd src/backend
go run . import-competitions ../data/competitions
go run . import-academic ../data/academic/physics-pilot.json
go run . import-academic ../data/academic/majors-pilot.json
```

导入后重启后端，比赛页和学业页即可看到内容。

## 说明

- `competitions/` 与 `physics-pilot.json` 来自公开官方来源的样本整理；`majors-pilot.json` 是为演示补齐的示例方案，课程与学分不是官方原文。
- 这些文件都只用于功能展示，页面会显示来源、页码或核验时间；具体认定以学校/学院正式文件为准。
- 没有推免细则的学院，学业页会显示「该学院与届别的学业口径待核实，可先选用通用估算」，不会留空。
- 完整数据、校验报告和更新记录见 `hustorbit-data`。
