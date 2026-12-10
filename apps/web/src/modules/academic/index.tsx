import { useMemo, useState } from 'react';
import { cn } from 'cn';
import { ExternalLink } from 'lucide-react';
import { Link } from 'react-router';
import { curriculumRecords, matchCurriculum, policyRecords, useAcademicCatalog } from '@/app/academic-data';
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
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Slider } from '@/components/ui/slider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { score, signed } from '@/lib/format';
import { SemesterLedger } from './SemesterLedger';
import { buildSemesterLedger, creditText, cumulativeCredits, type SemesterEntry } from './semester';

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
  /** 按 grades.term 聚合的学期账本，倒序 */
  ledger: SemesterEntry[];
  /** 已出分且及格的累计学分 */
  earned: { credits: number; courses: number };
}

function OverviewCard({ model, target, onTarget }: { model: AcademicModel; target: number; onTarget: (value: number) => void }) {
  const { weighted, earned } = model;
  const gap = weighted.weighted === null ? null : weighted.weighted - target;
  return (
    <SectionCard title="总览" accent="academic" className="bg-academic-soft/40">
      <div className="grid gap-6 sm:grid-cols-3">
        <Metric
          label="已出分加权"
          value={score(weighted.weighted, 2)}
          hint={
            weighted.weighted === null
              ? '暂无已出分课程'
              : `仅已出分 · ${weighted.countedCourses} 门 ${creditText(weighted.countedCredits)} 学分`
          }
        />
        <Metric
          label="全部已修学分"
          value={earned.courses === 0 ? '—' : creditText(earned.credits)}
          hint={earned.courses === 0 ? '还没有已出分课程' : `全部已通过 ${earned.courses} 门`}
        />
        <Metric
          label="目标差距"
          value={gap === null ? '—' : signed(gap)}
          tone={gap === null ? 'default' : gap >= 0 ? 'positive' : 'negative'}
          hint={
            gap === null
              ? '有了已出分课程才能算'
              : gap > 0
                ? '按已出分成绩，已超过目标'
                : gap === 0
                  ? '按已出分成绩，正好达标'
                  : `按已出分成绩，还差 ${Math.abs(gap).toFixed(2)} 分`
          }
        />
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4">
        <span className="meta-zh shrink-0">目标加权</span>
        <Slider
          className="min-w-40 flex-1 sm:max-w-64"
          min={60}
          max={100}
          step={0.5}
          value={[target]}
          onValueChange={([value]) => onTarget(value)}
          aria-label="目标加权"
        />
        <span className="text-sm font-medium tabular">{target.toFixed(1)}</span>
        <span className="meta-zh basis-full">只影响本次推演，正式目标在账号页修改</span>
      </div>
    </SectionCard>
  );
}

