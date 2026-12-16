import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { cn } from 'cn';
import { X } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { useAcademicCatalog } from '@/app/academic-data';
import { describeError, type ScenarioRecord } from '@/app/api';
import { useBingyan } from '@/app/course-data';
import { useResource } from '@/app/resources';
import {
  bonusTotal,
  compositeScore,
  countedCourses,
  curriculumProgress,
  curriculumRecords,
  currentSemester,
  estimateScore,
  matchCurriculum,
  policyRecords,
  requiredAverage,
  scenarioCourseID,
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
import { currentTerm, useApp, useProfile } from '@/app/store';
import { readParticipated } from '@/app/participated';
import { ConfirmDialog, EmptyState, Metric, DisclosureSummary, ScoreRing, SectionCard, StateBanner } from '@/components/common';
import { useMobile } from '@/app/use-mobile';
import { AcademicHeader, MobileAnalysis, StudySheet, TargetButton } from './MobileAcademic';
import { useAcademicDraft } from './use-academic-draft';
import { FieldSelect } from '@/components/FieldSelect';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Slider } from '@/components/ui/slider';
import { ScoreControl } from '@/components/ScoreControl';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ExtracurricularCredits } from './CurriculumChecks';
import { score, signed } from '@/lib/format';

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
  // 没有课表/成绩时按培养方案学期推断：当前学期在修，更早学期已修（没有分数可核对）。
  if (record.status === 'in_progress') return { label: '在修', tone: 'active' };
  if (record.assumed) return { label: '已修', tone: 'done' };
  if (record.status === 'completed' && record.score === null) return { label: '', tone: 'todo' };
  if (record.score !== null && record.score >= 60) return { label: `已修 ${score(record.score, 0)} 分`, tone: 'done' };
  return { label: `挂科 ${score(record.score, 0)} 分`, tone: 'failed' };
}

/** 反推一行：可行、不可行、已经达标。 */
function requiredText(required: RequiredAverage, target: number): string {
  const goal = target.toFixed(1);
  if (required.average === null) return '在修课程暂无学分，无法推算';
  if (!required.feasible) return `本学期 ${required.inProgressCourses} 门课全部满分仍无法达到 ${goal}`;
  if (required.average <= 0) return `按已出分成绩已超过目标 ${goal}`;
  return `本学期 ${required.inProgressCourses} 门课平均需达到 ${score(required.average)} 分`;
}

interface AcademicModel {
  policy: AdmissionPolicy;
  precision: number;
  curriculum: Curriculum;
  weighted: WeightedResult;
  progress: CurriculumProgress;
  suggested: CurriculumCourse[];
  semester: number;
  byCode: Map<string, CourseRecord>;
  /** 在修且计入加权的课程，推演滑块只给它们 */
  adjustable: CourseRecord[];
  counted: CourseRecord[];
  /** 在修但不计入加权的课程 */
  uncounted: CourseRecord[];
  projected: WeightedResult;
  required: RequiredAverage;
  /** 课程 id → 预期分，没拖过的用保守估计 */
  expected: Record<string, number>;
}

function SummaryMetrics({ model, target, bonus, onTarget, selector }: {
  model: AcademicModel; target: number; bonus: number; onTarget: (value: number) => void;
  /** 右下角的培养方案选择条 */
  selector?: ReactNode;
}) {
  const { weighted } = model;
  const gap = weighted.weighted === null ? null : weighted.weighted - target;
  // 推免综合看的是目标加权对应的综合成绩，不是当前加权
  const composite = compositeScore(target, bonus);
  return (
    <SectionCard title="加权分析" accent="academic">
        <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:gap-6">
        <Metric
          className="max-sm:order-1"
          label="当前加权"
          value={score(weighted.weighted, model.precision)}
        />
        <Metric
          className="max-sm:order-4 max-sm:col-span-2 max-sm:border-t max-sm:border-line max-sm:pt-4"
          label={<Link to="/app/account" className="underline underline-offset-4 hover:text-ink">目标加权（未换算）</Link>}
          value={
            <div className="flex items-center gap-3">
              <span className="shrink-0">{target.toFixed(1)}</span>
              <Slider
                className="flex-1"
                min={60}
                max={100}
                step={0.5}
                value={[target]}
                onValueChange={([value]) => onTarget(value)}
                aria-label="目标加权"
              />
            </div>
          }
        />
        <Metric
          className="max-sm:order-2"
          label="与目标的差距"
          value={gap === null ? '—' : signed(gap)}
          tone={gap === null ? 'default' : gap >= 0 ? 'positive' : 'negative'}
        />
        <Metric
          className="max-sm:order-3 max-sm:col-span-2"
          label="目标推免综合"
          value={composite === null ? '—' : composite.total.toFixed(2)}
        />
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line pt-4 text-sm text-ink-2">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link to="/app/competitions/joined" className="underline-offset-4 hover:underline">
              竞赛加分 <span className="text-[20px] leading-none font-medium tabular" style={{ color: 'var(--competition)' }}>{bonus}</span> 分
            </Link>
          </div>
          {selector ? <div className="ml-auto w-full sm:w-72">{selector}</div> : null}
        </div>
    </SectionCard>
  );
}

