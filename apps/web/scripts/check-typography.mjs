#!/usr/bin/env node
/**
 * 排版检查器 —— 把 docs/spec/design/typography.md 的规则变成可执行断言。
 *
 * 检查的是静态源头（CSS / HTML / TSX），不是渲染结果。渲染后的对比度、间距、
 * 点击区仍然交给 design_audit；两者互补，不重复。
 *
 * 用法：
 *   node scripts/check-typography.mjs                 # 默认检查本 app
 *   node scripts/check-typography.mjs ../../design/trail-preview/hero-kandinsky.html
 *   node scripts/check-typography.mjs src --json
 *
 * 豁免：在 CSS 规则块里写 `/* type-exempt: 理由 *\/`，该块跳过全部检查；
 *       在 TSX 那一行行尾写 `// type-exempt: 理由` 同理。
 */

import { readFileSync, statSync, readdirSync } from "node:fs";
import { join, extname, relative, resolve } from "node:path";

/* ---------- 规范常量（改这里 = 改规范，两处要一起改） ---------- */

// typography.md 的 8 档。概念稿首屏的 wordmark 用 type-exempt 豁免，不进这个表。
const SCALE = [11, 12, 14, 16, 20, 30, 40, 56];
const WEIGHTS = [300, 400, 500, 600];
const MAX_SIZES_PER_PAGE = 9;
const ROOT_FONT = 16; // rem / em 的换算基准

// 字号 → 期望行高。只收角色唯一、不会被误判的字号：
// 30 既可能是 h2（1.2）也可能是副标题（1.4），16 既可能是 h3 也可能是导语，
// 11/12 这类单行 lockup 常用 1 或 1.15 —— 都不在这里制造噪音。
const LINE_HEIGHT_BY_SIZE = new Map([
  [56, 1.12],
  [14, 1.7],
]);
const LINE_HEIGHT_TOLERANCE = 0.06;

// Tailwind 默认字号 → 规范字号（spec §8 的映射表）
const TW_SIZE = {
  xs: 12, sm: 14, base: 16, lg: 18, xl: 20,
  "2xl": 24, "3xl": 30, "4xl": 36, "5xl": 48,
};
const TW_WEIGHT = {
  thin: 100, extralight: 200, light: 300, normal: 400,
  medium: 500, semibold: 600, bold: 700, extrabold: 800, black: 900,
};

const CJK = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3000-\u303f]/;
const MONO_FAMILY = /mono|consolas|courier|menlo|sfmono|ui-monospace/i;

// 纵向节奏的单位。layout.md 写的是 8px 节奏、4px 只给图标与文字之间；
// 这里取 4 作为硬下限，因为 108 这类页面级间距只在 4 的倍数上成立。
const RHYTHM_UNIT = 4;
const VERTICAL_PROPS = new Set([
  "margin-top", "margin-bottom", "padding-top", "padding-bottom", "row-gap",
]);

/* ---------- 结果收集 ---------- */

const findings = [];
const seen = new Set();

function report(file, line, rule, severity, message) {
  const key = `${file}:${line}:${rule}:${message}`;
  if (seen.has(key)) return;
  seen.add(key);
  findings.push({ file, line, rule, severity, message });
}

/* ---------- 值的解析 ---------- */

