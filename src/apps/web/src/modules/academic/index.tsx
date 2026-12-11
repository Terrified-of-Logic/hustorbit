import { useMemo, useState } from 'react';
import { cn } from 'cn';
import { ExternalLink } from 'lucide-react';
import { Link } from 'react-router';
import { curriculumRecords, matchCurriculum, policyRecords, scenarioCourseID, useAcademicCatalog } from '@/app/academic-data';
import { describeError, type ScenarioRecord } from '@/app/api';
import { useResource } from '@/app/resources';
import {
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
import { currentTerm, useApp, useBingyan, useProfile, useSettings } from '@/app/store';
import { EmptyState, Metric, PageHeader, ScoreRing, SectionCard, StateBanner } from '@/components/common';
import { FieldSelect } from '@/components/FieldSelect';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Slider } from '@/components/ui/slider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CurriculumMemberships, ExtracurricularCredits } from './CurriculumChecks';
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
  if (record.status === 'completed' && record.score === null) return { label: '成绩待核对', tone: 'todo' };
  if (record.status === 'in_progress') return { label: '在修', tone: 'active' };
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

function SummaryMetrics({ model, target, onTarget }: { model: AcademicModel; target: number; onTarget: (value: number) => void }) {
  const { weighted } = model;
  const gap = weighted.weighted === null ? null : weighted.weighted - target;
  return (
    <Card>
      <CardContent className="grid gap-6 sm:grid-cols-3">
        <Metric
          label="当前加权"
          value={score(weighted.weighted, model.precision)}
          hint={
            weighted.weighted === null
              ? '暂无已出分课程'
              : `计入 ${weighted.countedCourses} 门 · ${weighted.countedCredits} 学分`
          }
        />
        <Metric
          label="目标加权"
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
          hint="滑块用于本次推演，正式目标在账号页保存"
        />
        <Metric
          label="与目标的差距"
          value={gap === null ? '—' : signed(gap)}
          tone={gap === null ? 'default' : gap >= 0 ? 'positive' : 'negative'}
          hint={gap === null ? '有了已出分课程才能算' : gap > 0 ? '已超过目标' : gap === 0 ? '正好达标' : `还差 ${Math.abs(gap).toFixed(2)} 分`}
        />
      </CardContent>
    </Card>
  );
}

