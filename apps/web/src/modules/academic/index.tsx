import { useMemo, useState, type ReactNode } from 'react';
import { cn } from 'cn';
import { Link } from 'react-router';
import { curriculumRecords, matchCurriculum, policyRecords, scenarioCourseID, useAcademicCatalog, type CurriculumDetails, type PolicyRecord } from '@/app/academic-data';
import { describeError } from '@/app/api';
import {
  bonusTotal,
  compositeScore,
  countedCourses,
  curriculumProgress,
  currentSemester,
  estimateScore,
  requiredAverage,
  weightedScore,
  whatIf,
} from '@hustorbit/rules';
import type {
  AdmissionPolicy,
  CourseCategory,
  CourseRecord,
  Curriculum,
  CurriculumCourse,
  CurriculumProgress,
  Profile,
  RequiredAverage,
  WeightedResult,
} from '@hustorbit/rules';
import { currentTerm, useApp, useBingyan, useProfile } from '@/app/store';
import { readParticipated } from '@/app/participated';
import { EmptyState, Metric, ScoreRing, SectionCard, StateBanner } from '@/components/common';
import { SubNav } from '@/components/SubNav';
import { FieldSelect } from '@/components/FieldSelect';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { score, signed } from '@/lib/format';
import { ExtracurricularCredits } from './CurriculumChecks';
import { Scenarios, useScenarioDraft, type ScenarioEditor } from './Scenarios';

/** 课程清单里四种状态的小字颜色：已修绿、挂科红、在修琥珀、未修灰。 */
const STATE_TONE = {
  done: 'text-success-ink',
  failed: 'text-destructive',
  active: 'text-warning-ink',
  todo: 'text-muted-foreground',
} as const;

interface CourseState {
  label: string;
  tone: keyof typeof STATE_TONE;
}

function courseState(record: CourseRecord | undefined): CourseState {
  if (!record) return { label: '未修', tone: 'todo' };
  // 没有课表/成绩时按培养方案学期推断为已修，没有分数可核对。
  if (record.assumed) return { label: '已修', tone: 'done' };
  if (record.status === 'completed' && record.score === null) return { label: '成绩待核对', tone: 'todo' };
  if (record.status === 'in_progress') return { label: '在修', tone: 'active' };
  if (record.score !== null && record.score >= 60) return { label: `已修 ${score(record.score, 0)} 分`, tone: 'done' };
  return { label: `挂科 ${score(record.score, 0)} 分`, tone: 'failed' };
}

/** 反推一行：可行、不可行、已经达标。 */
function requiredText(required: RequiredAverage): string {
  if (required.average === null) return '在修课程暂无学分，无法推算';
  if (!required.feasible) return `本学期 ${required.inProgressCourses} 门课全部满分仍无法达标`;
  if (required.average <= 0) return '已出分成绩足以达标';
  return `本学期 ${required.inProgressCourses} 门课平均需达到 ${score(required.average)} 分`;
}

interface AcademicModel {
  policy: AdmissionPolicy;
  precision: number;
  curriculum: Curriculum;
  weighted: WeightedResult;
  progress: CurriculumProgress;
  byCode: Map<string, CourseRecord>;
  /** 在修且计入加权的课程，推演滑块只给它们 */
  adjustable: CourseRecord[];
  /** 在修但不计入加权的课程 */
  uncounted: CourseRecord[];
  projected: WeightedResult;
  required: RequiredAverage;
  /** 课程 id → 预期分，没拖过的用保守估计 */
  expected: Record<string, number>;
}