/** 把 CSS 长度换算成 px 数字；解析不出来返回 null。 */
function toPx(raw) {
  const v = String(raw).trim().toLowerCase();
  if (!v) return null;

  // clamp(a, b, c) / min(...) / max(...)：取最大可能值
  const fn = v.match(/^(clamp|min|max)\((.*)\)$/);
  if (fn) {
    const parts = splitTopLevel(fn[2]);
    const nums = parts.map(toPx).filter((n) => n !== null);
    return nums.length ? Math.max(...nums) : null;
  }
  if (v.startsWith("calc(")) return null; // 不猜

  const m = v.match(/^(-?[\d.]+)(px|rem|em)?$/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  if (Number.isNaN(n)) return null;
  if (m[2] === "rem" || m[2] === "em") return n * ROOT_FONT;
  if (m[2] === "%") return null;
  return n;
}

/** 按逗号切分，忽略括号内的逗号。 */
function splitTopLevel(s) {
  const out = [];
  let depth = 0;
  let buf = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(buf.trim());
      buf = "";
    } else {
      buf += ch;
    }
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

/** 解析 `font:` 简写。返回 { weight, size, lineHeight, family } 的原始字符串。 */
function parseFontShorthand(value) {
  const stripped = value.replace(/\/\*[\s\S]*?\*\//g, " ");
  const tokens = stripped.split(/\s+/).filter(Boolean);
  let weight = null;
  let size = null;
  let lineHeight = null;
  const family = [];

  for (const tok of tokens) {
    if (weight === null && /^(normal|bold|[1-9]00)$/.test(tok)) {
      weight = tok;
      continue;
    }
    if (size === null) {
      const m = tok.match(/^(-?[\d.]+(?:px|rem|em|%)?)(?:\/([\d.]+))?$/);
      if (m) {
        size = m[1];
        lineHeight = m[2] ?? null;
        continue;
      }
      continue; // italic / small-caps 之类
    }
    family.push(tok);
  }
  return { weight, size, lineHeight, family: family.join(" ") };
}

function weightToNumber(raw) {
  if (raw == null) return null;
  const k = String(raw).trim().toLowerCase();
  if (/^[1-9]00$/.test(k)) return Number(k);
  if (k in TW_WEIGHT) return TW_WEIGHT[k];
  if (k === "bold") return 700;
  if (k === "normal") return 400;
  return null;
}

/* ---------- 声明与规则块的解析 ---------- */

/** 从 CSS 文本里切出规则块，带行号信息。 */
function parseCss(cssText, file, baseLine) {
  const blocks = [];
  // 只取顶层（非 @media 内部也一起收，selector 已足够定位）
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(cssText))) {
    const selector = m[1].replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").trim();
    const body = m[2];
    if (!selector || selector.startsWith("@")) {
      // @media 的花括号会让上面的正则失真，这里跳过后继续
      continue;
    }
    const line = baseLine + countLines(cssText.slice(0, m.index));
    blocks.push({ file, selector, body, line });
  }
  return blocks;
}

function countLines(s) {
  let n = 0;
  for (let i = 0; i < s.length; i++) if (s[i] === "\n") n++;
  return n;
}

/** 把规则块体拆成 [prop, value] 声明列表。 */
function parseDeclarations(body) {
  const clean = body.replace(/\/\*[\s\S]*?\*\//g, ";");
  const decls = [];
  for (const part of clean.split(";")) {
    const i = part.indexOf(":");
    if (i < 0) continue;
    const prop = part.slice(0, i).trim().toLowerCase();
    const value = part.slice(i + 1).trim();
    if (prop && value) decls.push([prop, value]);
  }
  return decls;
}

/* ---------- 极简 HTML 解析：元素 + 文本 + <style> ---------- */

const VOID_TAGS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input",
  "link", "meta", "param", "source", "track", "wbr",
]);

function parseHtml(text) {
  const elements = [];
  const styles = [];
  const stack = [];
  // 顺序要紧：<style> / <script> 必须排在通用标签之前，否则会被当成普通开标签吞掉
  const re = /<!--[\s\S]*?-->|<style\b[^>]*>([\s\S]*?)<\/style>|<script\b[^>]*>[\s\S]*?<\/script>|<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>])*?)\/?>|[^<]+/g;
  let m;
  while ((m = re.exec(text))) {
    const [token] = m;
    if (token.startsWith("<!--")) continue;
    if (token.startsWith("<script")) continue;

    // <style>
    if (m[1] !== undefined) {
      const line = 1 + countLines(text.slice(0, m.index));
      styles.push({ css: m[1], line });
      continue;
    }

    // 标签
    if (m[3]) {
      const closing = m[2] === "/";
      const tag = m[3].toLowerCase();
      const attrs = m[4] ?? "";
      const selfClose = /\/\s*$/.test(token);
      if (closing) {
        for (let i = stack.length - 1; i >= 0; i--) {
          if (stack[i].tag === tag) {
            stack.length = i;
            break;
          }
        }
        continue;
      }
      if (VOID_TAGS.has(tag) || selfClose) continue;
      const classes = (attrs.match(/class\s*=\s*"([^"]*)"/) ?? attrs.match(/class\s*=\s*'([^']*)'/) ?? [])[1] ?? "";
      const id = (attrs.match(/id\s*=\s*"([^"]*)"/) ?? attrs.match(/id\s*=\s*'([^']*)'/) ?? [])[1] ?? "";
      const el = {
        tag,
        classes: new Set(classes.split(/\s+/).filter(Boolean)),
        id,
        text: "",
        line: 1 + countLines(text.slice(0, m.index)),
      };
      elements.push(el);
      stack.push(el);
      continue;
    }

    // 文本
    if (token.trim()) for (const el of stack) el.text += token;
  }
  return { elements, styles };
}

