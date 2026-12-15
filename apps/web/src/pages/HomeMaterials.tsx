import { useEffect, useState, type ReactNode } from 'react';
import { ChevronRight, FileText } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';
import { useApp } from '@/app/store';
import { Button } from '@/components/ui/button';
import { loadMaterials, wikiSearch, type MaterialGroup, type MaterialResult } from '@/modules/courses/materials';
import { CourseMaterialBrowser } from '@/modules/courses/CourseMaterialBrowser';

export function HomeMaterials({ groups, hidden, hideButton, mobile }: {
  mobile: boolean;
  groups: MaterialGroup[]; hidden: string[]; hideButton: (item: { id: string; title: string }) => ReactNode;
}) {
  const { api } = useApp();
  const { pathname, search, hash, state } = useLocation();
  const navigate = useNavigate();
  const selectedCourse = state?.homeMaterialsCourse;
  const [expanded, setExpanded] = useState(() => Boolean(selectedCourse));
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

  const retry = failed ? <p className="text-ink-2">{failed} 门资料未加载完整
      <Button size="sm" variant="ghost" disabled={!!pending} onClick={() => {
        const failedGroups = groups.filter(group => results.get(group.name)?.failed);
        setQueue(failedGroups);
        setResults(new Map([...results].filter(([, result]) => !result.failed)));
      }}>重试</Button>
    </p> : null;
  if (mobile && !expanded) {
    const preview = ready.map(({ group, items }) => ({ group, item: items[0] })).slice(0, 3);
    return <section key="preview" className="material-view" aria-labelledby="brief-resources">
      <div className="brief-heading">
        <h2 id="brief-resources">学习资源</h2>
        <button type="button" aria-expanded={false} onClick={() => setExpanded(true)}>全部资料 <ChevronRight /></button>
      </div>
      {retry}
      {preview.length ? <ul className="brief-resources">
        {preview.map(({ group, item }) => <li key={group.name}>
          <a href={item.url} target="_blank" rel="noreferrer">
            <FileText aria-hidden />
            <span className="line-clamp-2 min-w-0 wrap-anywhere font-medium">{item.title}</span>
          </a>
          {hideButton({ id: `material:${item.id}`, title: item.title })}
        </li>)}
      </ul> : pending ? <p role="status" className="text-sm text-ink-2">正在查找课程资料…</p>
        : <ul className="brief-resources">
          {groups.slice(0, 3).map(group => <li key={group.name}>
            <a href={wikiSearch(group.name)} target="_blank" rel="noreferrer">
              <FileText aria-hidden />
              <span className="min-w-0 flex-1 wrap-anywhere">{group.name}</span>
              <span className="shrink-0 text-[13px] text-ink-2">搜 1037wiki ↗</span>
            </a>
          </li>)}
        </ul>}
    </section>;
  }

  return <section key="all" className={mobile ? 'material-view text-sm' : 'mt-4 border-t border-line/45 pt-3 text-sm'}>
    {mobile ? <div className="brief-heading">
      <h2>学习资源</h2>
      <button type="button" aria-expanded onClick={() => setExpanded(false)}>收起 <ChevronRight className="-rotate-90" /></button>
    </div> : <h3 className="font-semibold">本学期资料</h3>}
    {!mobile ? <p className="mt-1 text-ink-2" role="status">{groups.some(group => group.id)
      ? `${ready.length} 门有推荐 · 共 ${groups.length} 门${pending ? ` · 正在查找 ${pending} 门` : ''}`
      : '按课程名在 1037wiki 查找资料'}</p> : null}
    {retry}
    {visible.map(({ group, items, result }) => <div key={group.name} className="mt-2">
      <div className="flex items-center justify-between gap-2">
        <h4 className="min-w-0 wrap-anywhere font-medium">{group.name}</h4>
        {group.id ? <CourseMaterialBrowser id={group.id} name={group.name} manual={group.manual} backLabel="返回学习资源"
          trigger={<Button type="button" size="sm" variant="ghost" aria-label={`查看${group.name}全部资料`} className="min-h-11 gap-1 lg:min-h-8">
            <span className="lg:hidden">全部资料</span>
            <ChevronRight aria-hidden className="lg:hidden" />
            <span className="hidden lg:inline">查看全部资料</span>
          </Button>}
          open={selectedCourse === group.name} onOpenChange={(open) => {
            if (open) {
              void navigate({ pathname, search, hash }, { state: { ...state, homeMaterialsCourse: group.name } });
            } else {
              void navigate(-1);
            }
          }} /> : <a className="inline-flex min-h-11 shrink-0 items-center hover:underline"
            href={wikiSearch(group.name)} target="_blank" rel="noreferrer">搜 1037wiki ↗</a>}
      </div>
      {items.length ? <ul className="dashboard-list">{items.map(item => <li key={item.id} className="dashboard-row">
        <a className="min-w-0 wrap-anywhere hover:underline" href={item.url} target="_blank" rel="noreferrer">{item.title}</a>
        {hideButton({ id: `material:${item.id}`, title: item.title })}
      </li>)}</ul> : group.id ? <p className="text-ink-2">{!result ? '正在查找…' : result.failed ? '暂时无法获取资料' :
        result.items.length ? '推荐已隐藏' : '暂无匹配推荐'}</p> : null}
    </div>)}
    {!mobile && rows.length > 3 ? <Button variant="outline" size="sm" className="mt-3 w-full" aria-expanded={expanded}
      onClick={() => setExpanded(value => !value)}>{expanded ? '收起' : `展开全部 ${rows.length} 门课程`}</Button> : null}
  </section>;
}
