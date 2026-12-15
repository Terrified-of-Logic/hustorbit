#!/usr/bin/env node
/**
 * 构建产物体积预算。
 * 只统计静态 import 形成的首屏 JS；动态 import 的 ChatMarkdown / Zod 等不在此列。
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const assetsDir = fileURLToPath(new URL('../dist/assets', import.meta.url));
if (!fs.existsSync(assetsDir)) {
  console.error('未找到 apps/web/dist/assets，请先运行 pnpm --filter @hustorbit/web build');
  process.exit(1);
}

const files = fs.readdirSync(assetsDir).filter((file) => file.endsWith('.js'));
const graph = new Map();
for (const file of files) {
  const source = fs.readFileSync(path.join(assetsDir, file), 'utf8');
  const imports = [...source.matchAll(/(?:from|import)\s*["']\.\/([^"']+\.js)["']/g)].map((match) => match[1]);
  graph.set(file, [...new Set(imports)]);
}

const rawSize = (file) => fs.statSync(path.join(assetsDir, file)).size;
const gzipSize = (file) => zlib.gzipSync(fs.readFileSync(path.join(assetsDir, file))).length;
const kb = (bytes) => (bytes / 1000).toFixed(1);

function initialFiles(start) {
  const seen = new Set();
  const stack = [start];
  while (stack.length) {
    const file = stack.pop();
    if (!file || seen.has(file) || !graph.has(file)) continue;
    seen.add(file);
    for (const next of graph.get(file) ?? []) stack.push(next);
  }
  return [...seen];
}

function findChunk(prefix) {
  return files.find((file) => file.startsWith(prefix));
}

const checks = [
  { label: '入口 JS', value: () => {
    const entry = findChunk('index-');
    if (!entry) throw new Error('未找到入口 index-*.js');
    return { raw: rawSize(entry), gzip: gzipSize(entry), files: [entry] };
  }, maxRaw: 550, maxGzip: 175 },
  { label: '落地页首屏 JS', prefix: 'Landing-', maxGzip: 200 },
  { label: '工作台首页首屏 JS', prefix: 'Home-', maxGzip: 210 },
  { label: '登录页首屏 JS', prefix: 'Auth-', maxGzip: 215 },
  { label: '星伴页首屏 JS', prefix: 'ChatPage-', maxGzip: 205 },
  // 画像/账号与 Onboarding 需要加载 RHF + Zod resolver（2026-12-15 表单迁移）。
  { label: '个人设置首屏 JS', prefix: 'Account-', maxGzip: 240 },
  { label: 'Onboarding 首屏 JS', prefix: 'Onboarding-', maxGzip: 230 },
  { label: 'ChatMarkdown 延迟 chunk', prefix: 'ChatMarkdown-', maxGzip: 150, only: true },
  { label: 'ChatMarkdownMath 延迟 chunk', prefix: 'ChatMarkdownMath-', maxGzip: 110, only: true },
];

let failed = false;
for (const check of checks) {
  let entry;
  try {
    entry = check.value?.();
  } catch (error) {
    console.error(`${check.label}: ${error instanceof Error ? error.message : String(error)}`);
    failed = true;
    continue;
  }
  let chunkFiles;
  if (entry) {
    chunkFiles = entry.files;
  } else {
    const start = findChunk(check.prefix);
    if (!start) {
      console.error(`${check.label}: 未找到 ${check.prefix}*.js`);
      failed = true;
      continue;
    }
    chunkFiles = check.only ? [start] : initialFiles(start);
  }
  const raw = entry?.raw ?? chunkFiles.reduce((sum, file) => sum + rawSize(file), 0);
  const gzip = entry?.gzip ?? chunkFiles.reduce((sum, file) => sum + gzipSize(file), 0);
  const over = (check.maxRaw && raw > check.maxRaw * 1024) || gzip > check.maxGzip * 1024;
  console.log(`${over ? '✗' : '✓'} ${check.label}: ${kb(raw)} kB raw / ${kb(gzip)} kB gzip（预算 ${check.maxGzip} kB gzip${check.maxRaw ? `，${check.maxRaw} kB raw` : ''}）`);
  if (over) failed = true;
}

if (failed) process.exit(1);
