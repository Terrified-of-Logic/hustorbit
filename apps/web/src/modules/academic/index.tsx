import { useMemo, useState } from 'react';
import { cn } from 'cn';
import { ExternalLink } from 'lucide-react';
import { Link } from 'react-router';
import { loadCurriculum, loadPolicy } from '@hustorbit/data';
import {
  countedCourses,
  curriculumProgress,
  currentSemester,
  estimateScore,
  requiredAverage,
  suggestedCourses,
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
import { useBingyan, useProfile, useSettings } from '@/app/store';
import { EmptyState, Metric, PageHeader, SampleTag, ScoreRing, SectionCard, StateBanner } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Slider } from '@/components/ui/slider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { dateTime, score, signed } from '@/lib/format';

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
          value={score(weighted.weighted)}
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

function CurriculumCard({ model, manualCount }: { model: AcademicModel; manualCount: number }) {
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
                              第 {course.semester} 学期 · {course.credits} 学分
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

        {manualCount > 0 ? (
          <p className="text-xs text-muted-foreground">手动添加的 {manualCount} 门课按类别计入加权</p>
        ) : null}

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

  if (inProgressCount === 0) {
    return (
      <SectionCard title="GPA 推演" description="拖动预期分数，看总加权怎么变" accent="academic">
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
      <SectionCard title="GPA 推演" description="拖动预期分数，看总加权怎么变" accent="academic">
        <EmptyState
          title="在修课程不计入加权"
          description={`按${policy.collegeName}的细则，本学期在修的 ${inProgressCount} 门课不在加权范围内`}
        />
      </SectionCard>
    );
  }

  return (
    <SectionCard title="GPA 推演" description="拖动预期分数，看总加权怎么变" accent="academic">
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Metric
            label="推演后加权"
            value={score(projected.weighted)}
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
      description={`${policy.collegeName} ${policy.year} 年推免细则`}
      actions={<SampleTag />}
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

function AcademicContent({ profile }: { profile: Profile }) {
  const { courses, status, updatedAt, manualCourses } = useBingyan();
  const { target: profileTarget } = useSettings();
  const [targetDraft, setTargetDraft] = useState<number | null>(null);
  const target = targetDraft ?? profileTarget;
  const [expected, setExpected] = useState<Record<string, number>>({});

  const model = useMemo<AcademicModel>(() => {
    const policy = loadPolicy(profile.college);
    const curriculum = loadCurriculum(profile.college);
    const adjustable = countedCourses(courses, policy).filter((course) => course.status === 'in_progress');
    const adjustableIds = new Set(adjustable.map((course) => course.id));
    const values = Object.fromEntries(
      adjustable.map((course) => [course.id, expected[course.id] ?? estimateScore(course)] as const),
    );
    return {
      policy,
      curriculum,
      weighted: weightedScore(courses, policy),
      progress: curriculumProgress(curriculum, courses),
      suggested: suggestedCourses(curriculum, profile.grade, courses),
      semester: currentSemester(profile.grade),
      byCode: new Map(courses.map((course) => [course.code, course])),
      adjustable,
      uncounted: courses.filter((course) => course.status === 'in_progress' && !adjustableIds.has(course.id)),
      projected: whatIf(courses, values, policy),
      required: requiredAverage(courses, target, policy),
      expected: values,
    };
  }, [profile, courses, target, expected]);

  const snapshotTime = updatedAt ? `（${dateTime(updatedAt)}）` : '';

  return (
    <div className="space-y-6">
      <PageHeader title="学业" description="培养方案、加权和 GPA 推演，都按你学院的细则和培养方案算" accent="academic" variant="bar" />

      {status === 'expired' ? (
        <StateBanner
          kind="warning"
          title="冰岩 Key 失效"
          description={`课表和成绩为上次同步的数据${snapshotTime}，重新连接后更新`}
          action={
            <Button asChild size="sm" variant="outline">
              <Link to="/app/courses">去课程页</Link>
            </Button>
          }
        />
      ) : null}
      {status === 'rate_limited' ? (
        <StateBanner
          kind="warning"
          title="请求过于频繁"
          description={`暂时无法更新课表和成绩，以下为缓存数据${snapshotTime}`}
        />
      ) : null}

      <SummaryMetrics model={model} target={target} onTarget={setTargetDraft} />

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <CurriculumCard model={model} manualCount={manualCourses.length} />
        <WhatIfCard
          model={model}
          target={target}
          onExpected={(id, value) => setExpected((current) => ({ ...current, [id]: value }))}
        />
      </div>

      <WeightedAnalysisCard model={model} />
    </div>
  );
}

export function AcademicPage() {
  const { profile } = useProfile();
  // AppShell 没有画像时会跳到 /onboarding，这里只是把类型收窄。
  if (!profile) return null;
  return <AcademicContent profile={profile} />;
}
