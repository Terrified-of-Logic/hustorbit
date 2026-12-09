import { useMemo, useState } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import { ExternalLink, Trash2 } from 'lucide-react';
import { loadPolicy } from '@hustorbit/data';
import { courseLeverage, estimateScore, reviewPriority } from '@hustorbit/rules';
import type { CourseCategory, CourseRecord, Difficulty } from '@hustorbit/rules';
import { useBingyan, useProfile, useSettings } from '@/app/store';
import { EmptyState, PageHeader, SampleTag, ScoreRing, SectionCard, StateBanner } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { dateTime, score, signed } from '@/lib/format';

const CATEGORIES: CourseCategory[] = ['必修', '限选', '任选', '实践'];
const DIFFICULTIES: Difficulty[] = ['吃力', '正常', '轻松'];

/** 外链：课程评价和 1037wiki 资料。地址用课程上给的原样，不拼搜索页。 */
function CourseLink({ href, children }: { href?: string; children: string }) {
  if (!href) return <span className="text-muted-foreground">—</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title={href}
      className="inline-flex items-center gap-1 text-success-ink underline-offset-4 hover:underline"
    >
      {children}
      <ExternalLink className="size-3" />
    </a>
  );
}

function ScoreCell({ course }: { course: CourseRecord }) {
  if (course.score !== null) return <span className="tabular-nums">{score(course.score)}</span>;
  return (
    <div className="space-y-0.5">
      <div className="text-muted-foreground">在修</div>
      <div className="text-xs text-muted-foreground tabular-nums">估计 {Math.round(estimateScore(course))}</div>
    </div>
  );
}

function LeverageCell({ counted, value, note }: { counted: boolean; value: number; note: string }) {
  if (!counted) {
    return (
      <span className="text-muted-foreground" title={note}>
        不计入加权
      </span>
    );
  }
  return <span className="tabular-nums">提高 10 分 → 总加权 {signed(value)}</span>;
}

function DifficultyCell({ course, onChange }: { course: CourseRecord; onChange: (id: string, difficulty: Difficulty) => void }) {
  if (course.status !== 'in_progress') return <span className="text-muted-foreground">—</span>;
  const current = course.difficulty ?? '正常';
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label={`${course.name}的吃力程度`}>
      {DIFFICULTIES.map((level) => (
        <Button
          key={level}
          type="button"
          size="xs"
          variant={current === level ? 'default' : 'outline'}
          aria-pressed={current === level}
          onClick={() => onChange(course.id, level)}
        >
          {level}
        </Button>
      ))}
    </div>
  );
}

function DeleteButton({ course, onRemove }: { course: CourseRecord; onRemove: (id: string) => void }) {
  if (course.source !== 'manual') return null;
  return (
    <Button type="button" variant="ghost" size="icon-sm" aria-label={`删除 ${course.name}`} onClick={() => onRemove(course.id)}>
      <Trash2 />
    </Button>
  );
}

