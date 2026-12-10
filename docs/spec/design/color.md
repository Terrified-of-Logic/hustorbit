# Color Spec

版本：v1.0
范围：`apps/web` 全部界面与 `design/` 概念稿
状态：定稿

![色卡](assets/color-system.png)

> 色卡图记录的是身份色；`--paper-2` / `--ink-3` 属于 token 级的表面和文字色，以本表为准，不要求逐一画进 12 色卡。

## 1. 结论

主页面用《Several Circles》的逻辑：**暖黑底 + 一个大靛环 + 少量高饱和小圆**。
工作区用康定斯基亮色作品的逻辑：**暖奶油纸 + 灰绿白第二纸面 + umber 墨 + 钴蓝/朱/赭/橄榄/梅，颜色装在卡片、标签、环段里**。

不要把暗色图“加白”当亮色页面。亮色页面的底色是暖的，不是 `#ffffff`；文字是 umber，不是纯黑。

## 2. 纸面 / 工作区

取自 Kandinsky《Yellow-Red-Blue》：暖纸、灰绿、钴蓝、朱红、金黄、梅紫。纸面不再用黄绿奶油，改用中性暖纸 + 近中性卡片。

| Token | Hex | 用途 |
| --- | --- | --- |
| `--paper` | `#F2EFE6` | 主纸色 |
| `--paper-2` | `#DCDDD4` | 第二纸面、tab 槽、次级面（画中灰绿） |
| `--card` | `#FAF9F3` | 卡片、弹层 |
| `--ink` | `#24242B` | 主文字，冷黑 |
| `--ink-2` | `#5F5B5C` | 次级文字（纸面 5.82:1） |
| `--ink-3` | `#6D6866` | 元信息（纸面约 5.5:1） |
| `--line` | `#D1CCC3` | 分隔线 |
| `--line-strong` | `#B8B3AA` | 强分隔线、输入边框 |

## 3. 夜空 / 主页面

| Token | Hex | 用途 |
| --- | --- | --- |
| `--night` | `#191E28` | 深蓝，外圈底色（原画底面 B−R≈12，提蓝后） |
| `--night-2` | `#11151D` | 更深蓝，中圈底色；内圈再深一档 `#090B13`，圆的周围压到 `#05070A` |
| `--night-3` | `#05070A` | 黑蓝，圆周围的压暗环 |
| `--night-line` | `rgba(232,226,214,.16)` | 环、线 |
| `--night-ink` | `#E8E2D6` | 暖白文字 |
| `--night-ink-2` | `#9FA6AE` | 次级文字 |
| `--night-indigo` | `#1B2A6E` | 大环、轨道本体（只做图形，1.40:1） |
| `--night-blue` | `#8FA3D9` | 比赛 / 链接（夜底小字 5.48:1） |
| `--night-green` | `#A9BE8A` | 课程（夜底小字 6.79:1） |
| `--night-academic` | `#C3AED6` | 学业（夜底 6.74:1） |
| `--night-team` | `#E08A72` | 组队（夜底 5.24:1） |
| `--night-yellow` | `#D9AF31` | 强调 / 截止（夜底 6.6:1） |
| `--night-coral` | `#C0663A` | 次强调（夜底 3.39:1，不做小字） |
| `--night-cyan` | `#7FBCB9` | 青，插画层用 |

## 4. 语义色

| 语义 | 纸面 | 纸面文字 | 软色 | 用法 |
| --- | --- | --- | --- | --- |
| 品牌 / 主行动 | `#2B438C` | `#1F2F63` | `#D9DDEB` | 主按钮、链接、焦点 |
| 比赛 | `#2B438C` | `#1F2F63` | `#D9DDEB` | 三角、卡片边、标签 |
| 课程 | `#4F6B5A` | `#3B5145` | `#DDE6DE` | 方、进度、标签 |
| 学业 | `#6C4A79` | `#54345F` | `#E6DCEA` | 圆、分数、标签 |
| 组队 | `#A83039` | `#7E2028` | `#F0D8D8` | 组队、红点 |
| 强调 / 截止 | `#C9A227` | `#6F5210` | `#F1E5BF` | 只做截止、风险、提醒 |
| 成功 | `#3F7A64` | `#2F5D4C` | `#D9E8E0` | 已核实、达标 |
| 危险 | `#9B2932` | `#7A1E27` | `#F0D6D7` | 挂科、失败 |

