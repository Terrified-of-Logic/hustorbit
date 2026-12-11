# Demo 数据

本目录只保留让项目开箱可演示的最小数据，完整内容在 [hustorbit-data](https://github.com/Terrified-of-Logic/hustorbit-data)。

## 内容

- `competitions/`：4 届公开赛事样本。
- `academic/physics-pilot.json`：物理学院 2026 级培养方案和 2027 届学业口径样本。

## 导入

```bash
cd src/backend
go run . import-competitions ../data/competitions
go run . import-academic ../data/academic/physics-pilot.json
```

导入后重启后端，比赛页和学业页即可看到内容。

## 说明

- 这些文件来自公开官方来源的样本整理，只用于功能展示。
- 页面会显示来源、页码或核验时间；具体认定以学校/学院正式文件为准。
- 完整数据、校验报告和更新记录见 `hustorbit-data`。