function SummaryMetrics({ model, editor, bonus, children }: {
  children: ReactNode;
  model: AcademicModel;
  editor: ScenarioEditor;
  bonus: number;
}) {
  const { weighted } = model;
  const target = editor.target;
  const gap = weighted.weighted === null ? null : weighted.weighted - target;
  // 推免综合看的是目标加权对应的综合成绩，不是当前加权
  const composite = compositeScore(target, bonus);
  return (
    <Card>
      <CardContent>
        <div className="grid grid-cols-2 gap-4 sm:gap-6 xl:grid-cols-4">
          <Metric
            label="当前加权"
            value={score(weighted.weighted, model.precision)}
            hint={weighted.weighted === null ? '暂无可计入的成绩'
              : `计入 ${weighted.countedCourses} 门 · ${weighted.countedCredits} 学分`}
          />
          <Metric
            className="max-sm:col-span-2 max-sm:order-first"
            label="目标加权（未换算）"
            value={
              <div className="flex items-center gap-3">
                <span className="shrink-0">{target.toFixed(1)}</span>
                <Slider
                  className="flex-1"
                  min={60}
                  max={100}
                  step={0.5}
                  value={[target]}
                  onValueChange={([value]) => editor.changeTarget(value)}
                  aria-label="目标加权"
                />
              </div>
            }
            hint={
              <>
                仅用于本次推演，长期目标可在<Link to="/app/account" className="underline underline-offset-4 hover:text-ink">个人设置</Link>中修改
              </>
            }
          />
          <Metric
            label="与目标的差距"
            value={gap === null ? '—' : signed(gap)}
            tone={gap === null ? 'default' : gap >= 0 ? 'positive' : 'negative'}
          />
          <Metric
            className="max-sm:col-span-2 max-sm:border-t max-sm:border-line max-sm:pt-3"
            label="目标推免综合"
            value={composite === null ? '—' : composite.total.toFixed(2)}
            hint={composite === null ? '设定目标加权后计算'
              : `目标 ${target.toFixed(1)} × 0.9 = ${composite.weightedPart.toFixed(2)}，竞赛加分 ${composite.bonus}`}
          />
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-4 text-sm text-ink-2">
          <Link to="/app/courses" className="underline-offset-4 hover:underline">
            查看课程成绩
          </Link>
          <Link to="/app/competitions/joined" className="underline-offset-4 hover:underline">
            竞赛加分合计 <span className="text-[20px] leading-none font-medium tabular" style={{ color: 'var(--competition)' }}>{bonus}</span> 分
          </Link>
          {children}
        </div>
      </CardContent>
    </Card>
  );
}