export function CoursesPage() {
  const { profile } = useProfile();
  const { target } = useSettings();
  const { status, keyMasked, updatedAt, bingyanCourses, courses, connect, disconnect, addManualCourse, removeManualCourse, setDifficulty } =
    useBingyan();

  const [key, setKey] = useState('');
  const [keyError, setKeyError] = useState<string | null>(null);
  const [reconnecting, setReconnecting] = useState(false);
  const [name, setName] = useState('');
  const [credits, setCredits] = useState('');
  const [category, setCategory] = useState<CourseCategory>('必修');
  const [scoreText, setScoreText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);

  const policy = useMemo(() => (profile ? loadPolicy(profile.college) : null), [profile]);
  const leverage = useMemo(() => (policy ? courseLeverage(courses, policy) : {}), [courses, policy]);
  const review = useMemo(() => (policy ? reviewPriority(courses, policy, { target }) : []), [courses, policy, target]);
  // 在修的排前面，再按学期从近到远。手动课程跟在同学期的后面。
  const ordered = useMemo(
    () =>
      [...courses].sort(
        (a, b) => Number(a.status !== 'in_progress') - Number(b.status !== 'in_progress') || b.semester - a.semester,
      ),
    [courses],
  );

  if (!profile || !policy) return null;

  const inProgress = courses.filter((course) => course.status === 'in_progress').length;

  const submitKey = () => {
    const reason = connect(key);
    if (reason) {
      setKeyError(reason);
      return;
    }
    setKeyError(null);
    setKey('');
    setReconnecting(false);
  };

  const dropConnection = () => {
    disconnect();
    setReconnecting(false);
    setKeyError(null);
  };

  const submitCourse = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError('请填写课程名');
      return;
    }
    const creditsValue = Number(credits);
    if (credits.trim() === '' || !Number.isFinite(creditsValue) || creditsValue <= 0 || creditsValue > 20) {
      setFormError('学分需大于 0');
      return;
    }
    let scoreValue: number | null = null;
    if (scoreText.trim() !== '') {
      const parsed = Number(scoreText);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
        setFormError('成绩需在 0 到 100 之间，留空表示在修');
        return;
      }
      scoreValue = parsed;
    }
    addManualCourse({ name: trimmed, credits: creditsValue, category, score: scoreValue });
    setFormError(null);
    setAdded(scoreValue === null ? `已添加《${trimmed}》，按在修处理` : `已添加《${trimmed}》`);
    setName('');
    setCredits('');
    setScoreText('');
  };

  const edit = (setter: (value: string) => void) => (event: ChangeEvent<HTMLInputElement>) => {
    setter(event.target.value);
    setFormError(null);
    setAdded(null);
  };

  const enter = (submit: () => void) => (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') submit();
  };

  const listDescription =
    status === 'expired'
      ? `上次同步于 ${dateTime(updatedAt)} · 共 ${courses.length} 门`
      : status === 'rate_limited'
        ? `缓存数据，更新于 ${dateTime(updatedAt)} · 共 ${courses.length} 门`
        : `共 ${courses.length} 门 · 在修 ${inProgress} 门 · 已修 ${courses.length - inProgress} 门`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="课程"
        accent="course"
        variant="bar"
        description={
          status === 'disconnected' ? '连接冰岩后读取本学期课表和已修课程，也可以先手动添加' : '本学期课表、已修课程和每门课对总加权的拉动'
        }
        actions={
          status === 'connected' ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge>已连接</Badge>
              <span className="text-muted-foreground">上次同步 {dateTime(updatedAt)}</span>
              {keyMasked ? <span className="text-muted-foreground">{keyMasked}</span> : null}
            </div>
          ) : undefined
        }
      />

      {status === 'expired' ? (
        <StateBanner
          kind="warning"
          title="冰岩 Key 失效"
          description={`Key 已失效，无法读取新的课表和成绩。以下为上次同步（${dateTime(updatedAt)}）的数据，重新连接后更新。`}
          action={
            reconnecting ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[220px] flex-1 space-y-1.5">
                    <Label htmlFor="courses-reconnect-key">新的冰岩 Key</Label>
                    <Input
                      id="courses-reconnect-key"
                      type="password"
                      value={key}
                      autoComplete="off"
                      placeholder="在 open.bingyan.net/keys 申请"
                      onChange={(event) => {
                        setKey(event.target.value);
                        setKeyError(null);
                      }}
                      onKeyDown={enter(submitKey)}
                    />
                  </div>
                  <Button type="button" onClick={submitKey}>
                    连接
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setReconnecting(false)}>
                    取消
                  </Button>
                </div>
                {keyError ? <p className="text-sm text-destructive">{keyError}</p> : null}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={() => setReconnecting(true)}>
                  重新连接
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={dropConnection}>
                  断开连接
                </Button>
              </div>
            )
          }
        />
      ) : null}

      {status === 'rate_limited' ? (
        <StateBanner
          kind="warning"
          title="请求过于频繁"
          description={`暂时无法更新课表和成绩。以下为缓存数据（${dateTime(updatedAt)}），请稍后再试。`}
        />
      ) : null}

      {status === 'disconnected' ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <SectionCard title="连接冰岩" description="贴上 Key，读取本学期课表和已修课程" accent="course">
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="courses-key">冰岩 Key</Label>
                <Input
                  id="courses-key"
                  type="password"
                  value={key}
                  autoComplete="off"
                  placeholder="在 open.bingyan.net/keys 申请"
                  onChange={(event) => {
                    setKey(event.target.value);
                    setKeyError(null);
                  }}
                  onKeyDown={enter(submitKey)}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Key 在{' '}
                <a href="https://open.bingyan.net/keys" target="_blank" rel="noreferrer" className="underline underline-offset-4">
                  open.bingyan.net/keys
                </a>{' '}
                申请。连接前可先手动添加课程。
              </p>
              {keyError ? <p className="text-sm text-destructive">{keyError}</p> : null}
              <Button type="button" onClick={submitKey}>
                连接
              </Button>
            </div>
          </SectionCard>

          <SectionCard title="手动添加课程" description="成绩留空表示在修。手动课程没有评价和资料链接。" accent="course">
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="manual-name">课程名</Label>
                  <Input
                    id="manual-name"
                    value={name}
                    placeholder="例如 数据结构"
                    onChange={edit(setName)}
                    onKeyDown={enter(submitCourse)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="manual-credits">学分</Label>
                  <Input
                    id="manual-credits"
                    type="number"
                    inputMode="decimal"
                    min={0.5}
                    max={20}
                    step={0.5}
                    value={credits}
                    placeholder="例如 3"
                    onChange={edit(setCredits)}
                    onKeyDown={enter(submitCourse)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="manual-score">成绩</Label>
                  <Input
                    id="manual-score"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={100}
                    step={1}
                    value={scoreText}
                    placeholder="留空表示在修"
                    onChange={edit(setScoreText)}
                    onKeyDown={enter(submitCourse)}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>类别</Label>
                  <Select value={category} onValueChange={(value) => setCategory(value as CourseCategory)}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((item) => (
                        <SelectItem key={item} value={item}>
                          {item}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {formError ? <p className="text-sm text-destructive">{formError}</p> : null}
              {added ? <p className="text-sm text-muted-foreground">{added}</p> : null}
              <Button type="button" variant="outline" onClick={submitCourse}>
                添加课程
              </Button>
            </div>
          </SectionCard>
        </div>
      ) : null}

      <SectionCard
        title="我的课程"
        description={listDescription}
        actions={bingyanCourses.length > 0 ? <SampleTag /> : undefined}
        accent="course"
      >
        {courses.length === 0 ? (
          <EmptyState title="还没有课程" description="连接冰岩后列出本学期课表和已修课程，也可以先手动添加" />
        ) : (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-2 font-medium">课程</th>
                    <th className="px-2 py-2 font-medium">学分</th>
                    <th className="px-2 py-2 font-medium">成绩</th>
                    <th className="px-2 py-2 font-medium">对总加权的拉动</th>
                    <th className="px-2 py-2 font-medium">吃力程度</th>
                    <th className="px-2 py-2 font-medium">课程评价</th>
                    <th className="px-2 py-2 font-medium">资料</th>
                    <th className="py-2 pl-2 font-medium">
                      <span className="sr-only">操作</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {ordered.map((course) => (
                    <tr key={course.id} className="align-top">
                      <td className="min-w-[160px] py-3 pr-2">
                        <div className="font-medium">{course.name}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                          <span>{course.code}</span>
                          <Badge variant="outline">{course.category}</Badge>
                          {course.source === 'manual' ? <Badge variant="secondary">手动</Badge> : null}
                        </div>
                      </td>
                      <td className="px-2 py-3 tabular-nums">{course.credits}</td>
                      <td className="px-2 py-3">
                        <ScoreCell course={course} />
                      </td>
                      <td className="px-2 py-3">
                        <LeverageCell
                          counted={policy.weighted.includedCategories.includes(course.category)}
                          value={leverage[course.id] ?? 0}
                          note={policy.weighted.note}
                        />
                      </td>
                      <td className="px-2 py-3">
                        <DifficultyCell course={course} onChange={setDifficulty} />
                      </td>
                      <td className="px-2 py-3">
                        <CourseLink href={course.evaluationUrl}>查看评价</CourseLink>
                      </td>
                      <td className="px-2 py-3">
                        <CourseLink href={course.wikiUrl}>1037wiki</CourseLink>
                      </td>
                      <td className="py-3 pl-2 text-right">
                        <DeleteButton course={course} onRemove={removeManualCourse} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y lg:hidden">
              {ordered.map((course) => (
                <li key={course.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium">{course.name}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <span>{course.code}</span>
                        <Badge variant="outline">{course.category}</Badge>
                        {course.source === 'manual' ? <Badge variant="secondary">手动</Badge> : null}
                      </div>
                    </div>
                    <DeleteButton course={course} onRemove={removeManualCourse} />
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    <div>
                      <dt className="text-xs text-muted-foreground">学分</dt>
                      <dd className="tabular-nums">{course.credits}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">成绩</dt>
                      <dd>
                        <ScoreCell course={course} />
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-xs text-muted-foreground">对总加权的拉动</dt>
                      <dd>
                        <LeverageCell
                          counted={policy.weighted.includedCategories.includes(course.category)}
                          value={leverage[course.id] ?? 0}
                          note={policy.weighted.note}
                        />
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-xs text-muted-foreground">吃力程度</dt>
                      <dd className="mt-1">
                        <DifficultyCell course={course} onChange={setDifficulty} />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">课程评价</dt>
                      <dd>
                        <CourseLink href={course.evaluationUrl}>查看评价</CourseLink>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">资料</dt>
                      <dd>
                        <CourseLink href={course.wikiUrl}>1037wiki</CourseLink>
                      </dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>

            <p className="mt-4 text-xs text-muted-foreground">
              {policy.weighted.description}。{policy.weighted.note}。
            </p>
          </>
        )}
      </SectionCard>

      <SectionCard
        title="复习规划"
        description={`按学分权重、提分空间和挂科风险排序，目标 ${target.toFixed(1)} 分。挂科风险为估计值。`}
        accent="course"
      >
        {review.length === 0 ? (
          <EmptyState
            title="这学期没有在修课程"
            description="连接冰岩或手动添加在修课程后显示优先级"
          />
        ) : (
          <ul className="divide-y">
            {review.map((item) => (
              <li key={item.course.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <ScoreRing value={item.priority} size={44} stroke={5} accent="course" label={`${item.course.name}优先级 ${item.priority}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <span className="font-medium">{item.course.name}</span>
                    <span className="text-sm text-success-ink tabular-nums">建议投入 {item.suggestedDays} 天</span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{item.reason}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
