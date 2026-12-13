import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { transformWithOxc } from 'vite';

const source = await readFile(new URL('../src/modules/courses/materials.ts', import.meta.url), 'utf8');
const { code } = await transformWithOxc(source, 'materials.ts');
const { loadMaterials, materialGroups, rankMaterials } = await import('data:text/javascript,' + encodeURIComponent(code));

test('同名课程优先使用同步编号，保留手动课和未绑定时的搜索入口', () => {
  const courses = [
    { name: '数学（上）', id: 'manual-1', source: 'manual' },
    { name: '数学 (上)', syncedId: 'sync' },
    { name: '物理', id: 'manual-2', source: 'manual' },
  ];
  assert.deepEqual(materialGroups(courses, true).map(x => x.id), ['sync', 'manual-2']);
  assert.ok(materialGroups(courses, false).every(x => !x.id));
});

test('相关度、下载量、更新时间依次排序，删除重复及无关项', () => {
  const item = (id, matchScore, downloadCount, year) => ({ id, matchScore, downloadCount, updatedAt: year + '-01-01' });
  assert.deepEqual(rankMaterials([
    item('a', 1, 5, 2025), item('b', 3, 1, 2023), item('c', 1, 5, 2026),
    item('d', 1, 8, 2024), item('a', 1, 1, 2023), item('x', 0, 99, 2026),
  ]).map(x => x.id), ['b', 'd', 'c', 'a']);
});

test('全量查课，限制并发，单课失败继续，翻页失败保留已有结果', async () => {
  const groups = Array.from({ length: 9 }, (_, i) => ({ id: String(i), name: String(i), manual: i === 8 }));
  let active = 0, peak = 0;
  const results = new Map(), paths = [];
  await loadMaterials(async path => {
    paths.push(path);
    peak = Math.max(++active, peak);
    await new Promise(resolve => setTimeout(resolve, 1));
    active--;
    if (path.includes('/1/') || path.includes('/2/') && path.includes('page=2')) throw Error();
    return { items: [{ id: path, matchScore: 1 }], hasMore: true };
  }, groups, new AbortController().signal, (name, result) => results.set(name, result));
  assert.equal(peak, 3);
  assert.equal(results.size, 9);
  assert.equal(results.get('1').failed, true);
  assert.equal(results.get('2').items.length, 1);
  assert.equal(results.get('8').items.length, 3);
  assert.ok(paths.some(path => path.includes('/8/') && path.includes('source=manual')));
});
