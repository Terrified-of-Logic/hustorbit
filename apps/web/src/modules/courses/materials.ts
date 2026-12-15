import type { CourseRecord } from '@hustorbit/rules';
import type { ApiRequest } from '@/app/api';

export type Material = {
  id: string; title: string; url: string; category?: string;
  matchScore: number; downloadCount: number; updatedAt: string;
};
export type MaterialPage = { items: Material[]; hasMore: boolean };
export type MaterialGroup = { name: string; id?: string; manual: boolean };
export type MaterialResult = { items: Material[]; failed?: boolean };

export function wikiSearch(name: string) {
  const keyword = name.replace(/[（(][^）)]*[）)]/g, '').replace(/[（(].*$/, '').trim().replace(/[上下]$/, '').trim() || name;
  return `https://1037.wiki/search?q=${encodeURIComponent(keyword)}`;
}

export function materialGroups(courses: CourseRecord[], connected: boolean) {
  const groups = new Map<string, MaterialGroup>();
  for (const course of courses) {
    const name = course.name.trim();
    const key = name.normalize('NFKC').replace(/\s/g, '').toLowerCase();
    const manual = course.source === 'manual' && !course.syncedId;
    const id = connected ? (manual ? course.id : course.syncedId) : undefined;
    const previous = groups.get(key);
    if (key && (!previous || (!previous.id && id) || (previous.manual && !manual && id))) {
      groups.set(key, { name, id, manual });
    }
  }
  return Array.from(groups.values());
}

export function materialsPath(id: string, manual: boolean, page: number) {
  return `/courses/${encodeURIComponent(id)}/materials?page=${page}&pageSize=20${manual ? '&source=manual' : ''}`;
}

export function rankMaterials(items: Material[]) {
  const sorted = items.filter(item => item.matchScore > 0).sort((a, b) =>
    b.matchScore - a.matchScore || b.downloadCount - a.downloadCount ||
    Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  const ids = new Set<string>();
  return sorted.filter(item => {
    if (ids.has(item.id)) return false;
    ids.add(item.id);
    return true;
  });
}

// Keep requests bounded even with a large timetable. A failed page preserves earlier results.
export async function loadMaterials(api: ApiRequest, groups: MaterialGroup[], signal: AbortSignal,
  publish: (name: string, result: MaterialResult) => void) {
  const queue = groups.filter(group => group.id);
  async function worker() {
    while (!signal.aborted) {
      const group = queue.shift();
      if (!group?.id) return;
      let items: Material[] = [];
      try {
        for (let page = 1; page <= 3; page++) {
          const result = await api<MaterialPage>(materialsPath(group.id, group.manual, page),
            { signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]) });
          if (signal.aborted) return;
          items = rankMaterials([...items, ...result.items]);
          if (!result.hasMore || items.length >= 5) break;
        }
        publish(group.name, { items });
      } catch {
        if (!signal.aborted) publish(group.name, { items, failed: true });
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(3, queue.length) }, worker));
}
