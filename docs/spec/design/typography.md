# Typography Spec

版本：v1.0
范围：`apps/web` 全部界面与 `design/` 概念稿
状态：定稿

## 1. 结论

字族不变：**Inter + JetBrains Mono + 系统中文**。
要改的是角色分配：

- 字号从 11–16 个收到 **8 个**；
- 字重从 5 个收到 **4 个**；
- **mono 只给拉丁和数字**，中文元信息走 sans；
- 中文标题用 **400**，不要用 300；
- 正文行高从 14/20 放到 **14/24**；
- 中文不再加 `tracking-tight` 或 `.1em`。

## 2. 字族

```css
--font-sans:
  "Inter Variable", "Inter", "Noto Sans SC", "PingFang SC",
  "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif;

--font-mono:
  "JetBrains Mono Variable", "JetBrains Mono",
  ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
```

规则：

- `--font-mono` **不要**再放 `Noto Sans SC`。中文进 mono 会变成“假等宽”：字体回退到黑体，但字距还是 mono 的。
- 中文回退顺序：Noto Sans SC → PingFang SC → Microsoft YaHei。跨平台字宽会不同，375 要分别在 Windows 和 macOS 检查断行。
- app 通过 `@fontsource-variable/inter` 和 `@fontsource-variable/jetbrains-mono` 加载；概念稿要显式加载，否则实际是 Segoe UI / Consolas。

## 3. 字阶

**8 个字号**，按角色使用，不要新增：

| Token | 字号 / 行高 | 字重 | 字族 | 用途 |
| --- | --- | --- | --- | --- |
| `display` | 56 / 60 | 300 拉丁 / 400 中文 | sans | 首屏大标题 |
| `h2` | 30 / 36 | 300 拉丁 / 400 中文 | sans | 章节标题 |
| `band` | 20 / 28 | 400 | sans | 顶带标题、导语 |
| `h3` | 16 / 24 | 500 | sans | 卡片标题、节点名 |
| `body` | 14 / 24 | 400 | sans | 正文、说明 |
| `small` | 12 / 18 | 400 | sans | 辅助信息、中文元信息 |
| `meta` | 11 / 16 | 500 | mono | 只有拉丁/数字的 kicker |
| `metric` | 40 / 44 | 300 | sans + tabular | 大数字、分数 |

移动端：

- `display` 降到 **40 / 44 / 400**；
- 其余不变。

不要出现：9 / 9.5 / 10 / 10.5 / 12.8 / 13 / 18 / 22 / 24 / 28 / 34 / 36 / 46 / 52。

## 4. 字重

只保留 4 个：

| 字重 | 用途 | 禁止 |
| --- | --- | --- |
| 300 | 拉丁 / 数字的 display、metric | 中文标题、正文 |
| 400 | 中文标题、正文、说明 | — |
| 500 | 标签、按钮、节点名、表头 | 大段正文 |
| 600 | wordmark、强强调 | 正文、卡片标题 |

规则：

- 中文 fallback 通常没有 300，浏览器会回退到 400，设计意图丢失。**中文标题直接写 400**。
- 不用 700 / 800。`section-number` 的 800 要么改成 300/500，要么当纯装饰并 `aria-hidden`。
- 同一屏不要同时出现 300、500、600 三个层级的标题。

## 5. 行高与字距

行高：

- display：1.12
- h2：1.2
- band / h3：1.4
- body：1.7
- small / meta：1.5

字距：

- 拉丁 display：`-0.02em`
- 中文 display：`0` 到 `-0.01em`
- 拉丁 mono kicker：`.08em`
- 中文元信息：`0`
- body：`0`

禁止：

- 中文标题 `tracking-tight`；
- 中文 `.kicker` 的 `.1em`；
- 用 `text-transform: uppercase` 处理中文。

## 6. mono 规则

mono 只用于：

- 英文 kicker：`HUSTORBIT / ORBIT GRAMMAR`
- 数字：日期、分数、百分比、周次、hex
- 代码、快捷键、URL

mono 不用于：

- 中文标签：`示例数据`、`数据截至`、`为什么是你`、`比赛`、`课程`、`学业`
- 中文说明：`环只做容器`、`第 2 周 · 8 周准备`
- 中文按钮

