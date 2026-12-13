import { useEffect, useState, type ReactNode } from 'react';
import { useApp } from '@/app/store';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { CourseResources } from '@/modules/courses/CourseResources';
import { loadMaterials, wikiSearch, type MaterialGroup, type MaterialResult } from '@/modules/courses/materials';

function AllMaterials({ group }: { group: MaterialGroup }) {
  if (!group.id) return <a className="shrink-0 hover:underline" href={wikiSearch(group.name)} target="_blank" rel="noreferrer">搜 1037wiki ↗</a>;
  return <Sheet>
    <SheetTrigger asChild><Button size="sm" variant="ghost" aria-label={`查看${group.name}全部资料`}>查看全部资料</Button></SheetTrigger>
    <SheetContent side="right" className="w-full! max-w-[480px]! gap-0 p-0">
      <SheetHeader className="shrink-0 border-b pr-14">
        <SheetTitle>{group.name} · 课程资料</SheetTitle>
        <SheetDescription>1037wiki 搜索结果，含已隐藏的推荐</SheetDescription>
      </SheetHeader>
      <div className="min-h-0 overflow-y-auto p-4">
        <CourseResources id={group.id} mode="materials" manual={group.manual} />
        <a className="mt-4 inline-block text-sm underline" href={wikiSearch(group.name)} target="_blank" rel="noreferrer">去 1037wiki 搜索 ↗</a>
      </div>
    </SheetContent>
  </Sheet>;
}

export function HomeMaterials({ groups, hidden, hideButton }: {
  groups: MaterialGroup[]; hidden: string[]; hideButton: (item: { id: string; title: string }) => ReactNode;
}) {
  const { api } = useApp();
  const [expanded, setExpanded] = useState(false);
  const [results, setResults] = useState(new Map<string, MaterialResult>());
  // Home remounts this component when the account or course list changes.
  const [queue, setQueue] = useState(groups);
  useEffect(() => {
    const controller = new AbortController();
    void loadMaterials(api, queue, controller.signal,
      (name, result) => setResults(previous => new Map(previous).set(name, result)));
    return () => controller.abort();
  }, [api, queue]);

  const rows = groups.map(group => {
    const result = results.get(group.name);
    const items = result?.items.filter(item => !hidden.includes(`material:${item.id}`)).slice(0, 3) ?? [];
    return { group, result, items };
  });
  const ready = rows.filter(row => row.items.length);
  const pending = rows.filter(row => row.group.id && !row.result).length;
  const failed = rows.filter(row => row.result?.failed).length;
  const visible = expanded ? rows : [...ready, ...rows.filter(row => !row.items.length)].slice(0, 3);

  return <section className="mt-4 border-t border-line/45 pt-3 text-sm">
    <h3 className="font-semibold">本学期资料</h3>
    <p className="mt-1 text-ink-2" role="status">{groups.some(group => group.id)
      ? `${ready.length} 门有推荐 · 共 ${groups.length} 门${pending ? ` · 正在查找 ${pending} 门` : ''}`
      : '按课程名在 1037wiki 查找资料'}</p>
    {failed ? <p className="text-ink-2">{failed} 门资料未加载完整
      <Button size="sm" variant="ghost" disabled={!!pending} onClick={() => {
        const failedGroups = groups.filter(group => results.get(group.name)?.failed);
        setQueue(failedGroups);
        setResults(new Map([...results].filter(([, result]) => !result.failed)));
      }}>重试</Button>
    </p> : null}
    {visible.map(({ group, items, result }) => <div key={group.name} className="mt-2">
      <div className="flex items-center justify-between gap-2">
        <h4 className="min-w-0 wrap-anywhere font-medium">{group.name}</h4>
        <AllMaterials group={group} />
      </div>
      {items.length ? <ul className="dashboard-list">{items.map(item => <li key={item.id} className="dashboard-row">
        <a className="min-w-0 wrap-anywhere hover:underline" href={item.url} target="_blank" rel="noreferrer">{item.title}</a>
        {hideButton({ id: `material:${item.id}`, title: item.title })}
      </li>)}</ul> : group.id ? <p className="text-ink-2">{!result ? '正在查找…' : result.failed ? '暂时无法获取资料' :
        result.items.length ? '推荐已隐藏' : '暂无匹配推荐'}</p> : null}
    </div>)}
    {rows.length > 3 ? <Button variant="outline" size="sm" className="mt-3 w-full" aria-expanded={expanded}
      onClick={() => setExpanded(value => !value)}>{expanded ? '收起' : `展开全部 ${rows.length} 门课程`}</Button> : null}
  </section>;
}
