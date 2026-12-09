# Orbit Spec

版本：v1.0
范围：`apps/web` 星轨元素
状态：定稿

![星轨语法](assets/orbit-hero.png)

## 1. 一句话

**把行星降级为节点，把星环升级为仪表。**
一个中心是画像；环是周期或进度；节点是一个具体实体。星轨不是皮肤，是结构。

## 2. 三条语法

| 元素 | 含义 | 约束 |
| --- | --- | --- |
| 中心 | 你 / 画像 | 每屏只有一个，不旋转，不做按钮 |
| 环 | 一个周期或一个总量 | 整圈 = 一学期 / 一年 / 一个截止窗口；弧长 = 进度 |
| 节点 | 一个具体实体 | 比赛、课程、学期；大小 = 权重，颜色 = 语义，标签在外侧 |

配套：

- 半径只编码一个变量：时间远近、权重或层级。不要同时编码三个。
- 一屏最多一套轨道、三条环、六个节点。
- 语义节点和标签不旋转；只有背后的装饰尾迹可以 300 秒转一圈。
- 颜色只取比赛钴蓝、课程橄榄、学业梅紫、组队朱红，加中性线和强调赭黄。
- 基础环 1px，活动弧 2px；不用渐变、泛光、`filter: blur`。
- 中文最小 14px（夜空带）/ 12px（纸面）；可点节点 44px 热区；标签对比度 ≥ 4.5。

## 3. 两个落位

### 3.1 工作区顶带 `ProfileBand`

![工作区顶带](assets/profile-band.png)

- 高度：192px（14px 中文 + 三行状态的最小高度）。
- 结构：左侧画像文字；右侧 132px 轨道图 + 三行状态；右下角“修改画像”。
- 三行状态：
  - 比赛：`6 场可报名`
  - 课程：`4 门在修`
  - 学业：`目标 88 · 差 2.4`
- 标签放在 HTML 行里，**不跟着弧头走**；SVG 只画环和节点。
- 环只是容器，不编码假数据；状态值由文字承担。
- 375px：不缩图，改成三行状态列表（见 `assets/profile-band.png` 右下）。
- 颜色：夜空 + `--night-competition` / `--night-course` / `--night-academic`。

实现位置：

- `apps/web/src/components/ProfileBand.tsx`
- 新组件 `apps/web/src/components/orbit/OrbitBand.tsx`（或 `OrbitSystem` 的 band 变体）。

### 3.2 备战计划“截止星座”

![备战计划截止星座](assets/plan-constellation.png)

这是**唯一新增的大仪表**，因为它回答现有列表回答不了的问题：几场比赛的截止日会不会撞车。

- 位置：`PlanPage` 的 `PageHeader` 下方，只在有计划时出现。
- 数据：`items` 里每场比赛的 `registrationEnd`、`prepWeeks`、`closed`；不新增规则计算。
- 几何：
  - 未来 12 周，角度 = 距截止天数 / 84 × 360；
  - 半径分三档（≤4 周、4–8 周、>8 周）；
  - 节点颜色用比赛钴蓝；撞车用赭黄；已截止空心。
- 中心：`5 场 / 12 周`。
- 标签：最多给 6 个节点中的 3–4 个直接标注；撞车节点共用右侧 callout，不在环上重复。
- 交互：hover / focus 节点高亮对应计划条目，点击滚到该条；节点 44px 热区。
- 空态：没有计划就不画，显示现有空态。
- 375px：不画环，改成按周分组的列表，保留“第 8 周 2 场”的提示。
- 这个图回答的是“截止日是否挤在一起、备赛时间够不够”，不是“我有多努力”。

实现位置：

- `apps/web/src/modules/competitions/PlanPage` 内的 `PlanDeadlineOrbit.tsx`
- 复用 `OrbitRing` / `OrbitSystem` 的几何函数，不引第三方图表库。

## 4. 不做

| 候选 | 结论 | 原因 |
| --- | --- | --- |
| 学业四类学分环 | 可选 | 只有愿意撤掉现有四根横条时才做，否则两套图形重复 |
| 比赛详情截止环 | 不做 | 详情页已有 `ScoreRing + countdown + Timeline` |
| 每张卡片一个环 | 不做 | 和 `ScoreRing` 重复，8 张卡就是噪声 |
| 全屏星图导航 | 不做 | 内容藏在行星后，无 URL、无面包屑、移动端信息密度接近零 |
| 自定义光标 / 粒子 / 跃迁 | 不做 | 和工具型产品无关 |

概念稿里的“学分环”“详情截止环”是语法探索，不是排期。

## 5. 组件接口