function CurriculumCard({ model, mobile, selector }: { model: AcademicModel; mobile: boolean; selector?: ReactNode }) {
  const { curriculum, progress, byCode } = model;

  const byCategory = useMemo(() => {
    const grouped = new Map<CourseCategory, CurriculumCourse[]>();
    for (const course of curriculum.courses) {
      const list = grouped.get(course.category);
      if (list) list.push(course);
      else grouped.set(course.category, [course]);
    }
    // 第一关键字状态（在修 → 未修 → 挂科 → 已修），再按学期、学分排序
    const stateRank = (course: CurriculumCourse) => {
      const tone = courseState(byCode.get(course.code)).tone;
      return tone === 'active' ? 0 : tone === 'todo' ? 1 : tone === 'failed' ? 2 : 3;
    };
    const semesterOf = (course: CurriculumCourse) => course.semesterList?.length
      ? Math.min(...course.semesterList)
      : course.semester;
    for (const list of grouped.values()) {
      list.sort((a, b) => (stateRank(a) - stateRank(b)) || (semesterOf(a) - semesterOf(b)) || (b.credits - a.credits));
    }
    return grouped;
  }, [curriculum, byCode]);

  if (mobile) {
    const active = [...byCode.values()].filter((course) => course.status === 'in_progress');
    return <>
      <div className="study-hero">
        <div className="flex items-center justify-between text-ink-2">
          <h2>已修学分</h2>
          {curriculum.sourceUrl ? <a href={curriculum.sourceUrl} target="_blank" rel="noreferrer">方案原文 ↗</a> : null}
        </div>
        <p className="study-value">{progress.earned} <span className="text-base font-normal tracking-normal">/ {progress.required} 学分</span></p>
        <progress className="dashboard-progress my-3 h-1.5 rounded-full" aria-label="学分进度" value={progress.earned} max={progress.required || 1} />
        <div className="flex justify-between"><span>在修 {progress.inProgress} 学分</span><span>还差 {progress.remaining} 学分</span></div>
      </div>
      {progress.failed.length ? <p className="text-sm text-destructive">未通过：{progress.failed.map((item) => item.name).join('、')}</p> : null}
      <section key={curriculum.version}>
        <div className="brief-heading"><h2>分类进度</h2><span>已修 / 应修</span></div>
        {progress.categories.map((item) => <details className="study-disclosure" key={item.category}>
          <DisclosureSummary><span className="flex items-center justify-between gap-2">
            <span>{item.category}</span><span className="shrink-0 text-academic-ink tabular-nums">{item.earned} / {item.required} 学分</span>
          </span></DisclosureSummary>
          <ul className="study-list" aria-label={`${item.category}课程清单`}>
            {byCategory.get(item.category)?.map((course) => {
              const state = courseState(byCode.get(course.code));
              return <li className="study-row" key={course.code}>
                <div className="min-w-0"><p>{course.name}</p><p className="text-sm text-ink-2">
                  {course.semester ? `第 ${course.semesterList?.join('、') || (course.semesterEnd ? `${course.semester}–${course.semesterEnd}` : course.semester)} 学期 · ` : ''}{course.credits} 学分
                </p></div>
                <span className={cn('shrink-0 text-sm', STATE_TONE[state.tone])}>{state.label}</span>
              </li>;
            }) ?? <li className="py-2 text-sm text-ink-2">暂无课程</li>}
          </ul>
        </details>)}
      </section>
      {active.length ? <section>
        <div className="brief-heading"><h2>本学期在修</h2><Link to="/app/courses">{active.length} 门 ›</Link></div>
        <ul className="study-list">{active.map((course) => <li className="study-row" key={course.id}>
          <span className="min-w-0">{course.name}</span><span className="shrink-0 text-ink-2">{course.credits} 学分</span>
        </li>)}</ul>
      </section> : null}
    </>;
  }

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
    <>
      <SectionCard
        title="培养方案"
        accent="academic"
        actions={selector || curriculum.sourceUrl ? <div className="flex flex-wrap items-center justify-end gap-3">
          {selector ? <div className="w-72 max-w-full">{selector}</div> : null}
          {curriculum.sourceUrl ? <a href={curriculum.sourceUrl} target="_blank" rel="noreferrer" className="text-sm underline">方案原文</a> : null}
        </div> : undefined}
      >
        <div className="grid items-start gap-y-6 px-2 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-x-12">
          <div className="flex flex-col items-center gap-4 pt-6 xl:flex-row xl:gap-x-11">
            <div className="flex shrink-0 items-center justify-center">
              <ScoreRing value={progress.percent} accent="academic" size={144} stroke={12} suffix="%" label={`培养方案完成 ${progress.percent}%`} />
            </div>
            <dl className="grid w-full grid-cols-2 gap-x-6 gap-y-4 sm:gap-x-4 xl:min-w-0 xl:flex-1">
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
                  <dd className="text-[40px] leading-[44px] font-medium whitespace-nowrap tabular"
                    style={label === '已修' ? { color: 'var(--academic)' }
                      : label === '在修' ? { color: 'color-mix(in srgb, var(--academic) 62%, var(--paper))' }
                        : label === '还差' ? { color: 'var(--success-ink)' } : undefined}>
                    {value}
                    <span className="ml-1 text-sm font-normal text-ink-2">学分</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="space-y-4 py-1">
            {progress.categories.map((item) => {
              const covered = Math.round((item.earned + item.inProgress) * 100) / 100;
              return (
                <div key={item.category} className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <span className="text-base font-medium">{item.category}</span>
                    <span className="shrink-0 text-sm font-normal tabular-nums text-ink-2"
                      title={`已修 ${item.earned} + 在修 ${item.inProgress} / 应修 ${item.required}`}>
                      <span className="text-academic">{covered}</span> / {item.required}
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
              );
            })}
          </div>
        </div>
      </SectionCard>

      <Card className="untitled-card">
        <CardContent className="space-y-4">
        {progress.failed.length > 0 ? (
          <StateBanner
            kind="warning"
            title={`${progress.failed.length} 门课挂科`}
            description={`${progress.failed.map((course) => `${course.name} ${score(course.score, 0)} 分`).join('、')}。这些课程不计入已修学分。`}
          />
        ) : null}

        <Tabs defaultValue={curriculum.categories[0]?.name ?? '必修'} className="curriculum-tabs gap-4">
          <TabsList className="w-full justify-start gap-1 border-0 bg-paper p-1 sm:w-fit">
            {curriculum.categories.map((category) => (
              <TabsTrigger key={category.name} value={category.name}
                className="min-h-10 flex-1 rounded-[2px] border-0 px-3.5 py-2 text-base font-medium text-ink-2 hover:bg-card/60 hover:text-ink data-active:bg-academic-soft data-active:text-academic-ink">
                {category.name}
                <span className="text-xs tabular-nums opacity-60">{byCategory.get(category.name)?.length ?? 0}</span>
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
                  <ul aria-label={`${category.name}课程清单`} className="grid grid-cols-2 gap-x-10">
                    {list.map((course) => {
                      const state = courseState(byCode.get(course.code));
                      return (
                        <li key={course.code} className="flex min-w-0 items-center justify-between gap-4 border-b border-line px-1 py-4">
                          <div className="min-w-0 flex-1">
                            <div className="text-[20px] leading-7">{course.name}</div>
                            <div className="mt-1 flex flex-wrap items-baseline gap-x-3 text-sm text-ink-2 tabular-nums">
                              <span style={course.semester ? { color: semesterColor(course.semester) } : undefined}>{course.semester ? `第 ${course.semesterList?.join('、') ||
                                (course.semesterEnd ? `${course.semester}–${course.semesterEnd}` : course.semester)} 学期` : '学期未公布'}</span>
                              <span className="text-base font-medium text-ink">{course.credits} 学分</span>
                            </div>
                          </div>
                          {state.label ? <span className={cn('shrink-0 text-base tabular-nums', STATE_TONE[state.tone])}>{state.label}</span> : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </TabsContent>
            );
          })}
        </Tabs>

        </CardContent>
      </Card>
    </>
  );
}

function WhatIfCard({
  model,
  target,
  onExpected,
  onSaveCurrent,
  savedCount,
  onSaved,
}: {
  model: AcademicModel;
  target: number;
  onExpected: (id: string, value: number) => void;
  onSaveCurrent: () => void;
  savedCount: number;
  onSaved: () => void;
}) {
  const { adjustable, uncounted, projected, required, expected } = model;
  const gap = projected.weighted === null ? null : projected.weighted - target;
  const inProgressCount = adjustable.length + uncounted.length;
  const savedButton = <Button variant="outline" onClick={onSaved}>
    已保存推演{savedCount ? ` ${savedCount}` : ''}
  </Button>;

  if (inProgressCount === 0) {
    return (
      <SectionCard title="加权推演" accent="academic" actions={savedButton}>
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
      <SectionCard title="加权推演" accent="academic" actions={savedButton}>
        <EmptyState
          title="暂无可推演课程"
          description={`${inProgressCount} 门在修课程暂未匹配到适用的学分或加权范围。`}
        />
      </SectionCard>
    );
  }

  return (
    <SectionCard title="加权推演" accent="academic"
      actions={<div className="flex flex-wrap items-center gap-2">
        {savedButton}
        <Button onClick={onSaveCurrent}>保存</Button>
      </div>}>
      <div className="space-y-6">
        <div className="grid gap-6 sm:grid-cols-2">
          <Metric
              className="translate-x-2"
              label="推演后加权"
            value={score(projected.weighted, model.precision)}
          />
          <Metric
              label="与目标差距"
            value={gap === null ? '—' : signed(gap)}
            tone={gap === null ? 'default' : gap >= 0 ? 'positive' : 'negative'}
          />
        </div>

        <ul className="mx-2 mt-2 divide-y border-y border-line/55">
          {adjustable.map((course) => {
            const value = expected[course.id] ?? estimateScore(course);
            return (
              <li key={course.id} className="grid grid-cols-1 items-center gap-x-4 gap-y-2 py-3.5 sm:grid-cols-[minmax(8rem,1fr)_minmax(16rem,1.2fr)]">
                <div className="relative min-w-0 pl-4">
                  <span aria-hidden className="absolute inset-y-0 left-0 w-[0.4rem] bg-course opacity-80" />
                  <p className="text-base leading-6 font-semibold wrap-anywhere">{course.name}</p>
                  <p className="mt-0.5 text-sm text-ink-2">{course.credits} 学分</p>
                </div>
                <ScoreControl label={`${course.name} 预期分`} value={value} onChange={(next) => onExpected(course.id, next)} />
              </li>
            );
          })}
        </ul>

        <div className="space-y-2">
          <p className="text-sm">{requiredText(required, target)}</p>
        </div>
      </div>
    </SectionCard>
  );
}

type ElectiveGroup = NonNullable<ReturnType<typeof useAcademicCatalog>['details']['data']>['electiveGroups'][number];

function ElectiveRequirement({ group, byCode }: { group: ElectiveGroup; byCode: Map<string, CourseRecord> }) {
  const codes = [...new Set(group.optionKeys?.length ? group.optionKeys : group.options)];
  const passed = codes.map((code) => byCode.get(code)).filter((course) => course?.score != null && course.score >= 60);
  const credits = passed.reduce((sum, course) => sum + (course?.credits ?? 0), 0);
  const subgroups = [...(group.subgroups ?? []), ...(group.conditions ?? [])];
  return <li>
    <p>{group.name} {codes.length ? `已修 ${credits}/${group.minCredits} 学分` : `最低 ${group.minCredits} 学分，按方案核对`}
      {group.minCourses ? ` ${codes.length ? `${passed.length}/` : '至少 '}${group.minCourses} 门` : ''} {group.note}</p>
    {group.constraints?.length ? <ul className="ml-4 list-disc text-muted-foreground">{group.constraints.map((item, index) =>
      <li key={index}>{item.category ?? group.name}{item.minCredits ? ` 至少 ${item.minCredits} 学分` : ''}
        {item.minCourses ? ` 至少 ${item.minCourses} 门` : ''} {item.note}</li>)}</ul> : null}
    {subgroups.length ? <ul className="ml-4 list-disc">{subgroups.map((item) => <ElectiveRequirement key={item.id} group={item} byCode={byCode} />)}</ul> : null}
  </li>;
}

function ElectiveSection({ mobile, children }: { mobile: boolean; children: ReactNode }) {
  return mobile ? <details className="study-disclosure"><DisclosureSummary>选修与替代要求</DisclosureSummary>{children}</details>
    : <SectionCard title="选修与替代要求" accent="academic">{children}</SectionCard>;
}

function AcademicContent({ profile, view = 'analysis' }: { profile: Profile; view?: 'analysis' | 'curriculum' }) {
  const { courses, dismissed, syncedInProgress, status, feed, grades, setExpectedScore } = useBingyan();
  const { account, api, localData } = useApp();
  const { record } = useProfile();
  const mobile = useMobile();
  const location = useLocation();
  const [savedOpen, setSavedOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  useEffect(() => {
    if (location.hash === '#scenarios') setSavedOpen(true);
  }, [location]);
  const catalog = useAcademicCatalog();
  const { policy, curriculum, published, precision, details, assigned, modules } = catalog;
  const scenarios = useResource<{ items: ScenarioRecord[] }>(api, '/scenarios', account?.id ?? null);
  const { draft: { expected }, setDraft, target, changeTarget } = useAcademicDraft();
  function setExpected(values: Record<string, number>) {
    setDraft((current) => ({ ...current, expected: values }));
  }
  const [scenarioName, setScenarioName] = useState('');
  const [scenarioId, setScenarioId] = useState('');
  const [scenarioMessage, setScenarioMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [scenarioOpen, setScenarioOpen] = useState(false);
  const [pendingScenario, setPendingScenario] = useState<ScenarioRecord | null>(null);
  const [overwriteScenario, setOverwriteScenario] = useState<ScenarioRecord | null>(null);
  const scenarioItems = scenarios.data?.items ?? [];
  const [choiceError, setChoiceError] = useState('');
  const [choosing, setChoosing] = useState(false);

  const bonusItems = useMemo(() => readParticipated(account?.id).map((item) => ({ name: item.name, bonus: item.bonus })),
    [account?.id]);
  const hasElectiveRules = Boolean(details.data && ((details.data.electiveGroups?.length ?? 0) > 0 || (details.data.substitutions?.length ?? 0) > 0));
  const term = currentTerm();
  const semester = record ? Math.max(1, 2 * (Number(term.slice(0, 4)) - record.enrollmentYear) + Number(term[4])) : currentSemester(profile.grade);
  const matched = useMemo(
    () => matchCurriculum(courses, curriculum, assigned, modules, semester, { dismissed, syncedInProgress }),
    [courses, dismissed, syncedInProgress, curriculum, assigned, modules, semester],
  );
  const model = useMemo<AcademicModel>(() => {
    const matchedForProgress = curriculumRecords(matched, curriculum);
    const counted = policyRecords(matched, published, record?.enrollmentYear);
    // 推演按类别取在修课程：培养方案里能匹配上、但不在本届细则模块范围内的课也能调预期分。
    const adjustable = countedCourses(matched.filter((course) => course.status === 'in_progress'), policy);
    const adjustableIds = new Set(adjustable.map((course) => course.id));
    const countedIds = new Set(counted.map((course) => course.id));
    const projectionBasis = [...counted, ...adjustable.filter((course) => !countedIds.has(course.id))];
    const values = Object.fromEntries(
      adjustable.map((course) => [course.id, expected[scenarioCourseID(course)] ?? localData.expected[course.id] ?? estimateScore(course)] as const),
    );
    const byCode = new Map(matchedForProgress.map((course) => [course.code, course]));
    return {
      policy, precision, curriculum, counted, semester, byCode,
      weighted: weightedScore(counted, policy),
      progress: curriculumProgress(curriculum, matchedForProgress),
      suggested: curriculum.courses.filter((course) => !byCode.has(course.code) && (course.semesterList?.length
        ? course.semesterList.includes(semester)
        : course.semester > 0 && semester >= course.semester && semester <= (course.semesterEnd ?? course.semester))),
      adjustable,
      uncounted: matched.filter((course) => course.status === 'in_progress' && !adjustableIds.has(course.id)),
      projected: whatIf(projectionBasis, values, policy),
      required: requiredAverage(counted, target, policy),
      expected: values,
    };
  }, [record, matched, target, expected, localData, curriculum, policy, published, precision, semester]);

  async function saveScenario(targetId?: string) {
    setSaving(true);
    setScenarioMessage('');
    try {
      const scenariosExpected = Object.fromEntries(model.adjustable
        .map((course) => [scenarioCourseID(course), model.expected[course.id]]));
      const id = targetId ?? scenarioId;
      const item = await api<ScenarioRecord>(id ? `/scenarios/${encodeURIComponent(id)}` : '/scenarios', {
        method: id ? 'PUT' : 'POST',
        body: { name: scenarioName, policyId: published?.id ?? 'general',
          courseIds: Object.keys(scenariosExpected), expected: scenariosExpected },
      });
      setScenarioId(item.id);
      setScenarioMessage('已保存推演');
      scenarios.reload();
    } catch (cause) { setScenarioMessage(describeError(cause)); }
    finally { setSaving(false); }
  }

  function resetScenario() {
    setScenarioId('');
    setScenarioName('');
    setScenarioMessage('');
    setExpected({});
  }

  function loadScenario(item: ScenarioRecord) {
    setSavedOpen(false);
    setScenarioId(item.id);
    setScenarioName(item.name);
    setExpected(item.expected);
    const changed = item.courseIds.some((id) => !model.adjustable.some((course) => course.id === id || scenarioCourseID(course) === id));
    const added = model.adjustable.some((course) => !Object.hasOwn(item.expected, scenarioCourseID(course)));
    setScenarioMessage(changed || (item.policyId || 'general') !== (published?.id ?? 'general')
      ? '课程或口径已变动，请查看当前推演'
      : added ? '原场景未设置的课程已使用默认预测分。' : '');
  }

  /** 把场景里的预估分写进课程页的预估分。 */
  function applyScenarioToCourses(item: ScenarioRecord) {
    let count = 0;
    for (const course of model.adjustable) {
      const value = item.expected[scenarioCourseID(course)];
      if (value === undefined) continue;
      setExpectedScore(course.id, value);
      count += 1;
    }
    setScenarioMessage(count ? `已把 ${count} 门课的预估分写入课程页` : '这个场景没有可写入的课程预估');
  }

  function openSaveScenario() {
    setScenarioId('');
    setScenarioName('');
    setScenarioMessage('');
    setScenarioOpen(true);
  }

  const curriculumSelect = (
    <FieldSelect label="选择培养方案" disabled={choosing} value={catalog.selected?.id ?? ''}
      placeholder="请选择"
      options={catalog.items.map((item) => ({ value: item.id, label: `${item.version}${item.direction || item.major}${item.durationYears && item.durationYears !== 4 ? ` ${item.durationYears} 年制` : ''}` }))}
      onChange={async (id) => {
        if (!id) return;
        setChoosing(true);
        setChoiceError('');
        try { await catalog.select(id); feed.reload(); }
        catch (cause) { setChoiceError(describeError(cause)); }
        finally { setChoosing(false); }
      }} />
  );

  const selector = catalog.items.length > 1 ? <>
    {curriculumSelect}
    {choiceError ? <p role="alert" className="text-sm text-destructive-ink">{choiceError}</p> : null}
  </> : null;
  const bonus = bonusTotal(bonusItems);
  function changeEstimate(course: CourseRecord, value: number) {
    setScenarioMessage('');
    setExpected({ ...expected, [scenarioCourseID(course)]: value });
  }
  const savedList = <>
    {scenarioMessage ? <p role="status" className="mb-2 text-sm">{scenarioMessage}</p> : null}
    {scenarios.error ? <p role="alert" className="mb-2 text-sm">{scenarios.error} <Button size="sm" onClick={scenarios.reload}>重试</Button></p> : null}
    {scenarios.loading ? <p role="status">读取中…</p> : scenarioItems.length ? <ul className="divide-y divide-line-strong">
      {scenarioItems.map((item) => (
        <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4 first:pt-1 last:pb-1">
          <div className="min-w-0">
            <p className="truncate text-[16px] leading-6 font-medium">{item.name}</p>
            <p className="meta-zh mt-1">
              {Object.keys(item.expected).length} 门课程
              {item.stale ? ' 成绩已变动，请核对后重新保存' : ''}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button size="sm" variant="outline" disabled={saving} onClick={() => loadScenario(item)}>载入</Button>
            <Button size="sm" variant="outline" disabled={saving} onClick={() => applyScenarioToCourses(item)}>加载到课程预估</Button>
            <Button size="icon-sm" variant="ghost" aria-label={`删除场景 ${item.name}`} disabled={saving}
              className="hover:bg-destructive-soft hover:text-destructive-ink"
              onClick={() => setPendingScenario(item)}><X aria-hidden className="size-4" /></Button>
          </div>
        </li>
      ))}
    </ul> : scenarios.error ? null : <div className="grid min-h-32 flex-1 place-items-center"><p className="text-base text-ink-2">尚无已保存的推演</p></div>}
  </>;
  const footerNotes = <div className="academic-footer-notes">
    {published?.cohort && record?.targetCohort && published.cohort < record.targetCohort ?
      <p className="meta-zh">{record.targetCohort} 届暂按 {published.cohort} 届口径估算，以本届正式细则为准。</p> : null}
    {published?.includedModuleIds?.length ?
      <p className="meta-zh">{details.data ? '按已匹配的培养方案识别专业课，未匹配的课程暂不计入加权。'
        : '专业课加权需要匹配培养方案，当前可在「推免认定」中查看公式。'}</p> : null}
  </div>;
  const settings = <div className="grid gap-3">
    <div className="flex items-center justify-between">
      <TargetButton target={target} onTarget={changeTarget} />
      <Link to="/app/account" className="text-ink-2">个人设置 ›</Link>
    </div>
    {selector ?? (catalog.selected ? <p>{catalog.selected.version}{catalog.selected.direction || catalog.selected.major}</p> : null)}
    <Link className="flex min-h-11 items-center justify-between" to="/app/recommendation">目标推免综合 <span>{score(compositeScore(target, bonus)?.total ?? null, 2)} ›</span></Link>
    <Link className="flex min-h-11 items-center justify-between" to="/app/competitions/joined">竞赛加分 <span>{bonus} 分 ›</span></Link>
  </div>;

  return (
    <div className="study-page space-y-4 lg:space-y-6">
      <AcademicHeader settings={mobile ? settings : null} />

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
      {feed.error || grades.error || catalog.policies.error ? (
        <StateBanner
          kind="error"
          title="部分学业数据无法读取"
          description={feed.error ?? grades.error ?? catalog.policies.error}
          action={
            <Button size="sm" onClick={() => { feed.reload(); grades.reload(); catalog.policies.reload(); }}>
              重试
            </Button>
          }
        />
      ) : null}


      {!mobile && published && !published.includedCategories.length ? <p className="meta-zh">站内按已有课程成绩估算学业加权，正式成绩以学院核定为准。</p> : null}
      {view === 'curriculum' ? <div className="space-y-4">
        {mobile && selector && !details.data ? selector : null}
        <div id="curriculum" className="space-y-4 scroll-mt-24 lg:space-y-3">
        {details.data ? <CurriculumCard model={model} mobile={mobile} selector={mobile ? undefined : selector} /> :
          <SectionCard title="培养方案" accent="academic"
            actions={!mobile && selector ? <div className="w-72 max-w-full">{selector}</div> : undefined}>
            {catalog.choices.loading || details.loading ? <p role="status">正在读取培养方案…</p> :
              <p className="text-sm">{catalog.choices.error ?? details.error ??
                (catalog.items.length > 1 ? '选择班型后查看课程和学分进度' : `暂无${record ? ` ${record.enrollmentYear} 级${record.major}` : ''}已发布方案`)}</p>}
          </SectionCard>}
        {details.data ? <div className={cn('grid items-start gap-x-(--card-gap-x) gap-y-(--card-gap-y)', hasElectiveRules ? 'lg:grid-cols-2' : '')}>
          {mobile && details.data.extracurricular ? <details className="study-disclosure study-extra">
            <DisclosureSummary>课外学分</DisclosureSummary><ExtracurricularCredits />
          </details> : <ExtracurricularCredits />}
          {hasElectiveRules ?
            <ElectiveSection mobile={mobile}>
              <ul className="space-y-3 text-base">
                {(details.data.electiveGroups ?? []).map((group) => <ElectiveRequirement key={group.id} group={group} byCode={model.byCode} />)}
                {(details.data.substitutions ?? []).map((rule, index) => <li key={index}>{rule.from} → {rule.to} {rule.condition}</li>)}
                {(details.data.additionalRequirements ?? []).map((text) => <li key={text}>{text}</li>)}
              </ul>
            </ElectiveSection> : null}
        </div> : null}
        </div>
      </div> : null}

      {view === 'analysis' ? <div className="space-y-3">
        {mobile ? <>
          <MobileAnalysis model={model} hasGrades={courses.some((course) => course.status === 'completed' && course.score !== null)}
            target={target} onTarget={changeTarget} onExpected={changeEstimate}
            onSaved={() => setSavedOpen(true)} onSave={openSaveScenario} onRules={() => setRulesOpen(true)}
            count={scenarioItems.length} message={scenarioMessage} />
          <StudySheet title="已保存的推演" open={savedOpen} onClose={() => setSavedOpen(false)}>{savedList}</StudySheet>
          <StudySheet title="加权计算" open={rulesOpen} onClose={() => setRulesOpen(false)}>
            <p>已出分 {model.weighted.countedCourses} 门 · {model.weighted.countedCredits} 学分</p>
            <p>计入反推 {model.required.inProgressCourses} 门 · {model.required.inProgressCredits} 学分</p>
            <p>加权平均分 = Σ（成绩 × 学分）÷ 总学分</p>
            {published?.gradeScale ? <p>{published.gradeScale}</p> : null}
            {published?.termCutoff ? <p>出分截止 {published.termCutoff}</p> : null}
            {footerNotes}
            <Link to="/app/recommendation" className="text-academic-ink">推免细则 ›</Link>
          </StudySheet>
        </> : <>
          <div className="study-analysis space-y-3">
            <SummaryMetrics model={model} target={target} bonus={bonus} onTarget={changeTarget} selector={selector} />
            <WhatIfCard model={model} target={target} onSaveCurrent={openSaveScenario}
              onExpected={(id, value) => {
                const course = model.adjustable.find((item) => item.id === id);
                if (course) changeEstimate(course, value);
              }} savedCount={scenarioItems.length} onSaved={() => setSavedOpen(true)} />
          </div>

          <Sheet open={savedOpen} onOpenChange={setSavedOpen}>
            <SheetContent side="right" className="w-full! max-w-[420px]! gap-0 p-0">
              <SheetHeader className="shrink-0 border-b pr-14">
                <SheetTitle>已保存的推演</SheetTitle>
                <SheetDescription className="sr-only">载入、写入课程预估或删除已保存的推演</SheetDescription>
              </SheetHeader>
              <div id="scenarios" className="min-h-0 flex-1 scroll-mt-18 overflow-y-auto p-4">{savedList}</div>
            </SheetContent>
          </Sheet>

          {published?.termCutoff || published?.gradeScale ? <SectionCard title="口径细节" accent="academic">
            {published.gradeScale ? <p className="text-sm">{published.gradeScale}</p> : null}
            {published.termCutoff ? <p className="text-sm">出分截止 {published.termCutoff}。跨越截止日的学期请补录出分日期。</p> : null}
          </SectionCard> : null}
        </>}

        <ConfirmDialog open={pendingScenario !== null}
          title={`删除「${pendingScenario?.name ?? ''}」`}
          description="删除后这份推演会移除，课堂上的预估分不受影响。"
          busy={saving}
          onCancel={() => setPendingScenario(null)}
          onConfirm={async () => {
            if (!pendingScenario) return;
            setSaving(true);
            try {
              await api(`/scenarios/${encodeURIComponent(pendingScenario.id)}`, { method: 'DELETE' });
              if (scenarioId === pendingScenario.id) resetScenario();
              scenarios.reload();
            } catch (cause) { setScenarioMessage(describeError(cause)); }
            finally { setSaving(false); setPendingScenario(null); }
          }} />

        <ConfirmDialog open={overwriteScenario !== null}
          title={`覆盖「${overwriteScenario?.name ?? ''}」`}
          description="已有同名推演，覆盖后原来的预估分会换成当前推演，无法撤销。"
          confirmLabel="覆盖"
          busy={saving}
          onCancel={() => setOverwriteScenario(null)}
          onConfirm={async () => {
            if (!overwriteScenario) return;
            await saveScenario(overwriteScenario.id);
            setOverwriteScenario(null);
            setScenarioOpen(false);
          }} />

        <Sheet open={scenarioOpen} onOpenChange={setScenarioOpen}>
          <SheetContent side={mobile ? 'bottom' : 'right'} className={mobile ? 'study-sheet' : 'w-full! max-w-[420px]! gap-0 p-0'}>
            <SheetHeader className="shrink-0 border-b pr-14 max-lg:border-0 max-lg:p-0 max-lg:pr-10">
              <SheetTitle>{scenarioId ? '更新推演' : '保存推演'}</SheetTitle>
              <SheetDescription className="max-lg:sr-only">把当前各门课的预估分存成一份推演，之后可以载入或写入课程预估分</SheetDescription>
            </SheetHeader>
            <form className="space-y-4 lg:p-4" onSubmit={async (event) => {
              event.preventDefault();
              const name = scenarioName.trim();
              const existing = scenarioItems.find((item) => item.name === name && item.id !== scenarioId);
              if (existing) { setOverwriteScenario(existing); return; }
              await saveScenario();
              setScenarioOpen(false);
            }}>
              <label className="block space-y-1.5 text-sm">
                <span>名称</span>
                <Input aria-label="场景名称" maxLength={50} required value={scenarioName}
                  onChange={(event) => setScenarioName(event.target.value)} />
              </label>
              <p className="text-sm text-ink-2 max-lg:hidden">
                当前推演包含 {Object.keys(model.expected).length} 门在修课程的预估分
              </p>
              {scenarioOpen && scenarioMessage ? <p role="status" className="text-sm">{scenarioMessage}</p> : null}
              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setScenarioOpen(false)}>取消</Button>
                <Button type="button" variant="outline" disabled={saving} onClick={resetScenario}>重置推演</Button>
                <Button type="submit" disabled={saving || Object.keys(model.expected).length === 0}>{scenarioId ? '更新' : '保存'}</Button>
              </div>
            </form>
          </SheetContent>
        </Sheet>
      </div> : null}

      {!mobile && view === 'analysis' ? footerNotes : null}
    </div>
  );
}

export function AcademicPage({ view = 'analysis' }: { view?: 'analysis' | 'curriculum' }) {
  const { profile } = useProfile();
  if (!profile) return null;
  return <AcademicContent profile={profile} view={view} />;
}
