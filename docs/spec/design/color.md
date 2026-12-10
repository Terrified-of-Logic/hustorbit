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

| Token | Hex | 用途 |
| --- | --- | --- |
| `--paper` | `#F4ECDE` | 主纸色 |
| `--paper-2` | `#DCDDC8` | 第二纸面、tab 槽、顶带（《Composition VIII》灰绿白） |
| `--card` | `#FBF8F0` | 卡片、弹层 |
| `--ink` | `#2A201C` | 主文字 |
| `--ink-2` | `#6A5D51` | 次级文字（纸-2 上 4.62:1） |
| `--ink-3` | `#65594D` | 元信息（纸面 5.79:1，纸-2 上 4.93:1） |
| `--line` | `#D9CCBA` | 分隔线 |
| `--line-strong` | `#BFAE95` | 强分隔线 |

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

| 语义 | 纸面 | 纸面文字 | 夜空 | 用法 |
| --- | --- | --- | --- | --- |
| 品牌 / 主行动 | `#2B4C8C` | `#1F3A6E` | `#8FA3D9` | 主按钮、链接、焦点 |
| 比赛 | `#2B5FA8` | `#1F3A6E` | `#8FA3D9` | 三角、卡片环、标签 |
| 课程 | `#6F7D4A` | `#4F552C` | `#A9BE8A` | 方、进度、标签 |
| 学业 | `#5B3A63` | `#4B2F52` | `#C3AED6` | 圆、分数、标签 |
| 组队 | `#B83B2B` | `#8E2A1E` | `#E08A72` | 组队、红点 |
| 强调 / 截止 | `#CD9A19` | `#7A4E12` | `#E8C35A` | 只做截止、风险、提醒 |
| 成功 | `#4F7A3A` | `#3F5F2E` | `#A9BE8A` | 已核实、达标 |
| 危险 | `#A52D16` | `#7D1F0E` | `#E08A72` | 挂科、失败 |

**黄色不做第四个模块色。** 只做“时间 / 风险 / 主行动”的强调，否则四个模块会变成五个，语义就散了。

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
| 墨 `#2A201C` / 纸 `#F4ECDE` | 13.54 | 正文 |
| 次 `#6A5D51` / 纸 | 5.43 | 正文 / 说明 |
| 次 `#6A5D51` / 纸-2 `#DCDDC8` | 4.62 | 纸-2 上的说明，刚过 AA |
| 元 `#65594D` / 纸 | 5.79 | 小字可用 |
| 元 `#65594D` / 纸-2 | 4.93 | 纸-2 上的小字可用 |
| 白 / 钴蓝 `#2B4C8C` | 8.35 | 主按钮 |
| 比赛 ink `#1F3A6E` / 纸 | 9.39 | 小字 |
| 赭 ink `#7A4E12` / 纸 | 6.06 | 小字 |
| 夜墨 `#E8E2D6` / 夜 `#191E28` | 12.94 | 正文 |
| 夜次 `#9FA6AE` / 夜 | 6.79 | 说明 |
| 夜黄 `#D9AF31` / 夜 | 6.6 | 强调 |
| 夜蓝 `#5B6FA8` / 夜 | 2.57 | 只做图形，小字用 `#8FA3D9`（5.04） |
| 赭 `#CD9A19` / 纸 | 2.15 | 只做面 / 点 / 线，不做小字 |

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

- 模块页统一用标题左侧的 10×56 模块色竖条（移动端 8×48）：比赛钴蓝、课程橄榄、学业梅紫、组队朱红；账号和 Onboarding 保持中性。
- 2px 模块色底边只留给非模块页面，或需要更安静分隔的页面；同一页二选一。
- 竖条只做颜色标记，不放文字或图标，约占 1% 视口。
- 已经有 2px 顶边的卡片，不再加左/右边；一面只留一条彩边。
- 状态条和选中行才用左/底边；普通列表行不加彩边，避免变成条纹布。

## 8. Token 迁移

| 旧 token | 旧值 | 新值 |
| --- | --- | --- |
| `--paper` | `#FAF9F7` | `#F4ECDE` |
| `--paper-2` | `#EEF0F2` | `#DCDDC8` |
| `--card` | `#FFFFFF` | `#FBF8F0` |
| `--ink` | `#121212` | `#2A201C` |
| `--ink-2` | `#707070` | `#6A5D51` |
| `--ink-3` | `#8D9390` | `#65594D` |
| `--line` | `#E1E3E6` | `#D9CCBA` |
| `--line-strong` | `#C3C3C3` | `#BFAE95` |
| `--brand` | `#007CFF` | `#2B4C8C` |
| `--brand-deep` | `#0A5FD0` | `#1F3A6E` |
| `--brand-bright` | `#00A1FF` | `#5B7BD5` |
| `--brand-soft` | `#D9ECFF` | `#DCE6F2` |
| `--brand-pastel` | `#A0DAF7` | `#A9BEDC` |
| `--competition` | `#007CFF` | `#2B5FA8` |
| `--course` | `#0E9A44` | `#6F7D4A` |
| `--academic` | `#8B5CF6` | `#5B3A63` |
| `--team` | `#FF3849` | `#B83B2B` |
| `--success` | `#16C456` | `#4F7A3A` |
| `--warning` | `#FFD230` | `#CD9A19` |
| `--night` | `#002F5B` | `#1D2124` |
| `--night-2` | `#0A3A66` | `#141619` |
| `--night-ink` | `#FFFFFF` | `#E8E2D6` |
| `--night-ink-2` | `#A0DAF7` | `#9FA6AE` |
| `--night-cyan` | `#00F6FF` | `#7FBCB9` |

`--night-line` 从 `rgba(255,255,255,.14)` 改为 `rgba(232,226,214,.16)`。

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