```ts
type OrbitTone = 'competition' | 'course' | 'academic' | 'team' | 'warning' | 'neutral';

interface OrbitRing {
  id: string;
  radius: number;       // viewBox 单位
  progress?: number;    // 0..1，省略则只画基础环
  tone?: OrbitTone;
  dashed?: boolean;
}

interface OrbitNode {
  id: string;
  label: string;
  value?: string;
  angle: number;        // 0 = 3 点钟方向，顺时针
  radius: number;
  tone: OrbitTone;
  href?: string;
  status?: 'active' | 'muted' | 'warning';
}

interface OrbitSystemProps {
  variant: 'night' | 'paper';
  layout: 'band' | 'hero' | 'square';
  centerLabel?: string;
  rings: OrbitRing[];
  nodes?: OrbitNode[];
  ariaLabel: string;
}
```

实现约束：

- 纯 SVG，不用 canvas、不用 WebGL、不用 `filter: blur`。
- 计算极坐标和弧路径，不引第三方图表库。
- 标签用 `text-anchor` 按象限切换，再加安全区 clamp；中文标签最多 4 个字。
- 语义节点用叠在 SVG 上的 `<a>` / `<button>`，保证 44px 热区和键盘焦点；SVG 本身 `aria-hidden`。
- 旋转只作用在装饰性的 `<g>` 上；节点、标签、活动弧保持静止。
- 数据变化用 `stroke-dashoffset` 600ms 过渡；`prefers-reduced-motion` 下直接切换。
- 一个 `OrbitSystem` 最多 3 条环、6 个节点；超过就拆成列表。

## 6. 几何与标签

- viewBox：
  - band：`0 0 156 132`
  - hero：`0 0 480 480`
  - square：`0 0 520 520`
- 中心：band 66,66；hero 240,240；square 260,260。
- 安全区：离 viewBox 边缘 ≥ 16px；标签不压中心数字、不压节点。
- 标签锚点：
  - `cos(angle) > 0.2` → `start`
  - `cos(angle) < -0.2` → `end`
  - 其余 → `middle`
- 标签最多 4 个汉字；超过就拆成“名称 + 数值”两行，或移到图例。
- 撞车节点：环上只画点和短线，名称放右侧 callout，避免标签互撞。
- 节点：实心 5–6px，外环 10–12px；hover 放大 1.2，不做 glow。
- 环：基础 1px，活动 2–3px；弧线端点用 butt，不用圆头胶囊。

## 7. 动效

- 首屏：整幅装饰尾迹 300 秒一圈；节点、标签、活动弧静止。
- 数据变化：`stroke-dashoffset` 600ms，`ease-out`。
- 入场：淡入 + 4px 上移，只播一次；不做模糊、缩放、跃迁。
- `prefers-reduced-motion`：全部停；数据变化直接切换。
- 不用 `requestAnimationFrame` 做逐帧旋转；用 SVG `animateTransform` 或 CSS animation。

## 8. 可访问性

- 纯装饰 SVG：`aria-hidden="true"`。
- 有语义的图：`role="img"` + `aria-label`，并在旁边提供文本列表。
- 可点节点：真实 `<a>` / `<button>`，44×44px 热区，`focus-visible` 2px。
- 不靠颜色单独表达状态；同时给文字或形状。
- 夜空中文 ≥ 14px；纸面 ≥ 12px；对比度 ≥ 4.5。
- 键盘顺序 = 视觉顺序；撞车 callout 用 `role="status"` 或正文。

## 9. 响应式

| 宽度 | 顶带 | 截止星座 |
| --- | --- | --- |
| ≥ 1280 | 192px，环 + 三行状态 | 环 + 图例 |
| 768–1279 | 环缩小，三行状态 | 环缩小，图例下移 |
| < 768 | 去掉环，三行状态 | 去掉环，按周分组列表 |

原则：**窄屏不缩图，换表达。** 环在 375 下不可读，就不要硬塞。

## 10. 验收

- `pnpm --filter @hustorbit/web build` 通过。
- 1707px 正常，375px 无横向溢出。
- 顶带 192px 内不裁切；标签不压字。
- 键盘可走完三个节点；`prefers-reduced-motion` 下无旋转。
- 只用现有 token，不新增色相；不新增依赖。
- 无 canvas、WebGL、粒子、自定义光标。
- 设计审计：字号 ≤ 8，无对比度失败，可点区 ≥ 24px（导航 ≥ 44px）。
- 删除 `components/OrbitScene.tsx`。

## 11. 参考

- [Swiss Style / International Style](https://www.nb.admin.ch/en/the-international-style-1950-1970)：网格、非对称、直接标注。
- [MoMA · Herbert Bayer](https://www.moma.org/collection/works/5101)：新文字排版的网格与层级。
- [Color5 · Several Circles](https://www.color5.com/en/artists/wassily_kandinsky/20870.html)：暖黑底 + 少量彩色事件。
- [Guggenheim Bilbao · Kandinsky](https://www.guggenheim-bilbao.eus/en/did-you-know/innovative-teaching)：形状与颜色的性格。