/** 选择器 → 最后一个复合选择器（tag / .class / #id）。 */
function lastCompound(selector) {
  const parts = selector
    .replace(/::?[a-z-]+(\([^)]*\))?/gi, "") // 去伪类伪元素
    .trim()
    .split(/\s*[>+~]\s*|\s+/)
    .filter(Boolean);
  const raw = parts[parts.length - 1] ?? "";
  const classes = [...raw.matchAll(/\.([\w-]+)/g)].map((x) => x[1]);
  const ids = [...raw.matchAll(/#([\w-]+)/g)].map((x) => x[1]);
  const tag = (raw.match(/^[a-zA-Z][\w-]*/) ?? [""])[0].toLowerCase();
  return { tag, classes, ids };
}

function matchesEl(compound, el) {
  if (compound.tag && compound.tag !== el.tag) return false;
  if (compound.ids.length && !compound.ids.every((id) => el.id === id)) return false;
  if (compound.classes.length && !compound.classes.every((c) => el.classes.has(c))) return false;
  return true;
}

/* ---------- 主检查逻辑：一段 CSS ---------- */

function checkCssBlocks(blocks, elements) {
  const hasElements = elements.length > 0;
  const sizes = new Map(); // px → 是否只出现在豁免块里
  const normSel = (s) => s.replace(/\s+/g, " ").trim();

  // type-exempt 按选择器生效：基础规则写了豁免，它的响应式覆写块一起豁免
  const exemptSelectors = new Set();
  for (const b of blocks) if (/type-exempt/.test(b.body)) exemptSelectors.add(normSel(b.selector));

  // 豁免块的字号仍然占页面的字号名额，只是不判违规
  for (const b of blocks) {
    if (!(/type-exempt/.test(b.body) || exemptSelectors.has(normSel(b.selector)))) continue;
    for (const [prop, value] of parseDeclarations(b.body)) {
      if (prop !== "font-size" && prop !== "font") continue;
      const raw = prop === "font" ? parseFontShorthand(value).size : value;
      const px = raw ? toPx(raw) : null;
      if (px !== null) sizes.set(Math.round(px * 100) / 100, true);
    }
  }

  for (const { file, selector, body, line } of blocks) {
    if (/type-exempt/.test(body) || exemptSelectors.has(normSel(selector))) continue;

    const decls = parseDeclarations(body);
    const font = decls.find(([p]) => p === "font");
    const shorthand = font ? parseFontShorthand(font[1]) : null;

    let sizeRaw = decls.find(([p]) => p === "font-size")?.[1] ?? shorthand?.size ?? null;
    let weightRaw = decls.find(([p]) => p === "font-weight")?.[1] ?? shorthand?.weight ?? null;
    const lhRaw = decls.find(([p]) => p === "line-height")?.[1] ?? shorthand?.lineHeight ?? null;
    const familyRaw = decls.find(([p]) => p === "font-family")?.[1] ?? shorthand?.family ?? null;
    const spacingRaw = decls.find(([p]) => p === "letter-spacing")?.[1] ?? null;
    const transformRaw = decls.find(([p]) => p === "text-transform")?.[1] ?? null;

    const size = sizeRaw ? toPx(sizeRaw) : null;
    const weight = weightToNumber(weightRaw);
    const isMono = familyRaw ? MONO_FAMILY.test(familyRaw) : false;
    if (size !== null) sizes.set(Math.round(size * 100) / 100, false);

    // 选择器命中的元素（可能为空：选择器复杂或元素不在本文件）
    let hit = [];
    if (hasElements) {
      for (const part of splitTopLevel(selector)) {
        const compound = lastCompound(part);
        if (!compound.tag && !compound.classes.length && !compound.ids.length) continue;
        for (const el of elements) if (matchesEl(compound, el)) hit.push(el);
      }
    }
    const hitCjk = hit.some((el) => CJK.test(el.text));

    // TYPE-001 字号不在 8 字阶
    if (size !== null && !SCALE.includes(Math.round(size * 100) / 100)) {
      const near = SCALE.reduce((a, b) => (Math.abs(b - size) < Math.abs(a - size) ? b : a));
      report(file, line, "TYPE-001", "error",
        `字号 ${trimNum(size)}px 不在字阶 [${SCALE.join(" / ")}]；最近的合法值是 ${near}px（选择器 ${selector}）`);
    }

    // TYPE-002 非法字重
    if (weight !== null && !WEIGHTS.includes(weight)) {
      report(file, line, "TYPE-002", "error",
        `字重 ${weight} 不在 [${WEIGHTS.join(" / ")}]；中文标题不要用 300 及以下，也不要 700（选择器 ${selector}）`);
    }

    // TYPE-003 mono + 中文
    if (isMono && hitCjk) {
      const sample = hit.find((el) => CJK.test(el.text)).text.trim().slice(0, 12);
      report(file, line, "TYPE-003", "error",
        `mono 字族里出现中文「${sample}」——中文会回退成黑体但保留等宽字距，视觉上对不齐（选择器 ${selector}）`);
    }

    // TYPE-004 中文 + uppercase / 字距
    if (transformRaw && /uppercase/.test(transformRaw) && hitCjk) {
      report(file, line, "TYPE-004", "warn",
        `text-transform: uppercase 作用到了中文（选择器 ${selector}）——中文没有大小写，这条只会影响夹在里面的拉丁`);
    }

    // TYPE-005 中文负字距
    if (spacingRaw && hitCjk) {
      const sp = parseFloat(spacingRaw);
      if (/em$/.test(spacingRaw.trim()) && sp < 0) {
        report(file, line, "TYPE-005", "warn",
          `中文元素用了负字距 ${spacingRaw}（选择器 ${selector}）——中文标题应为 0 到 -0.01em`);
      }
    }

    // TYPE-006 行高偏离角色值
    if (size !== null && lhRaw && /^[\d.]+$/.test(lhRaw.trim())) {
      const role = LINE_HEIGHT_BY_SIZE.get(Math.round(size));
      const lh = parseFloat(lhRaw);
      if (role !== undefined && Math.abs(lh - role) > LINE_HEIGHT_TOLERANCE) {
        report(file, line, "TYPE-006", "warn",
          `${trimNum(size)}px 的行高是 ${lh}，规范是 ${role}（选择器 ${selector}）`);
      }
    }

    // RHYTHM-001 纵向间距落在 4px 节奏上
    for (const [prop, value] of decls) {
      for (const { label, raw } of verticalSpacing(prop, value)) {
        const px = toPx(raw);
        if (px === null || onGrid(px, RHYTHM_UNIT)) continue;
        report(file, line, "RHYTHM-001", "warn",
          `${label} ${trimNum(px)}px 不在 ${RHYTHM_UNIT}px 节奏上；最近的是 ${snapTo(px, RHYTHM_UNIT)}px（选择器 ${selector}）`);
      }
    }

    // RHYTHM-002 写死的 px 行高必须落在同一套基线上
    if (lhRaw) {
      const px = lineHeightPx(lhRaw);
      if (px !== null && !onGrid(px, RHYTHM_UNIT)) {
        report(file, line, "RHYTHM-002", "warn",
          `行高 ${trimNum(px)}px 不在 ${RHYTHM_UNIT}px 基线上；最近的是 ${snapTo(px, RHYTHM_UNIT)}px（选择器 ${selector}）`);
      }
    }
  }
  return sizes;
}

function trimNum(n) {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

/* ---------- 纵向节奏 ---------- */

/** 从一条声明里取出纵向的间距值（含 margin / padding / gap 简写）。 */
function verticalSpacing(prop, value) {
  const v = String(value).trim();
  if (/var\(|calc\(|clamp\(|min\(|max\(|auto|%|inherit/.test(v)) return [];

  if (prop === "margin" || prop === "padding") {
    const p = v.split(/\s+/).filter(Boolean);
    if (p.length <= 2) return [{ label: `${prop}-top/bottom`, raw: p[0] }];
    // 3 值：top / 左右 / bottom；4 值：top / right / bottom / left
    return [
      { label: `${prop}-top`, raw: p[0] },
      { label: `${prop}-bottom`, raw: p[2] },
    ];
  }
  if (prop === "gap") return [{ label: "row-gap", raw: v.split(/\s+/)[0] }];
  if (VERTICAL_PROPS.has(prop)) return [{ label: prop, raw: v }];
  return [];
}

const onGrid = (px, unit) =>
  Math.abs(px % unit) < 1e-6 || Math.abs((px % unit) - unit) < 1e-6;

function snapTo(px, unit) {
  const lo = Math.floor(px / unit) * unit;
  return Math.abs(px - lo) <= Math.abs(lo + unit - px) ? lo : lo + unit;
}

/** 只认写死的 px 行高：比例值归 typography.md 管（1.2 / 1.4 / 1.7），不在这里判。 */
function lineHeightPx(raw) {
  const m = String(raw).trim().toLowerCase().match(/^([\d.]+)px$/);
  return m ? parseFloat(m[1]) : null;
}

/** 字号 Map → "11 / 12 / 14 / 26*"（* 表示只出现在豁免块里） */
function formatSizes(sizes) {
  return [...sizes.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([px, exempt]) => `${trimNum(px)}${exempt ? "*" : ""}`)
    .join(" / ");
}

/* ---------- TSX / JSX 的 class 扫描 ---------- */

const TW_SIZE_RE = /\btext-(?:\[([\d.]+)px\]|(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl))\b/g;
const TW_WEIGHT_RE = /\bfont-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)\b/g;
const TW_TRACKING_RE = /\btracking-(tighter|tight)\b/g;
const TW_ARB_SIZE_RE = /\btext-\[([\d.]+)(px|rem)\]/g;

function checkTsx(text, file) {
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    const lineNo = i + 1;
    if (/type-exempt/.test(line)) return;

    for (const m of line.matchAll(TW_ARB_SIZE_RE)) {
      const px = m[2] === "rem" ? parseFloat(m[1]) * ROOT_FONT : parseFloat(m[1]);
      if (!SCALE.includes(px)) {
        report(file, lineNo, "TYPE-001", "error",
          `text-[${m[1]}${m[2]}] = ${trimNum(px)}px 不在字阶 [${SCALE.join(" / ")}]`);
      }
    }
    for (const m of line.matchAll(TW_SIZE_RE)) {
      if (m[1]) continue; // 已由上面的任意值规则处理
      const px = TW_SIZE[m[2]];
      if (!SCALE.includes(px)) {
        report(file, lineNo, "TYPE-001", "error",
          `text-${m[2]} = ${px}px 不在字阶；规范映射表要求改成 ${SCALE.reduce((a, b) => (Math.abs(b - px) < Math.abs(a - px) ? b : a))}px`);
      }
    }
    for (const m of line.matchAll(TW_WEIGHT_RE)) {
      const w = TW_WEIGHT[m[1]];
      if (!WEIGHTS.includes(w)) {
        report(file, lineNo, "TYPE-002", "error", `font-${m[1]} = ${w}，不在 [${WEIGHTS.join(" / ")}]`);
      }
    }
    for (const m of line.matchAll(TW_TRACKING_RE)) {
      report(file, lineNo, "TYPE-005", "warn",
        `tracking-${m[1]} 会打出负字距——中文标题禁止使用（拉丁 display 用 -0.02em 时请写 tracking-[-0.02em]）`);
    }
  });
}

/* ---------- 按文件分派 ---------- */

function checkFile(abs) {
  const ext = extname(abs).toLowerCase();
  const text = readFileSync(abs, "utf8");
  const file = relative(process.cwd(), abs).replace(/\\/g, "/");

  if (ext === ".css") {
    const sizes = checkCssBlocks(parseCss(text, file, 1), []);
    return { file, sizes };
  }

  if (ext === ".html") {
    const { elements, styles } = parseHtml(text);
    const sizes = new Map();
    const merge = (map) => {
      for (const [px, exempt] of map) sizes.set(px, (sizes.get(px) ?? true) && exempt);
    };
    for (const s of styles) merge(checkCssBlocks(parseCss(s.css, file, s.line), elements));
    // 内联 style 属性
    const inline = [];
    for (const m of text.matchAll(/style\s*=\s*"([^"]*)"/g)) {
      const line = 1 + countLines(text.slice(0, m.index));
      inline.push({ file, selector: `[inline @${line}]`, body: m[1], line });
    }
    merge(checkCssBlocks(inline, elements));

    if (sizes.size > MAX_SIZES_PER_PAGE) {
      report(file, 1, "PAGE-001", "warn",
        `这一页用了 ${sizes.size} 种字号（${formatSizes(sizes)}），上限是 ${MAX_SIZES_PER_PAGE}`);
    }

    // TYPE-007 引用了 Inter / JetBrains Mono 却没加载（typography.md §9 的原坑）
    if (/["']?\b(Inter|JetBrains Mono)\b/i.test(text) && !/@font-face|woff2|fontsource/.test(text)) {
      report(file, 1, "TYPE-007", "warn",
        `字体栈写了 Inter / JetBrains Mono，但这份文件没有 @font-face 也没有 woff2 —— 实际渲染会是系统字体，字体结论不可信`);
    }
    return { file, sizes };
  }

  if (ext === ".tsx" || ext === ".jsx") {
    checkTsx(text, file);
    return { file, sizes: new Set() };
  }

  return null;
}

/* ---------- 收集目标文件 ---------- */

const SKIP_DIRS = new Set(["node_modules", "dist", ".git", "vendor"]);

function collect(target) {
  let st;
  try {
    st = statSync(target);
  } catch {
    console.error(`找不到路径：${target}`);
    process.exit(2);
  }
  if (st.isFile()) return [target];
  const out = [];
  for (const entry of readdirSync(target, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || SKIP_DIRS.has(entry.name)) continue;
    const full = join(target, entry.name);
    if (entry.isDirectory()) out.push(...collect(full));
    else if ([".css", ".html", ".tsx", ".jsx"].includes(extname(entry.name).toLowerCase())) out.push(full);
  }
  return out;
}

/* ---------- CLI ---------- */

const argv = process.argv.slice(2);
const flags = new Set(argv.filter((a) => a.startsWith("--")));
const args = argv.filter((a) => !a.startsWith("--"));

if (flags.has("--help") || flags.has("-h")) {
  console.log(`用法：node scripts/check-typography.mjs [路径...] [--json] [--quiet]

默认检查 apps/web/src 与 apps/web/index.html。
规则来源：docs/spec/design/typography.md。
退出码：0 通过；1 有 error；2 路径不存在。`);
  process.exit(0);
}

const targets = args.length ? args.map((a) => resolve(a)) : [resolve("src"), resolve("index.html")];

const files = targets.flatMap(collect).filter(Boolean);
const pageSizes = [];
for (const f of files) {
  const r = checkFile(f);
  if (r && r.sizes.size) pageSizes.push(r);
}

const errors = findings.filter((f) => f.severity === "error");
const warns = findings.filter((f) => f.severity === "warn");

if (flags.has("--json")) {
  console.log(JSON.stringify({ errors: errors.length, warnings: warns.length, findings }, null, 2));
} else if (!flags.has("--quiet")) {
  const byFile = new Map();
  for (const f of findings) {
    if (!byFile.has(f.file)) byFile.set(f.file, []);
    byFile.get(f.file).push(f);
  }
  for (const [file, list] of [...byFile].sort()) {
    console.log(`\n${file}`);
    for (const f of list.sort((a, b) => a.line - b.line)) {
      const mark = f.severity === "error" ? "✗" : "!";
      console.log(`  ${mark} ${String(f.line).padStart(4)}  ${f.rule}  ${f.message}`);
    }
  }

  const sizeSummary = pageSizes
    .map((p) => `  ${p.file}: ${formatSizes(p.sizes)}`)
    .join("\n");
  if (sizeSummary) console.log(`\n字号清单\n${sizeSummary}`);

  console.log(`\n${files.length} 个文件 · ${errors.length} 个 error · ${warns.length} 个 warning`);
  if (!findings.length) console.log("排版检查通过");
}

process.exit(errors.length ? 1 : 0);