中文元信息用 `.meta-zh`：

```css
.meta-zh {
  font-family: var(--font-sans);
  font-size: 12px;
  line-height: 18px;
  letter-spacing: 0;
  text-transform: none;
  color: var(--ink-2);
}
```

迁移示例：

| 位置 | 现在 | 改成 |
| --- | --- | --- |
| `ProfileBand` 的“画像 · …” | `.kicker` 11 mono | `.meta-zh` 12 sans |
| `SampleTag`“示例数据” | `.kicker` 11 mono | `.meta-zh` 12 sans + 黑底 |
| `DataFreshness`“数据截至” | `.kicker` 11 mono | `.meta-zh` 12 sans |
| `ReasonList`“为什么是你” | `.kicker` 11 mono | `.meta-zh` 12 sans |
| `orbit-fusion` 的 `.spec` | mono 10.5 | sans 12 |
| `orbit-fusion` 的 `.g-note` | mono 10.5 | sans 12 |
| `orbit-fusion` 的 `.band-legend` | mono 12 | sans 14 |
| `orbit-fusion` 的 `.plan-legend small` | mono 10 | sans 12 |

## 7. 数字

所有分数、日期、百分比、周次、hex 加：

```css
.tabular { font-variant-numeric: tabular-nums; }
```

- Inter 默认是比例数字；`84.80`、`12 天`、`第 8 周` 不对齐会显得散。
- `ScoreRing`、`Metric`、`DataFreshness`、表格、图例统一。
- hex 用 mono + 大写；数字用 tabular。

## 8. app 映射

| 现在 | 改成 | 说明 |
| --- | --- | --- |
| `text-xs` 12/16 | 12/18 | 小字行高放松 |
| `text-sm` 14/20 | 14/24 | 正文段落；标签可保留 14/20 |
| `text-base` 16 | 16/26 | 导语 |
| `text-lg` 18 | 16/24 | 卡片标题 |
| `text-xl` 20 | 20/28 | 顶带、导语 |
| `text-2xl` 24 | 20/30 | 二选一，不要和 30 并排 |
| `text-3xl` 30 | 30/36 | 页面标题 |
| `text-4xl` 36 | 40/44 | Metric |
| `text-[0.8rem]` 12.8 | 12 | 按钮 small |
| `.section-number` 56/800 | 56/300 或 40 | 低对比度章节数字 |
| `.kicker` 中文 | `.meta-zh` | 见第 6 节 |

标题：

- `PageHeader`、`Landing` h1、`BrandPanel`、`Auth` h1 的 `font-light` → 中文用 400。
- `tracking-tight` → 中文去掉，或 `-0.01em`。
- `leading-tight` → 中文标题 1.2；display 1.12。

## 9. 概念稿字体

`design/orbit-fusion` 是独立 HTML，没有加载 Inter / JetBrains Mono；浏览器实际用 Segoe UI / Consolas。要判断字体，必须：

1. 在概念稿里加 `@font-face`，指向 `apps/web/node_modules/@fontsource-variable/...` 的 woff2；或
2. 只把它当结构稿，不拿它判断字体细节。

spec 的字体结论以 `apps/web` 为准。

## 10. 验收

- 页面里不同字号 ≤ 9 个；主界面 ≤ 8 个。
- 字重 ≤ 4 个；中文标题没有 300。
- 没有中文 `.kicker`；mono 里没有中文。
- 正文 `text-sm` 的行高 ≥ 1.6。
- 中文标题没有负字距。
- `design_audit` 无对比度失败；375 无溢出。
- 键盘、reduced motion 不受影响。

## 11. 参考

- [IBM Carbon · Typography](https://www.carbondesignsystem.com/building-blocks/foundations/typography/overview)：以 12px 为基数的角色化字阶。
- [Swiss Style / International Style](https://www.nb.admin.ch/en/the-international-style-1950-1970)：网格、无衬线、非对称、可读性优先。
- [PRINT · Swiss Style principles](https://www.printmag.com/featured/swiss-style-principles-typefaces-designers/)

> 一句话：Inter + JetBrains Mono 没问题；问题是把中文当 mono、把中文标题当 300、把 16 个字号当层次。