**黄色不做第四个模块色。** 只做“时间 / 风险 / 主行动”的强调，否则四个模块会变成五个，语义就散了。黄色本身对比度只有 2.1:1，永远不做正文，文字用 `#6F5210`。

## 5. 比例

| 场景 | 底 | 墨 | 彩色 | 线 |
| --- | --- | --- | --- | --- |
| 夜空 / 首屏 | 80% | 12% | 8% | — |
| 纸面 / 工作区 | 70% | 20% | 7% | 3% |

这是**视觉重量**，不是截图像素占比。像素预算、按页面/组件的上限和验收方法见 [`color-ratio.md`](color-ratio.md)：

- 工作区中性底 82–88%，墨 6–10%，模块色 2–5%，警示 ≤2%，线 1–3%。
- 模块色硬上限 8%，黄色硬上限 1.5%。
- 彩色只做点、线、小面积状态；不做大面积填充。

## 6. 对比度

| 组合 | 比值 | 结论 |
| --- | --- | --- |
| 墨 `#24242B` / 纸 `#F2EFE6` | 13.41 | 正文 |
| 次 `#5F5B5C` / 纸 | 5.82 | 正文 / 说明 |
| 元 `#6D6866` / 纸 | 4.78 | 小字可用 |
| 白 / 钴蓝 `#2B438C` | 8.72 | 主按钮 |
| 比赛 ink `#1F2F63` / 纸 | 11.10 | 小字 |
| 课程 ink `#3B5145` / 纸 | 7.46 | 小字 |
| 学业 ink `#54345F` / 纸 | 8.98 | 小字 |
| 组队 ink `#7E2028` / 纸 | 8.60 | 小字 |
| 警示 ink `#6F5210` / 纸 | 6.32 | 小字 |
| 成功 ink `#2F5D4C` / 纸 | 6.54 | 小字 |
| 夜墨 `#E8E2D6` / 夜 `#191E28` | 12.94 | 正文 |
| 夜次 `#9FA6AE` / 夜 | 6.79 | 说明 |
| 夜黄 `#D9AF31` / 夜 | 6.6 | 强调 |
| 夜蓝 `#5B6FA8` / 夜 | 2.57 | 只做图形，小字用 `#8FA3D9`（5.04） |
| 黄 `#C9A227` / 纸 | 2.10 | 只做面 / 点 / 线，不做小字 |

规则：

- 黄、赭、玫瑰永远不要直接当小字；小字走对应的 `*-ink`。
- 夜空里的比赛蓝 `#5B6FA8` 只做图形；文字用 `#8FA3D9`。
- 颜色不能单独承担状态；同时给文字或形状。

## 7. 形状与颜色

康定斯基提出“黄三角、红方、蓝圆”。我们的形状已经对应：三角=比赛、方=课程、圆=学业。**不要为了套理论把颜色也重排**：

- 比赛变黄、课程变红、学业变蓝，会打断用户已经建立的识别；
- 课程变红会像“警告”，组队也是红，会撞；
- IAT 研究没有证明这套对应是普遍直觉。

产品 UI 保留语义色；品牌插画层可以玩“三角黄、方红、圆蓝”，但不承担功能含义。

### 7.1 插画层例外

- `KandinskyArt` 可以用一个非语义玫红 `#C0446A`，只做 1–2 个小圆点；不用于文字、状态、按钮、图表。
- 棋盘格和斜线只存在于插画层，不进入页面背景、卡片或布局切分。
- 棋盘格最多一块、不超过 6×5 格；斜线保持两条。