function BonusCard() {
  return (
    <SectionCard title="保研加分" description="奖励分单独计算，不并入课程加权" accent="academic">
      <EmptyState
        title="还没接入学院加分细则"
        description="有比赛经历后，这里会按已核实政策估算"
        action={
          <Button asChild size="sm" variant="outline">
            <Link to="/app/account">补充竞赛经历</Link>
          </Button>
        }
      />
    </SectionCard>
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
      actions={curriculum.sourceUrl ? <a href={curriculum.sourceUrl} target="_blank" rel="noreferrer" style={{ minHeight: 24, paddingBlock: 3 }} className="inline-flex items-center text-sm underline">方案原文</a> : undefined}
    >
      <div className="space-y-5">
        <div className="flex items-center gap-4">
          <ScoreRing value={progress.percent} accent="academic" label={`培养方案完成 ${progress.percent}%`} />
          <dl className="grid flex-1 grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
            {(
              [
                ['方案应修', progress.required],
                ['方案内已修', progress.earned],
                ['方案内在修', progress.inProgress],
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
}: {
  model: AcademicModel;
  target: number;
  onExpected: (id: string, value: number) => void;
}) {
  const { policy, weighted, adjustable, uncounted, projected, required, expected } = model;
  const gap = projected.weighted === null ? null : projected.weighted - target;
  const inProgressCount = adjustable.length + uncounted.length;
  const completedCount = weighted.countedCourses;

  if (inProgressCount === 0) {
    return (
      <SectionCard title="加权推演" description="拖动预期分数，看总加权怎么变" accent="academic">
        <EmptyState
          title="没有可推演的在修课程"
          description={completedCount > 0
            ? `当前 ${completedCount} 门已出分课程已经计入加权；要推演，先在课程页添加未出分的在修课程`
            : '连接冰岩或手动添加在修课程后，可在此推演'}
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
      <SectionCard title="加权推演" description="拖动预期分数，看总加权怎么变" accent="academic">
        <EmptyState
          title="暂无可推演课程"
          description={`核对 ${inProgressCount} 门在修课的学分、类别和适用口径（${policy.collegeName}）`}
        />
      </SectionCard>
    );
  }

  return (
    <SectionCard title="加权推演" description="拖动预期分数，看总加权怎么变" accent="academic">
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Metric
            label="推演后加权"
            value={score(projected.weighted, 2)}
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
            const value = expected[course.id] ?? estimateScore(course);
            return (
              <div key={course.id} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 text-sm">
                    {course.name}
                    <span className="ml-2 text-xs text-muted-foreground tabular-nums">{course.credits} 学分</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">{value}</span>
                </div>
                <Slider
                  min={0}
                  max={100}
                  step={1}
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
        <p className="text-sm">在修课程均为满分时的上限 {score(whatIf(model.counted, Object.fromEntries(adjustable.map((course) => [course.id, 100])), policy).weighted, 2)}</p>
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
      description={policy.year ? `${policy.collegeName} ${policy.year} 届推免细则` : '百分制学分加权'}
      accent="academic"
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">公式</div>
            <p className="text-sm">{policy.weighted.description}</p>
            {policy.year
              ? <p className="text-xs text-muted-foreground">{policy.weighted.note}</p>
              : <p className="text-xs text-muted-foreground">学院推免细则未接入，暂按百分制学分加权估算</p>}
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
            {policy.year ? <div>
              <dt className="text-xs text-muted-foreground">细则年份</dt>
              <dd className="text-sm font-medium tabular-nums">{policy.year} 年</dd>
            </div> : null}
            {policy.sourceUrl ? <div>
              <dt className="text-xs text-muted-foreground">来源</dt>
              <dd className="text-sm">
                <a
                  href={policy.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-competition hover:underline"
                >
                  细则原文
                  <ExternalLink className="size-3" />
                </a>
              </dd>
            </div> : null}
          </dl>
        </div>
        {adjustable.length ? <p className="text-xs text-muted-foreground">
          这 {adjustable.length} 门在修课（{inProgressCredits} 学分）出分后会计入
        </p> : null}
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
  const { account, api } = useApp();
  const { record } = useProfile();
  const { target: profileTarget } = useSettings();
  const catalog = useAcademicCatalog();
  const { policy, curriculum, published, details } = catalog;
  const scenarios = useResource<{ items: ScenarioRecord[] }>(api, '/scenarios', account?.id);
  const [targetDraft, setTargetDraft] = useState<number | null>(null);
  const target = targetDraft ?? profileTarget;
  const [expected, setExpected] = useState<Record<string, number>>({});
  const [scenarioName, setScenarioName] = useState('');
  const [scenarioId, setScenarioId] = useState('');
  const [scenarioMessage, setScenarioMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [choiceError, setChoiceError] = useState('');
  const [choosing, setChoosing] = useState(false);

  const model = useMemo<AcademicModel>(() => {
    const matched = matchCurriculum(courses, curriculum);
    const matchedForProgress = curriculumRecords(matched, curriculum);
    const counted = policyRecords(matched, published, record?.enrollmentYear);
    const adjustable = countedCourses(counted, policy).filter((course) => course.status === 'in_progress');
    const adjustableIds = new Set(adjustable.map((course) => course.id));
    const values = Object.fromEntries(
      adjustable.map((course) => [course.id, expected[course.id] ?? estimateScore(course)] as const),
    );
    const term = currentTerm();
    const semester = record ? Math.max(1, 2 * (Number(term.slice(0, 4)) - record.enrollmentYear) + Number(term[4])) : currentSemester(profile.grade);
    const byCode = new Map(matchedForProgress.map((course) => [course.code, course]));
    return {
      policy, curriculum, counted, semester, byCode,
      weighted: weightedScore(counted, policy),
      progress: curriculumProgress(curriculum, matchedForProgress),
      suggested: curriculum.courses.filter((course) => !byCode.has(course.code) && (course.semesterList?.length
        ? course.semesterList.includes(semester)
        : course.semester > 0 && semester >= course.semester && semester <= (course.semesterEnd ?? course.semester))),
      adjustable,
      uncounted: matched.filter((course) => course.status === 'in_progress' && !adjustableIds.has(course.id)),
      projected: whatIf(counted, values, policy),
      required: requiredAverage(counted, target, policy),
      expected: values,
      ledger: buildSemesterLedger(counted, policy),
      earned: cumulativeCredits(courses),
    };
  }, [profile, record, courses, target, expected, curriculum, policy, published]);

  async function saveScenario() {
    setSaving(true);
    setScenarioMessage('');
    try {
      const item = await api<ScenarioRecord>(scenarioId ? `/scenarios/${encodeURIComponent(scenarioId)}` : '/scenarios', {
        method: scenarioId ? 'PUT' : 'POST',
        body: { name: scenarioName, policyId: published?.id ?? 'general',
          courseIds: Object.keys(model.expected), expected: model.expected },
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
  }

  return (
    <div className="space-y-10">
      <PageHeader
        title="学业"
        description="按学期看成绩和加权，核对培养方案进度"
        accent="academic"
        variant="bar"
        actions={catalog.items.length > 1 ? (
          <select aria-label="选择培养方案" className="max-w-[320px] rounded-none border bg-background p-2 text-sm"
            disabled={choosing} value={catalog.selected?.id ?? ''} onChange={async (event) => {
              const id = event.target.value;
              if (!id) return;
              setChoosing(true);
              setChoiceError('');
              try { await catalog.select(id); feed.reload(); }
              catch (cause) { setChoiceError(describeError(cause)); }
              finally { setChoosing(false); }
            }}>
            <option value="">请选择</option>
            {catalog.items.map((item) => <option key={item.id} value={item.id}>{item.direction || item.major} · {item.version}{item.durationYears ? ` · ${item.durationYears} 年制` : ''}</option>)}
          </select>
        ) : undefined}
      />

      {choiceError ? <p role="alert" className="text-sm text-destructive-ink">{choiceError}</p> : null}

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

      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="space-y-10">
          <OverviewCard model={model} target={target} onTarget={setTargetDraft} />
          <SemesterLedger entries={model.ledger} />
        </div>
        <div className="space-y-10">
          <WhatIfCard model={model} target={target} onExpected={(id, value) => setExpected((current) => ({ ...current, [id]: value }))} />
          <BonusCard />
        </div>
      </div>

      {details.data ? <CurriculumCard model={model} /> :
        <SectionCard title="培养方案">
          {catalog.choices.loading || details.loading ? <p role="status">正在读取培养方案…</p> :
            <p className="text-sm">{catalog.choices.error ?? details.error ??
              (catalog.items.length > 1 ? '选择适用版本后查看进度' : '暂无匹配学院、专业和入学年份的已发布方案')}</p>}
        </SectionCard>}

      {details.data?.extracurricular ? <SectionCard title="课外学分要求">
        <p className="text-sm">
          必修 {details.data.extracurricular.requiredCredits} 学分
          {details.data.extracurricular.electiveMinCredits > 0
            ? `，选修至少 ${details.data.extracurricular.electiveMinCredits} 学分`
            : ''}
        </p>
      </SectionCard> : null}

      {details.data && (details.data.electiveGroups?.length || details.data.substitutions?.length || details.data.additionalRequirements?.length) ?
        <SectionCard title="选修与替代要求">
          <ul className="space-y-2 text-sm">
            {(details.data.electiveGroups ?? []).map((group) => <ElectiveRequirement key={group.id} group={group} byCode={model.byCode} />)}
            {(details.data.substitutions ?? []).map((rule, index) => <li key={index}>{rule.from} → {rule.to} · {rule.condition}</li>)}
            {(details.data.additionalRequirements ?? []).map((text) => <li key={text}>{text}</li>)}
          </ul>
        </SectionCard> : null}

      <SectionCard title="推演场景" description="保存当前预期分数，成绩更新后可重新核对">
        <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); void saveScenario(); }}>
          <Input aria-label="场景名称" className="min-w-32 flex-1" maxLength={50} required value={scenarioName}
            onChange={(event) => setScenarioName(event.target.value)} />
          <Button size="sm" disabled={saving || model.adjustable.length === 0}>{scenarioId ? '更新场景' : '保存场景'}</Button>
          <Button type="button" variant="outline" size="sm" disabled={saving} onClick={resetScenario}>重置推演</Button>
        </form>
        {scenarioMessage ? <p role="status" className="mt-2 text-sm">{scenarioMessage}</p> : null}
        {scenarios.error ? <p role="alert" className="mt-2">{scenarios.error} <Button size="sm" onClick={scenarios.reload}>重试</Button></p> : null}
        <ul className="mt-2 divide-y">{(scenarios.data?.items ?? []).map((item) => <li key={item.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
          <strong>{item.name}</strong>
          {item.stale ? <span className="text-warning-ink">成绩已变动，请核对后重新保存</span> : null}
          <Button size="sm" variant="outline" disabled={saving} onClick={() => {
            setScenarioId(item.id); setScenarioName(item.name); setExpected(item.expected);
            const changed = item.courseIds.some((id) => !model.adjustable.some((course) => course.id === id));
            setScenarioMessage(changed || item.policyId !== (published?.id ?? 'general') ? '课程或口径已变动，请核对当前推演' : '');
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
      </SectionCard>

      <WeightedAnalysisCard model={model} />
      {published?.clauses.length ? <SectionCard title="适用条款">
        <ul className="space-y-2 text-sm">{published.clauses.map((clause, index) => <li key={index}>
          {clause.sourceUrl ? <a style={{ minHeight: 24, paddingBlock: 3 }} className="inline-flex items-center underline" href={clause.sourceUrl} target="_blank" rel="noreferrer">{clause.section ?? '细则原文'}</a> : clause.section}
          {clause.summary ? <p>{clause.summary}</p> : null}
        </li>)}</ul>
      </SectionCard> : null}
    </div>
  );
}

export function AcademicPage() {
  const { profile } = useProfile();
  if (!profile) return null;
  return <AcademicContent profile={profile} />;
}
