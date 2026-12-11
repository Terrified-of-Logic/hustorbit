import { useState } from 'react';
import { Link } from 'react-router';
import { useBingyan, useData } from '@/app/store';
import { FieldSelect } from '@/components/FieldSelect';
import { SectionCard } from '@/components/common';
import { Button } from '@/components/ui/button';

function teachingWeek(today: string, startDate: string, endDate: string, weeks: number) {
  if (today < startDate || today > endDate) return undefined;
  const start = new Date(`${startDate}T00:00:00Z`);
  const date = Date.parse(`${today}T00:00:00Z`);
  const day = 86_400_000;
  const monday = start.valueOf() - ((start.getUTCDay() + 6) % 7) * day;
  const week = 1 + Math.floor((date - monday) / (7 * day));
  return week >= 1 && week <= weeks ? week : undefined;
}

export function Timetable() {
  const { feed, terms, termId, setTermId, status } = useBingyan();
  const { today } = useData();
  const term = feed.data?.term;
  const [selection, setSelection] = useState({ term: '', week: 1 });
  const currentWeek = term?.current ? teachingWeek(today, term.startDate, term.endDate, term.weeks) : undefined;
  const week = term && term.id === selection.term ? selection.week : currentWeek ?? 1;
  const lessons = (feed.data?.schedule ?? []).flatMap((course) => (course.lessons ?? [])
    .filter((lesson) => lesson.weeks.includes(week)).map((lesson) => ({ course, lesson })))
    .sort((a, b) => a.lesson.weekday - b.lesson.weekday || a.lesson.startPeriod - b.lesson.startPeriod);
  const weekdays = ['一', '二', '三', '四', '五', '六', '日'];
  if (status !== 'connected') return <SectionCard title="本周课表" accent="course"
    actions={<Button asChild size="sm" variant="outline"><Link to="/app/courses">连接冰岩</Link></Button>} >
    <p className="text-sm text-muted-foreground">连接冰岩后查看本周课程。</p>
  </SectionCard>;
  return <SectionCard title={currentWeek === week ? '本周课表' : '同步课表'} accent="course" actions={<Button size="sm" variant="outline" onClick={feed.reload}>刷新课表</Button>}>
    <div className="flex flex-wrap gap-3 text-sm">
      <FieldSelect className="w-auto min-w-32" label="同步学期" value={termId} onChange={setTermId}
        options={[{ value: '', label: '当前学期' }, ...(terms.data?.terms ?? []).map((item) => ({ value: item.id, label: item.name }))]} />
      {term ? <FieldSelect className="w-auto min-w-28" label="课表周次" value={String(week)}
        onChange={(next) => setSelection({ term: term.id, week: Number(next) })}
        options={Array.from({ length: term.weeks }, (_, index) => ({ value: String(index + 1), label: `第 ${index + 1} 周${index + 1 === currentWeek ? ' · 本周' : ''}` }))} /> : null}
    </div>
    {feed.loading ? <p role="status" className="mt-2">正在同步课表…</p> : null}
    {feed.error || terms.error ? <p role="alert" className="mt-2">{feed.error ?? terms.error}。可重新授权冰岩，或手动添加课程。</p> : null}
    {feed.data?.notice ? <p role="status" className="mt-2">{feed.data.notice.code === 'BINGYAN_RATE_LIMITED' ? '冰岩请求受限，当前显示缓存数据。' : '冰岩暂不可用，当前显示缓存数据。'}</p> : null}
    {feed.data && !term ? <p className="mt-2 text-sm">未同步当前学期。可选择已同步的学期，或在 Hustoday 同步后刷新。</p> : null}
    {term && !lessons.length ? <p className="mt-3 text-sm text-muted-foreground">第 {week} 周暂无课程</p> : null}
    {term && lessons.length ? <div className="mt-3 grid gap-2 sm:grid-cols-2 md:grid-cols-4 2xl:grid-cols-7">
      {weekdays.map((day, index) => <div key={day} className="space-y-2 border border-line p-2 text-sm">
        <h3 className="font-medium">周{day}</h3>
        {lessons.filter(({ lesson }) => lesson.weekday === index + 1).map(({ course, lesson }, row) => (
          <div key={row} className="border-t border-line pt-1">
            <p>{course.name} {course.custom ? '（自定义）' : ''}</p>
            <p className="text-xs text-muted-foreground">{lesson.startPeriod}–{lesson.endPeriod} 节 {lesson.location} {lesson.teacher}</p>
          </div>
        ))}
      </div>)}
    </div> : null}
  </SectionCard>;
}
