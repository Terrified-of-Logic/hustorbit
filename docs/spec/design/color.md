# Color Spec

版本：v1.0
范围：`apps/web` 全部界面与 `design/` 概念稿
状态：定稿

![色卡](assets/color-system.png)

## 1. 结论

主页面用《Several Circles》的逻辑：**暖黑底 + 一个大靛环 + 少量高饱和小圆**。
工作区用康定斯基亮色作品的逻辑：**暖奶油纸 + umber 墨 + 钴蓝/朱/赭/橄榄/梅，颜色装在卡片、标签、环段里**。

不要把暗色图“加白”当亮色页面。亮色页面的底色是暖的，不是 `#ffffff`；文字是 umber，不是纯黑。

## 2. 纸面 / 工作区

| Token | Hex | 用途 |
| --- | --- | --- |
| `--paper` | `#F4ECDE` | 主纸色 |
| `--paper-2` | `#E9DDCB` | 次级纸色、tab 槽 |
| `--card` | `#FBF8F0` | 卡片、弹层 |
| `--ink` | `#2A201C` | 主文字 |
| `--ink-2` | `#6A5D51` | 次级文字 |
| `--ink-3` | `#756858` | 元信息（纸面对比 4.62:1） |
| `--line` | `#D9CCBA` | 分隔线 |
| `--line-strong` | `#BFAE95` | 强分隔线 |

## 3. 夜空 / 主页面

| Token | Hex | 用途 |
| --- | --- | --- |
| `--night` | `#17110F` | 暖黑底 |
| `--night-2` | `#251C18` | 夜空面板 |
| `--night-3` | `#2E2420` | 更深一层面板 |
| `--night-line` | `rgba(243,235,221,.16)` | 环、线 |
| `--night-ink` | `#F3EBDD` | 暖白文字 |
| `--night-ink-2` | `#C9BFAE` | 次级文字 |
| `--night-indigo` | `#3B3A6B` | 大环、轨道本体 |
| `--night-blue` | `#8FA3D9` | 比赛 / 链接（夜底小字 7.48:1） |
| `--night-green` | `#A9BE8A` | 课程（夜底小字 7.24:1） |
| `--night-academic` | `#C3AED6` | 学业（夜底 9.21:1） |
| `--night-team` | `#E08A72` | 组队（夜底 6.24:1） |
| `--night-yellow` | `#E8C35A` | 强调 / 截止（夜底 11.02:1） |
| `--night-coral` | `#D97C63` | 次强调 |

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

彩色只做点、线、小面积状态；不做大面积填充。夜空最多 10%，纸面最多 8%。

## 6. 对比度

| 组合 | 比值 | 结论 |
| --- | --- | --- |
| 墨 `#2A201C` / 纸 `#F4ECDE` | 13.54 | 正文 |
| 次 `#6A5D51` / 纸 | 5.43 | 正文 / 说明 |
| 元 `#756858` / 纸 | 4.62 | 小字可用 |
| 白 / 钴蓝 `#2B4C8C` | 8.35 | 主按钮 |
| 比赛 ink `#1F3A6E` / 纸 | 9.39 | 小字 |
| 赭 ink `#7A4E12` / 纸 | 6.06 | 小字 |
| 夜墨 `#F3EBDD` / 夜 `#17110F` | 15.79 | 正文 |
| 夜次 `#C9BFAE` / 夜 | 10.28 | 说明 |
| 夜黄 `#E8C35A` / 夜 | 11.02 | 强调 |
| 夜蓝 `#5B6FA8` / 夜 | 3.81 | 只做图形，小字用 `#8FA3D9`（7.48） |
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

## 8. Token 迁移

| 旧 token | 旧值 | 新值 |
| --- | --- | --- |
| `--paper` | `#FAF9F7` | `#F4ECDE` |
| `--paper-2` | `#EEF0F2` | `#E9DDCB` |
| `--card` | `#FFFFFF` | `#FBF8F0` |
| `--ink` | `#121212` | `#2A201C` |
| `--ink-2` | `#707070` | `#6A5D51` |
| `--ink-3` | `#8D9390` | `#756858` |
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
| `--night` | `#002F5B` | `#17110F` |
| `--night-2` | `#0A3A66` | `#251C18` |
| `--night-ink` | `#FFFFFF` | `#F3EBDD` |
| `--night-ink-2` | `#A0DAF7` | `#C9BFAE` |
| `--night-cyan` | `#00F6FF` | `#8FA3D9` |

`--night-line` 从 `rgba(255,255,255,.14)` 改为 `rgba(243,235,221,.16)`。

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