function CurriculumCard({ model, children }: { model: AcademicModel; children: ReactNode }) {
  const { curriculum, progress, byCode } = model;

  const byCategory = useMemo(() => {
    const grouped = new Map<CourseCategory, CurriculumCourse[]>();
    for (const course of curriculum.courses) {
      const list = grouped.get(course.category);
      if (list) list.push(course);
      else grouped.set(course.category, [course]);
    }
    // 第一关键字学期，第二关键字学分（学分高的在前）
    const semesterOf = (course: CurriculumCourse) => course.semesterList?.length
      ? Math.min(...course.semesterList)
      : course.semester;
    for (const list of grouped.values()) {
      list.sort((a, b) => (semesterOf(a) - semesterOf(b)) || (b.credits - a.credits));
    }
    return grouped;
  }, [curriculum]);

  const maxSemester = Math.max(1, ...curriculum.courses.map((course) => course.semesterList?.length
    ? Math.max(...course.semesterList)
    : course.semester));
  /** 学期色阶：第 1 学期偏蓝，往后过渡到紫，最后偏红。 */
  const semesterColor = (semester: number) => {
    const clamped = Math.min(Math.max(semester, 1), maxSemester);
    const t = maxSemester <= 1 ? 0 : (clamped - 1) / (maxSemester - 1);
    const hue = 214 + t * (356 - 214);
    return `hsl(${hue} 48% 46%)`;
  };

  return (
    <SectionCard
      title="培养方案"
      description={children ? undefined : `${curriculum.collegeName} · ${curriculum.major} · ${curriculum.version}`}
      descriptionClassName="mb-2"
      accent="academic"
      actions={curriculum.sourceUrl ? <a href={curriculum.sourceUrl} target="_blank" rel="noreferrer" className="text-sm underline">方案原文</a> : undefined}
    >
      <div className="space-y-6">
        {children}
        <div className="flex flex-col items-center gap-5 sm:flex-row lg:gap-[80px] lg:pl-4">
          <div className="flex shrink-0 flex-col items-center gap-2">
            <ScoreRing value={progress.percent} accent="academic" size={124} stroke={11} suffix="%" label={`培养方案完成 ${progress.percent}%`} />
            <span className="text-sm text-ink-2">方案完成进度</span>
          </div>
          <dl className="grid w-full grid-cols-2 gap-x-4 gap-y-3 text-center sm:flex-1 sm:text-left md:grid-cols-4">
            {(
              [
                ['应修', progress.required],
                ['已修', progress.earned],
                ['在修', progress.inProgress],
                ['还差', progress.remaining],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-ink-2">{label}</dt>
                <dd className="text-[30px] leading-9 font-medium tabular"
                  style={label === '已修' ? { color: 'var(--academic)' }
                    : label === '在修' ? { color: 'color-mix(in srgb, var(--academic) 62%, var(--paper))' } : undefined}>
                  {value}
                  <span className="ml-1 text-sm font-normal text-ink-2">学分</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="space-y-6 pt-3 pb-3">
          {progress.categories.map((item) => (
            <div key={item.category} className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="text-base font-medium">{item.category}</span>
                <span className="text-base text-ink-2 tabular-nums">
                  应修 {item.required} · 已修 {item.earned} · 在修 {item.inProgress} · 还差 {item.remaining}
                </span>
              </div>
              <div className="flex h-3 w-full overflow-hidden bg-muted" role="progressbar"
                aria-label={`${item.category} 完成 ${item.percent}%`} aria-valuenow={item.percent} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full bg-academic" style={{ width: `${item.percent}%` }} />
                <div className="h-full" style={{
                  width: `${Math.min(100 - item.percent, item.required ? (item.inProgress / item.required) * 100 : 0)}%`,
                  backgroundColor: 'color-mix(in srgb, var(--academic) 62%, var(--paper))',
                }} />
              </div>
            </div>
          ))}
        </div>

        {progress.failed.length > 0 ? (
          <StateBanner
            kind="warning"
            title={`${progress.failed.length} 门课挂科`}
            description={`${progress.failed.map((course) => `${course.name} ${score(course.score, 0)} 分`).join('、')}。这些课程不计入已修学分。`}
          />
        ) : null}

        <Tabs defaultValue={curriculum.categories[0]?.name ?? '必修'} className="gap-4">
          <TabsList className="w-full sm:w-fit">
            {curriculum.categories.map((category) => (
              <TabsTrigger key={category.name} value={category.name}>
                {category.name}
                <span className="text-sm text-ink-2 tabular-nums">{byCategory.get(category.name)?.length ?? 0}</span>
              </TabsTrigger>
            ))}
          </TabsList>
          {curriculum.categories.map((category) => {
            const list = byCategory.get(category.name) ?? [];
            return (
              <TabsContent key={category.name} value={category.name}>
                {list.length === 0 ? (
                  <p className="py-6 text-sm text-ink-2">该类别暂无课程</p>
                ) : (
                  <ul aria-label={`${category.name}课程清单`} className="divide-y">
                    {list.map((course) => {
                      const state = courseState(byCode.get(course.code));
                      return (
                        <li key={course.code} className="flex items-center justify-between gap-4 px-1 py-4">
                          <div className="min-w-0 flex-1">
                            <div className="text-[20px] leading-7">{course.name}</div>
                            <div className="mt-1 flex flex-wrap items-baseline gap-x-3 text-sm text-ink-2 tabular-nums">
                              <span style={course.semester ? { color: semesterColor(course.semester) } : undefined}>{course.semester ? `第 ${course.semesterList?.join('、') ||
                                (course.semesterEnd ? `${course.semester}–${course.semesterEnd}` : course.semester)} 学期` : '学期未公布'}</span>
                              <span className="text-base font-medium text-ink">{course.credits} 学分</span>
                            </div>
                          </div>
                          <span className={cn('shrink-0 text-base tabular-nums', STATE_TONE[state.tone])}>{state.label}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </TabsContent>
            );
          })}
        </Tabs>

      </div>
    </SectionCard>
  );
}

function WhatIfCard({ model, editor, blocked }: {
  model: AcademicModel;
  editor: ScenarioEditor;
  blocked: boolean;
}) {
  const { adjustable, uncounted, projected, precision, expected, required } = model;
  const { target, draft } = editor;
  const gap = projected.weighted === null ? null : projected.weighted - target;
  const inProgressCount = adjustable.length + uncounted.length;
  const canSave = !blocked && adjustable.length > 0;

  if (inProgressCount === 0) {
    return (
      <SectionCard title="加权推演" accent="academic">
        <EmptyState
          title="本学期没有在修课程"
          description="连接冰岩或手动添加在修课程后，可在此推演"
          action={
            <Button asChild size="sm">
              <Link to="/app/courses">去课程页</Link>
            </Button>
          }
        />
      </SectionCard>
    );
  }

  if (adjustable.length === 0) {
    return (
      <SectionCard title="加权推演" accent="academic">
        <EmptyState
          title="暂无可推演课程"
          description={`${inProgressCount} 门在修课程暂未匹配到适用的学分或加权范围。`}
        />
      </SectionCard>
    );
  }

  return (
    <SectionCard title="加权推演" accent="academic"
      actions={<div className="flex items-center gap-3">
        {draft.dirty ? <span className="text-sm text-academic-ink">修改未保存</span> : null}
        <Button size="sm" disabled={!canSave} onClick={() => editor.setOpen(true)}>保存当前推演</Button>
      </div>}>
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4">
          <Metric
            label="推演后加权"
            value={score(projected.weighted, precision)}
          />
          <Metric
            label="与目标差距"
            value={gap === null ? '—' : signed(gap)}
            tone={gap === null ? 'default' : gap >= 0 ? 'positive' : 'negative'}
          />
        </div>

        <ul id="simulation" className="mt-2 scroll-mt-20 divide-y border-y border-line/55">
          {adjustable.map((course) => {
            const value = expected[course.id] ?? estimateScore(course);
            return (
              <li key={course.id} className="grid grid-cols-[minmax(0,1fr)_4rem] items-center gap-x-4 gap-y-3 py-3.5 sm:grid-cols-[minmax(8rem,1fr)_minmax(5rem,0.8fr)_4rem]">
                <div className="min-w-0">
                  <p className="text-base leading-6 font-medium wrap-anywhere">{course.name}</p>
                  <p className="mt-0.5 text-sm text-ink-2">{course.credits} 学分</p>
                </div>
                <Slider className="col-span-2 row-start-2 sm:col-span-1 sm:col-start-2 sm:row-start-1"
                  min={0}
                  max={100}
                  step={1}
                  value={[value]}
                  onValueChange={([next]) => editor.changeEstimate(course, next)}
                  aria-label={`${course.name} 预期分`}
                />
                <Input key={value} className="col-start-2 row-start-1 px-2 text-right tabular-nums sm:col-start-3" type="number" min={0} max={100} step="any"
                  aria-label={`${course.name} 预期分数值`} defaultValue={value}
                  onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
                  onBlur={(event) => {
                    const input = event.currentTarget;
                    if (input.value && input.validity.valid) editor.changeEstimate(course, input.valueAsNumber);
                    else input.value = String(value);
                  }} />
              </li>
            );
          })}
        </ul>

        <div className="space-y-2">
          <p className="text-sm">{requiredText(required)}</p>
          {uncounted.length ? <p className="meta-zh">{uncounted.length} 门在修课不在当前加权范围</p> : null}
        </div>
      </div>
    </SectionCard>
  );
}

const CLAUSE_NUMBER = /^(?:[一二三四五六七八九十百]+[、，,.]\s*)+/;

/** 细则条款自带「三、」「五、六，」这类编号，展示时去掉。 */
function clauseTitle(section: string) {
  return section.replace(CLAUSE_NUMBER, '').trim() || section;
}

function WeightedAnalysisCard({ model, published }: { model: AcademicModel; published?: PolicyRecord }) {
  const { policy } = model;
  const clauses = published?.clauses ?? [];
  return (
    <SectionCard
      title="加权分析"
      description={policy.year ? `${policy.collegeName} ${policy.year} 届推免细则` : '通用估算'}
      accent="academic"
    >
      <div>
        {clauses.length ? <div>
          <ul className="grid gap-x-6 gap-y-4 sm:grid-cols-2">{clauses.map((clause, index) => <li key={index} className="border-t border-line/60 pt-2">
            <h4 className="text-base font-medium">
              {clause.sourceUrl
                ? <a className="underline underline-offset-4" href={clause.sourceUrl} target="_blank" rel="noreferrer">{clauseTitle(clause.section ?? '细则原文')}</a>
                : clauseTitle(clause.section ?? '')}
            </h4>
            {clause.summary ? <p className="mt-1 text-sm leading-6 text-ink-2">{clause.summary}</p> : null}
          </li>)}</ul>
        </div> : <p className="text-base text-ink-2">暂无适用条款</p>}
      </div>
    </SectionCard>
  );
}

type ElectiveGroup = CurriculumDetails['electiveGroups'][number];

function ElectiveRequirement({ group, byCode }: { group: ElectiveGroup; byCode: Map<string, CourseRecord> }) {
  const codes = [...new Set(group.optionKeys?.length ? group.optionKeys : group.options)];
  const passed = codes.map((code) => byCode.get(code)).filter((course) => course?.score != null && course.score >= 60);
  const credits = passed.reduce((sum, course) => sum + (course?.credits ?? 0), 0);
  const subgroups = [...(group.subgroups ?? []), ...(group.conditions ?? [])];
  return <li>
    <p>{group.name} · {codes.length ? `已修 ${credits}/${group.minCredits} 学分` : `最低 ${group.minCredits} 学分，按方案核对`}
      {group.minCourses ? ` · ${codes.length ? `${passed.length}/` : '至少 '}${group.minCourses} 门` : ''} {group.note}</p>
    {group.constraints?.length ? <ul className="ml-4 list-disc text-muted-foreground">{group.constraints.map((item, index) =>
      <li key={index}>{item.category ?? group.name}{item.minCredits ? ` · 至少 ${item.minCredits} 学分` : ''}
        {item.minCourses ? ` · 至少 ${item.minCourses} 门` : ''} {item.note}</li>)}</ul> : null}
    {subgroups.length ? <ul className="ml-4 list-disc">{subgroups.map((item) => <ElectiveRequirement key={item.id} group={item} byCode={byCode} />)}</ul> : null}
  </li>;
}

function AcademicContent({ profile, view = 'analysis' }: { profile: Profile; view?: 'analysis' | 'curriculum' }) {
  const { courses, status, feed, grades, draftCourses } = useBingyan();
  const { account } = useApp();
  const { record } = useProfile();
  const catalog = useAcademicCatalog();
  const { policy, curriculum, published, precision, details, assigned, modules } = catalog;
  const editor = useScenarioDraft();
  const { target, draft: { expected } } = editor;
  const [choiceError, setChoiceError] = useState('');
  const [choosing, setChoosing] = useState(false);

  const bonus = useMemo(() => bonusTotal(readParticipated(account?.id)), [account?.id]);
  const hasElectiveRules = Boolean(details.data && (details.data.electiveGroups?.length || details.data.substitutions?.length || details.data.additionalRequirements?.length));
  const term = currentTerm();
  const semester = record ? Math.max(1, 2 * (Number(term.slice(0, 4)) - record.enrollmentYear) + Number(term[4])) : currentSemester(profile.grade);
  const matched = useMemo(
    () => matchCurriculum(courses, curriculum, assigned, modules, semester),
    [courses, curriculum, assigned, modules, semester],
  );
  const base = useMemo(() => {
    const matchedForProgress = curriculumRecords(matched, curriculum);
    const counted = policyRecords(matched, published, record?.enrollmentYear);
    const adjustable = countedCourses(counted, policy).filter((course) => course.status === 'in_progress');
    const adjustableIds = new Set(adjustable.map((course) => course.id));
    return {
      policy, precision, curriculum, counted, adjustable,
      byCode: new Map(matchedForProgress.map((course) => [course.code, course])),
      weighted: weightedScore(counted, policy),
      progress: curriculumProgress(curriculum, matchedForProgress),
      uncounted: matched.filter((course) => course.status === 'in_progress' && !adjustableIds.has(course.id)),
    };
  }, [record?.enrollmentYear, matched, curriculum, policy, published, precision]);
  const projection = useMemo(() => {
    const values = Object.fromEntries(base.adjustable.map((course) => [course.id, expected[scenarioCourseID(course)] ?? estimateScore(course)]));
    return { projected: whatIf(base.counted, values, policy), expected: values };
  }, [base, expected, policy]);
  const required = useMemo(() => requiredAverage(base.counted, target, policy), [base, target, policy]);
  const model: AcademicModel = { ...base, ...projection, required };
  const sources = [feed, grades, draftCourses, catalog.policies, catalog.choices, catalog.memberships, details];
  const error = sources.find((source) => source.error)?.error;
  const loading = choosing || sources.some((source) => source.loading);
  const curriculumChoice = catalog.items.length > 1 ? (
    <div className="min-w-0 w-full space-y-2">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {view === 'analysis' ? <span className="font-medium text-ink">培养方案</span> : null}
        <FieldSelect label="培养方案" className="min-w-0 max-w-full sm:w-72" disabled={choosing} value={catalog.selected?.id ?? ''}
          placeholder="请选择"
          options={catalog.items.map((item) => ({ value: item.id, label: `${item.direction || item.major} · ${item.version}${item.durationYears ? ` · ${item.durationYears} 年制` : ''}` }))}
          onChange={async (id) => {
            if (!id) return;
            setChoosing(true);
            setChoiceError('');
            try { await catalog.select(id); feed.reload(); }
            catch (cause) { setChoiceError(describeError(cause)); }
            finally { setChoosing(false); }
          }} />
      </div>
      {choiceError ? <p role="alert" className="text-sm text-destructive-ink">{choiceError}</p> : null}
    </div>
  ) : null;

  return (
    <div className="space-y-6">
      <header className="titled-subnav-header">
        <h1 className="h2 flex items-center gap-3">
          <span aria-hidden className="w-1.5 self-stretch min-h-10" style={{ backgroundColor: 'var(--academic)' }} />学业
        </h1>
        <SubNav group="academic" />
      </header>

      {status === 'expired' ? (
        <StateBanner
          kind="warning"
          title="冰岩 Key 失效"
          description="重新连接后可同步课表及已修课程"
          action={
            <Button asChild size="sm" variant="outline">
              <Link to="/app/courses">去课程页</Link>
            </Button>
          }
        />
      ) : null}
      {error ? <StateBanner kind="error" title="部分学业数据无法读取" description={error}
        action={<Button size="sm" onClick={() => sources.forEach((source) => { if (source.error) source.reload(); })}>重试</Button>} /> : null}

      {catalog.policies.data && !published ? <StateBanner kind="warning" title="学院口径待核实" description="暂按百分制估算，详见「推免认定」。" /> : null}
      {published && !published.includedCategories.length ? <p className="meta-zh">站内按已有课程成绩估算学业加权，正式成绩以学院核定为准。</p> : null}

      {view === 'analysis' ? <SummaryMetrics model={model} editor={editor} bonus={bonus}>{curriculumChoice}</SummaryMetrics> : null}

      {view === 'curriculum' ? <div id="curriculum" className="space-y-4 scroll-mt-24">
        {details.data ? <CurriculumCard key={details.data.id} model={model}>{curriculumChoice}</CurriculumCard> :
          <SectionCard title="培养方案">
            {curriculumChoice}
            {catalog.choices.loading || details.loading ? <p role="status">正在读取培养方案…</p> :
              <p className="text-sm">{catalog.choices.error ?? details.error ??
                (curriculumChoice ? null : `暂无${record ? ` ${record.enrollmentYear} 级${record.major}` : ''}已发布方案`)}</p>}
          </SectionCard>}
        {details.data ? <div className={cn('grid items-start gap-4', hasElectiveRules ? 'lg:grid-cols-2' : '')}>
          <ExtracurricularCredits />
          {hasElectiveRules ?
            <SectionCard title="选修与替代要求" accent="academic">
              <ul className="space-y-3 text-base wrap-anywhere">
                {(details.data.electiveGroups ?? []).map((group) => <ElectiveRequirement key={group.id} group={group} byCode={model.byCode} />)}
                {(details.data.substitutions ?? []).map((rule, index) => <li key={index}>{rule.from} → {rule.to} · {rule.condition}</li>)}
                {(details.data.additionalRequirements ?? []).map((text) => <li key={text}>{text}</li>)}
              </ul>
            </SectionCard> : null}
        </div> : null}
      </div> : null}

      {view === 'analysis' ? <div className="space-y-4">
        <WeightedAnalysisCard model={model} published={published} />

        <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <Scenarios editor={editor} adjustable={model.adjustable} estimates={model.expected} policyId={published?.id ?? 'general'} blocked={loading || !!error} />
          <WhatIfCard model={model} editor={editor} blocked={loading || !!error} />
        </div>

        {published?.termCutoff || published?.gradeScale ? <SectionCard title="口径细节">
          {published.gradeScale ? <p className="text-sm">{published.gradeScale}</p> : null}
          {published.termCutoff ? <p className="text-sm">出分截止 {published.termCutoff}。跨越截止日的学期请补录出分日期。</p> : null}
        </SectionCard> : null}
      </div> : null}

      {view === 'analysis' ? <div className="academic-footer-notes">
        {feed.data?.stale ? <p className="meta-zh">课表可能已过期，请核对在修课程。</p> : null}
        {published?.cohort && record?.targetCohort && published.cohort < record.targetCohort ?
          <p className="meta-zh">{record.targetCohort} 届暂按 {published.cohort} 届口径估算，以本届正式细则为准。</p> : null}
        {published?.includedModuleIds?.length ?
          <p className="meta-zh">{details.data ? '按已匹配的培养方案识别专业课，未匹配的课程暂不计入加权。'
            : '专业课加权需要匹配培养方案，当前可在「推免认定」中查看公式。'}</p> : null}
        {published?.firstAcademicYears ? <p className="meta-zh">仅计入从入学起前 {published.firstAcademicYears} 学年的成绩。</p> : null}
      </div> : null}
    </div>
  );
}

export function AcademicPage({ view = 'analysis' }: { view?: 'analysis' | 'curriculum' }) {
  const { profile } = useProfile();
  if (!profile) return null;
  return <AcademicContent profile={profile} view={view} />;
}