function CurriculumCard({ model }: { model: AcademicModel }) {
  const { curriculum, progress, suggested, semester, byCode } = model;

  const byCategory = useMemo(() => {
    const grouped = new Map<CourseCategory, CurriculumCourse[]>();
    for (const course of curriculum.courses) {
      const list = grouped.get(course.category);
      if (list) list.push(course);
      else grouped.set(course.category, [course]);
    }
    return grouped;
  }, [curriculum]);

  return (
    <SectionCard
      title="培养方案"
      description={`${curriculum.collegeName} · ${curriculum.major} · ${curriculum.version}`}
      accent="academic"
      actions={curriculum.sourceUrl ? <a href={curriculum.sourceUrl} target="_blank" rel="noreferrer" className="text-sm underline">方案原文</a> : undefined}
    >
      <div className="space-y-5">
        <div className="flex items-center gap-4">
          <ScoreRing value={progress.percent} accent="academic" label={`培养方案完成 ${progress.percent}%`} />
          <dl className="grid flex-1 grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
            {(
              [
                ['应修', progress.required],
                ['已修', progress.earned],
                ['在修', progress.inProgress],
                ['还差', progress.remaining],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-[16px] leading-[24px] font-semibold tabular">
                  {value}
                  <span className="ml-1 text-xs font-normal text-muted-foreground">学分</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="space-y-3">
          {progress.categories.map((item) => (
            <div key={item.category} className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="text-sm font-medium">{item.category}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  应修 {item.required} · 已修 {item.earned} · 在修 {item.inProgress} · 还差 {item.remaining}
                </span>
              </div>
              <Progress
                value={item.percent}
                aria-label={`${item.category} 完成 ${item.percent}%`}
                className="[&_[data-slot=progress-indicator]]:bg-academic"
              />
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

        <Tabs defaultValue={curriculum.categories[0]?.name ?? '必修'} className="gap-3">
          <TabsList className="w-full sm:w-fit">
            {curriculum.categories.map((category) => (
              <TabsTrigger key={category.name} value={category.name}>
                {category.name}
                <span className="text-xs text-muted-foreground tabular-nums">{byCategory.get(category.name)?.length ?? 0}</span>
              </TabsTrigger>
            ))}
          </TabsList>
          {curriculum.categories.map((category) => {
            const list = byCategory.get(category.name) ?? [];
            return (
              <TabsContent key={category.name} value={category.name}>
                {list.length === 0 ? (
                  <p className="py-4 text-sm text-muted-foreground">该类别暂无课程</p>
                ) : (
                  <ul
                    tabIndex={0}
                    aria-label={`${category.name}课程清单`}
                    className="max-h-[360px] divide-y overflow-y-auto pr-1"
                  >
                    {list.map((course) => {
                      const state = courseState(byCode.get(course.code));
                      return (
                        <li key={course.code} className="flex items-center justify-between gap-3 py-2">
                          <div className="min-w-0">
                            <div className="text-sm leading-snug">{course.name}</div>
                            <div className="text-xs text-muted-foreground tabular-nums">
                              {course.semester ? `第 ${course.semesterList?.join('、') ||
                                (course.semesterEnd ? `${course.semester}–${course.semesterEnd}` : course.semester)} 学期` : '学期未公布'} · {course.credits} 学分
                            </div>
                          </div>
                          <span className={cn('shrink-0 text-xs tabular-nums', STATE_TONE[state.tone])}>{state.label}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </TabsContent>
            );
          })}
        </Tabs>

        <p className="border-t pt-3 text-sm">
          <span className="font-medium">第 {semester} 学期建议修</span>
          <span className="text-muted-foreground">
            {suggested.length > 0
              ? `（${suggested.length} 门）：${suggested.map((course) => `${course.name} ${course.credits} 学分`).join('、')}`
              : '：培养方案里本学期的课都已在修或已修'}
          </span>
        </p>
      </div>
    </SectionCard>
  );
}

function WhatIfCard({
  model,
  target,
  onExpected,
  onInclude,
}: {
  model: AcademicModel;
  target: number;
  onExpected: (id: string, value: number) => void;
  onInclude: (id: string, included: boolean) => void;
}) {
  const { policy, weighted, adjustable, uncounted, projected, required, expected } = model;
  const gap = projected.weighted === null ? null : projected.weighted - target;
  const inProgressCount = adjustable.length + uncounted.length;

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
          description={`核对 ${inProgressCount} 门在修课的学分、类别和适用口径（${policy.collegeName}）`}
        />
      </SectionCard>
    );
  }

  return (
    <SectionCard title="加权推演" accent="academic">
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Metric
            label="推演后加权"
            value={score(projected.weighted, model.precision)}
            hint={weighted.weighted === null ? '还没有已出分的课程，结果只含本学期预期' : '已出分课程加本学期预期'}
          />
          <Metric
            label="与目标差距"
            value={gap === null ? '—' : signed(gap)}
            tone={gap === null ? 'default' : gap >= 0 ? 'positive' : 'negative'}
            hint={`目标 ${target.toFixed(1)}`}
          />
        </div>

        <div className="space-y-3">
          {adjustable.map((course) => {
            const included = Object.hasOwn(expected, course.id);
            const value = expected[course.id] ?? estimateScore(course);
            return (
              <div key={course.id} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <label className="flex min-w-0 items-baseline gap-2 text-sm">
                    <input type="checkbox" className="size-4 shrink-0" checked={included}
                      aria-label={`纳入推演：${course.name}`} onChange={(event) => onInclude(course.id, event.target.checked)} />
                    <span>{course.name} <span className="text-xs text-muted-foreground">{course.credits} 学分</span></span>
                  </label>
                  <Input key={value} className="w-24" type="number" min={0} max={100} step="any" disabled={!included}
                    aria-label={`${course.name} 预期分数值`} defaultValue={value}
                    onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
                    onBlur={(event) => {
                      const input = event.currentTarget;
                      if (input.value && input.validity.valid) onExpected(course.id, input.valueAsNumber);
                      else input.value = String(value);
                    }} />
                </div>
                <Slider
                  min={0}
                  max={100}
                  step={1}
                  disabled={!included}
                  value={[value]}
                  onValueChange={([next]) => onExpected(course.id, next)}
                  aria-label={`${course.name} 预期分`}
                />
              </div>
            );
          })}
        </div>

        <p className="text-xs text-muted-foreground">默认值为保守估计</p>
        {uncounted.length > 0 ? (
          <p className="text-xs text-muted-foreground">{uncounted.map((course) => course.name).join('、')} 不计入加权</p>
        ) : null}

        <p className="border-t pt-3 text-sm">{requiredText(required, target)}</p>
        <p className="text-sm">纳入推演的课程均为满分时的上限 {score(whatIf(model.counted, Object.fromEntries(Object.keys(expected).map((id) => [id, 100])), policy).weighted, model.precision)}</p>
      </div>
    </SectionCard>
  );
}

function WeightedAnalysisCard({ model }: { model: AcademicModel }) {
  const { policy, weighted, adjustable } = model;
  const inProgressCredits = adjustable.reduce((sum, course) => sum + course.credits, 0);
  return (
    <SectionCard
      title="加权分析"
      description={policy.year ? `${policy.collegeName} ${policy.year} 届推免细则` : "通用估算"}
      accent="academic"
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">公式</div>
            <p className="text-sm">{policy.weighted.description}</p>
            <p className="text-xs text-muted-foreground">{policy.weighted.note}</p>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <div>
              <dt className="text-xs text-muted-foreground">计入课程</dt>
              <dd className="text-sm font-medium tabular-nums">{weighted.countedCourses} 门</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">计入学分</dt>
              <dd className="text-sm font-medium tabular-nums">{weighted.countedCredits} 学分</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">细则年份</dt>
              <dd className="text-sm font-medium tabular-nums">{policy.year ? `${policy.year} 年` : '待核实'}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">来源</dt>
              <dd className="text-sm">
                {policy.sourceUrl ? <a
                  href={policy.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-competition hover:underline"
                >
                  细则原文
                  <ExternalLink className="size-3" />
                </a> : '暂无细则'}
              </dd>
            </div>
          </dl>
        </div>
        <p className="text-xs text-muted-foreground">
          仅统计已出分课程；在修 {adjustable.length} 门、{inProgressCredits} 学分出分后计入
        </p>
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
    <p>{group.name} · {codes.length ? `已修 ${credits}/${group.minCredits} 学分` : `最低 ${group.minCredits} 学分，按方案核对`}
      {group.minCourses ? ` · ${codes.length ? `${passed.length}/` : '至少 '}${group.minCourses} 门` : ''} {group.note}</p>
    {group.constraints?.length ? <ul className="ml-4 list-disc text-muted-foreground">{group.constraints.map((item, index) =>
      <li key={index}>{item.category ?? group.name}{item.minCredits ? ` · 至少 ${item.minCredits} 学分` : ''}
        {item.minCourses ? ` · 至少 ${item.minCourses} 门` : ''} {item.note}</li>)}</ul> : null}
    {subgroups.length ? <ul className="ml-4 list-disc">{subgroups.map((item) => <ElectiveRequirement key={item.id} group={item} byCode={byCode} />)}</ul> : null}
  </li>;
}

function AcademicContent({ profile }: { profile: Profile }) {
  const { courses, status, feed, grades } = useBingyan();
  const { account, api, planningRevision } = useApp();
  const { record } = useProfile();
  const { target: profileTarget } = useSettings();
  const catalog = useAcademicCatalog();
  const { policy, curriculum, published, precision, details, assigned, modules } = catalog;
  const scenarios = useResource<{ items: ScenarioRecord[] }>(api, '/scenarios', account ? `${account.id}:${planningRevision}` : null);
  const [targetDraft, setTargetDraft] = useState<number | null>(null);
  const target = targetDraft ?? profileTarget;
  const [expected, setExpected] = useState<Record<string, number>>({});
  const [selectedCourses, setSelectedCourses] = useState<string[] | null>(null);
  const [scenarioName, setScenarioName] = useState('');
  const [scenarioId, setScenarioId] = useState('');
  const [scenarioMessage, setScenarioMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [choiceError, setChoiceError] = useState('');
  const [choosing, setChoosing] = useState(false);

  const matched = useMemo(() => matchCurriculum(courses, curriculum, assigned, modules), [courses, curriculum, assigned, modules]);
  const model = useMemo<AcademicModel>(() => {
    const matchedForProgress = curriculumRecords(matched, curriculum);
    const counted = policyRecords(matched, published, record?.enrollmentYear);
    const adjustable = countedCourses(counted, policy).filter((course) => course.status === 'in_progress');
    const adjustableIds = new Set(adjustable.map((course) => course.id));
    const included = selectedCourses === null ? adjustable : adjustable.filter((course) =>
      selectedCourses.includes(scenarioCourseID(course)) || selectedCourses.includes(course.id));
    const includedIds = new Set(included.map((course) => course.id));
    const values = Object.fromEntries(
      included.map((course) => [course.id, expected[scenarioCourseID(course)] ?? expected[course.id] ?? estimateScore(course)] as const),
    );
    const term = currentTerm();
    const semester = record ? Math.max(1, 2 * (Number(term.slice(0, 4)) - record.enrollmentYear) + Number(term[4])) : currentSemester(profile.grade);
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
      projected: whatIf(counted, values, policy),
      required: requiredAverage(counted.filter((course) => course.status === 'completed' || includedIds.has(course.id)), target, policy),
      expected: values,
    };
  }, [profile, record, matched, target, expected, selectedCourses, curriculum, policy, published, precision]);

  async function saveScenario() {
    setSaving(true);
    setScenarioMessage('');
    try {
      const scenariosExpected = Object.fromEntries(model.adjustable
        .filter((course) => Object.hasOwn(model.expected, course.id))
        .map((course) => [scenarioCourseID(course), model.expected[course.id]]));
      const item = await api<ScenarioRecord>(scenarioId ? `/scenarios/${encodeURIComponent(scenarioId)}` : '/scenarios', {
        method: scenarioId ? 'PUT' : 'POST',
        body: { name: scenarioName, policyId: published?.id ?? 'general',
          courseIds: Object.keys(scenariosExpected), expected: scenariosExpected },
      });
      setScenarioId(item.id);
      setScenarioMessage('已保存场景');
      scenarios.reload();
    } catch (cause) { setScenarioMessage(describeError(cause)); }
    finally { setSaving(false); }
  }

  function resetScenario() {
    setScenarioId('');
    setScenarioName('');
    setScenarioMessage('');
    setExpected({});
    setSelectedCourses(null);
  }

  return (
    <div className="space-y-6">
      <PageHeader title="学业" accent="academic"
        actions={<Button asChild variant="outline" size="sm"><Link to="/app/recommendation">查看推免认定</Link></Button>} />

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

      {catalog.policies.data && !published ? <StateBanner kind="warning" title="学院口径待核实" description="当前按通用百分制口径估算。可到推免认定页核对届别和来源。" /> : null}
      <SummaryMetrics model={model} target={target} onTarget={setTargetDraft} />

      {catalog.items.length > 1 ? <section aria-labelledby="curriculum-choice-heading" className="space-y-2 border border-line bg-card px-4 py-3">
        <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(14rem,26rem)]">
          <div>
            <h2 id="curriculum-choice-heading" className="h3">选择培养方案</h2>
            <p className="text-sm text-ink-2">找到 {catalog.items.length} 份适用方案，请选择班型或专业方向</p>
          </div>
          <FieldSelect label="选择培养方案" disabled={choosing} value={catalog.selected?.id ?? ''}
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
      </section> : null}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {details.data ? <CurriculumCard model={model} /> :
          <SectionCard title="培养方案">
            {catalog.choices.loading || details.loading ? <p role="status">正在读取培养方案…</p> :
              <p className="text-sm">{catalog.choices.error ?? details.error ??
                (catalog.items.length > 1 ? '选择班型后查看课程和学分进度' : `暂无${record ? ` ${record.enrollmentYear} 级${record.major}` : ''}已发布方案`)}</p>}
          </SectionCard>}
        <WhatIfCard model={model} target={target} onExpected={(id, value) => {
          const course = model.adjustable.find((item) => item.id === id);
          if (course) setExpected((current) => ({ ...current, [scenarioCourseID(course)]: value }));
        }} onInclude={(id, included) => {
          const course = model.adjustable.find((item) => item.id === id);
          if (!course) return;
          const selected = model.adjustable.filter((item) => item.id !== id && Object.hasOwn(model.expected, item.id));
          setSelectedCourses((included ? [...selected, course] : selected).map(scenarioCourseID));
        }} />
      </div>

      <div className={details.data ? "grid items-start gap-4 lg:grid-cols-2" : "max-w-4xl"}>
        {details.data ? <div className="min-w-0 space-y-4">
          <SectionCard title="学分门槛与实践">
            <p className="text-sm">课内已修 {model.progress.earned} / {details.data.creditRequirements?.totalMinCredits ?? details.data.creditRequirements?.inClassMinCredits ?? model.progress.required} 学分</p>
            {details.data.modules.filter((module) => module.id.includes('practice') || module.name.includes('实践')).map((module) => {
              const records = curriculumRecords(matched, curriculum).filter((course) => course.moduleId === module.id);
              return <p key={module.id} className="mt-1 text-sm">{module.name} · 已修 {records.filter((course) => (course.score ?? 0) >= 60).reduce((sum, course) => sum + course.credits, 0)} / {module.requiredCredits} 学分</p>;
            })}
          </SectionCard>
          <CurriculumMemberships courses={matched} />
          <ExtracurricularCredits />

          {(details.data.electiveGroups?.length || details.data.substitutions?.length || details.data.additionalRequirements?.length) ?
            <SectionCard title="选修与替代要求">
              <ul className="space-y-2 text-sm">
                {(details.data.electiveGroups ?? []).map((group) => <ElectiveRequirement key={group.id} group={group} byCode={model.byCode} />)}
                {(details.data.substitutions ?? []).map((rule, index) => <li key={index}>{rule.from} → {rule.to} · {rule.condition}</li>)}
                {(details.data.additionalRequirements ?? []).map((text) => <li key={text}>{text}</li>)}
              </ul>
            </SectionCard> : null}
        </div> : null}
        <div className="min-w-0 space-y-4">
          <div id="scenarios" className="scroll-mt-18"><SectionCard title="推演场景">
            <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); void saveScenario(); }}>
              <Input aria-label="场景名称" className="min-w-32 flex-1" maxLength={50} required value={scenarioName}
                onChange={(event) => setScenarioName(event.target.value)} />
              <Button size="sm" disabled={saving || Object.keys(model.expected).length === 0}>{scenarioId ? '更新场景' : '保存场景'}</Button>
              <Button type="button" variant="outline" size="sm" disabled={saving} onClick={resetScenario}>重置推演</Button>
            </form>
            {scenarioMessage ? <p role="status" className="mt-2 text-sm">{scenarioMessage}</p> : null}
            {scenarios.error ? <p role="alert" className="mt-2">{scenarios.error} <Button size="sm" onClick={scenarios.reload}>重试</Button></p> : null}
            <ul className="mt-2 divide-y">{(scenarios.data?.items ?? []).map((item) => <li key={item.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
              <strong>{item.name}</strong>
              {item.stale ? <span className="text-warning-ink">成绩已变动，请核对后重新保存</span> : null}
              <Button size="sm" variant="outline" disabled={saving} onClick={() => {
                setScenarioId(item.id); setScenarioName(item.name); setExpected(item.expected); setSelectedCourses(item.courseIds);
                const changed = item.courseIds.some((id) => !model.adjustable.some((course) => course.id === id || scenarioCourseID(course) === id));
                setScenarioMessage(changed || (item.policyId || 'general') !== (published?.id ?? 'general') ? '课程或口径已变动，请核对当前推演' : '');
              }}>载入</Button>
              <Button size="sm" variant="ghost" disabled={saving} aria-label={`删除场景 ${item.name}`} onClick={async () => {
                setSaving(true);
                try {
                  await api(`/scenarios/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
                  if (scenarioId === item.id) resetScenario();
                  scenarios.reload();
                } catch (cause) { setScenarioMessage(describeError(cause)); }
                finally { setSaving(false); }
              }}>删除</Button>
            </li>)}</ul>
          </SectionCard></div>

          <WeightedAnalysisCard model={model} />
          {published?.termCutoff || published?.gradeScale ? <SectionCard title="口径细节">
            {published.gradeScale ? <p className="text-sm">{published.gradeScale}</p> : null}
            {published.termCutoff ? <p className="text-sm">出分截止 {published.termCutoff}。跨越截止日的学期请补录出分日期。</p> : null}
          </SectionCard> : null}
          {published?.clauses.length ? <SectionCard title="适用条款">
            <ul className="space-y-2 text-sm">{published.clauses.map((clause, index) => <li key={index}>
              {clause.sourceUrl ? <a className="underline" href={clause.sourceUrl} target="_blank" rel="noreferrer">{clause.section ?? '细则原文'}</a> : clause.section}
              {clause.summary ? <p>{clause.summary}</p> : null}
            </li>)}</ul>
          </SectionCard> : null}
        </div>
      </div>
    </div>
  );
}

export function AcademicPage() {
  const { profile } = useProfile();
  if (!profile) return null;
  return <AcademicContent profile={profile} />;
}
