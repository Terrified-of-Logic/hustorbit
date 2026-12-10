import { useState } from 'react';
import type { CourseRecord } from '@hustorbit/rules';
import { describeError } from '@/app/api';
import { courseMembershipID, useAcademicCatalog } from '@/app/academic-data';
import { useResource } from '@/app/resources';
import { useApp } from '@/app/store';
import { SectionCard } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function CurriculumMemberships({ courses }: { courses: CourseRecord[] }) {
  const { details, memberships, assigned, assign } = useAcademicCatalog();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string>();
  const pending = courses.filter((course) => !course.moduleId);
  if (!details.data) return null;
  return <SectionCard title="课程归属" description="核对待归属课程，也可更改已匹配的模块">
    {memberships.error || error ? <p role="alert">{error || memberships.error} <Button size="sm" onClick={memberships.reload}>重试</Button></p> : null}
    {courses.length > 0 ? <details className="space-y-2" open={pending.length > 0 || undefined}>
      <summary className="cursor-pointer text-sm">{pending.length} 门待核对 · 展开课程</summary>
      <ul className="divide-y">
        {[...pending, ...courses.filter((course) => course.moduleId)].map((course) => {
          const id = courseMembershipID(course);
          return <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm" key={course.id}>
            <span>{course.name} {course.term}</span>
            <select aria-label={`${course.name}所属模块`} className="max-w-full rounded border bg-background p-1"
              value={assigned.get(id) ?? ''} disabled={Boolean(busy) || memberships.loading} onChange={async (event) => {
                setBusy(course.id); setError('');
                try { await assign(id, event.target.value); }
                catch (cause) { setError(describeError(cause)); }
                finally { setBusy(undefined); }
              }}>
              <option value="">{course.moduleId && !assigned.get(id)
                ? `自动匹配：${details.data?.modules.find((module) => module.id === course.moduleId)?.name ?? '培养方案'}` : '使用自动匹配'}</option>
              {details.data?.modules.map((module) => <option key={module.id} value={module.id}>{module.name}</option>)}
            </select>
          </li>;
        })}
      </ul>
    </details> : <p className="text-sm text-muted-foreground">添加课程后可确认所属模块。</p>}
  </SectionCard>;
}

export function ExtracurricularCredits() {
  const { account, api } = useApp();
  const { details } = useAcademicCatalog();
  const required = details.data?.extracurricular;
  const path = details.data ? `/curricula/${encodeURIComponent(details.data.id)}/extracurricular-credits` : '';
  const list = useResource<{ items: { id: string; name: string; credits: number; pool: 'required' | 'elective' }[] }>(
    api, path && required ? path : null, account?.id);
  const [name, setName] = useState('');
  const [credits, setCredits] = useState('');
  const [pool, setPool] = useState('required');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!required) return null;
  const items = list.data?.items ?? [];
  const total = (pool: string) => items.filter((item) => item.pool === pool).reduce((sum, item) => sum + item.credits, 0);

  async function save(id?: string) {
    setBusy(true); setError('');
    try {
      if (id) await api(`${path}/${encodeURIComponent(id)}`, { method: 'DELETE' });
      else { await api(path, { method: 'POST', body: { name, credits: Number(credits), pool } }); setName(''); setCredits(''); }
      list.reload();
    } catch (cause) { setError(describeError(cause)); }
    finally { setBusy(false); }
  }
  return <SectionCard title="课外学分" description="按已认定的活动或实践记录填写，单独核对课外门槛">
    <p className="text-sm">必修 {total('required')}/{required.requiredCredits} 学分 · 选修 {total('elective')}/{required.electiveMinCredits} 学分</p>
    <form className="mt-3 space-y-2" onSubmit={(event) => { event.preventDefault(); void save(); }}>
      <fieldset className="grid gap-2 sm:grid-cols-3" disabled={busy}>
        <Label className="flex flex-col items-start">活动名称<Input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></Label>
        <Label className="flex flex-col items-start">活动学分<Input required type="number" min="0.5" max="20" step="any" value={credits} onChange={(event) => setCredits(event.target.value)} /></Label>
        <Label className="flex flex-col items-start">课外类别<select className="rounded border bg-background p-1" value={pool} onChange={(event) => setPool(event.target.value)}>
          <option value="required">课外必修</option><option value="elective">课外选修</option>
        </select></Label>
      </fieldset>
      <Button size="sm" disabled={busy}>添加课外学分</Button>
    </form>
    {list.error || error ? <p role="alert">{error || list.error} <Button size="sm" onClick={list.reload}>重试</Button></p> : null}
    <ul className="divide-y">{items.map((item) => <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm" key={item.id}>
      <span>{item.name} · {item.credits} 学分 · {item.pool === 'required' ? '必修' : '选修'}</span>
      <Button size="sm" variant="ghost" disabled={busy} aria-label={`删除学分记录 ${item.name}`} onClick={() => void save(item.id)}>删除</Button>
    </li>)}</ul>
  </SectionCard>;
}