### 7.2 页面色边

- 模块页统一用标题左侧的 10×56 模块色竖条（移动端 8×48）：比赛钴蓝、课程灰绿、学业梅紫、组队朱红；账号和 Onboarding 保持中性。
- 2px 模块色底边只留给非模块页面，或需要更安静分隔的页面；同一页二选一。
- 竖条只做颜色标记，不放文字或图标，约占 1% 视口。
- 已经有 2px 顶边的卡片，不再加左/右边；一面只留一条彩边。
- 状态条和选中行才用左/底边；普通列表行不加彩边，避免变成条纹布。

## 8. Token 迁移（v2.0）

2026-12-10 起工作区色卡改为 *Yellow-Red-Blue*；夜空不变。

| Token | v1.0 | v2.0 |
| --- | --- | --- |
| `--paper` | `#F4ECDE` | `#F2EFE6` |
| `--paper-2` | `#DCDDC8` | `#DCDDD4` |
| `--card` | `#FBF8F0` | `#FAF9F3` |
| `--ink` | `#2A201C` | `#24242B` |
| `--ink-2` | `#6A5D51` | `#5F5B5C` |
| `--ink-3` | `#65594D` | `#6D6866` |
| `--line` | `#D9CCBA` | `#D1CCC3` |
| `--line-strong` | `#BFAE95` | `#B8B3AA` |
| `--brand` | `#2B4C8C` | `#2B438C` |
| `--brand-deep` | `#1F3A6E` | `#1F2F63` |
| `--brand-soft` | `#DCE6F2` | `#D9DDEB` |
| `--competition` | `#2B5FA8` | `#2B438C` |
| `--course` | `#6F7D4A` | `#4F6B5A` |
| `--academic` | `#5B3A63` | `#6C4A79` |
| `--team` | `#B83B2B` | `#A83039` |
| `--success` | `#4F7A3A` | `#3F7A64` |
| `--warning` | `#CD9A19` | `#C9A227` |
| `--destructive` | `#A52D16` | `#9B2932` |

夜空 token 不改；hero、auth、BrandPanel 继续使用现有夜空。

## 9. 落地注意

- 改 token 后先看 Logo、主按钮、ScoreRing、Badge、Timeline，再改页面。
- `--warning` 变赭后，所有把 `--warning` 当文字色的地方都要改 `--warning-ink`。
- `--team` 和 `--destructive` 都是朱红，靠图标/形状区分，不靠色相。
- 夜空从海军蓝变暖黑后，旧的电光青、荧光绿、亮紫都要换成 `--night-*` 变体。
- 清理硬编码：`StarTrailField.tsx` 的 `NIGHT_COLORS` / `PAPER_COLORS`、`ProfileBand.tsx` 的 `LEGEND`、`OrbitScene.tsx`（删除）。

## 10. 参考

- [Color5 · Several Circles](https://www.color5.com/en/artists/wassily_kandinsky/20870.html)
- [Color5 · Composition VIII](https://www.color5.com/en/artists/wassily_kandinsky/26689.html)
- [Color5 · Squares with Concentric Circles](https://www.color5.com/artists/wassily_kandinsky/15410.html)
- [MoMA · Vasily Kandinsky](https://www.moma.org/artists/2981-vasily-kandinsky)
- [Guggenheim Bilbao · Innovative teaching](https://www.guggenheim-bilbao.eus/en/did-you-know/innovative-teaching)
- [Makin & Wuerger · IAT and Kandinsky's color-shape associations](https://scholar.google.be/citations?view_op=view_citation&hl=nl&user=a4AHdMYAAAAJ&citation_for_view=a4AHdMYAAAAJ:tS2w5q8j5-wC)

> 配色百分比来自 color5 的 AI 取色，用作方向参考，不是色度学测量；实际落地以对比度和屏幕观感为准。
