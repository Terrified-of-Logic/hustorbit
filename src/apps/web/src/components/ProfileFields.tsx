import { useId } from 'react';
import { COLLEGES, GRADES, INTERESTS } from '@hustorbit/data';
import type { Grade } from '@hustorbit/rules';
import { request, type ProfileInput, type ProfileRecord } from '@/app/api';
import { useResource } from '@/app/resources';
import { FieldSelect } from '@/components/FieldSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export interface ProfileDraft {
  college: string;
  major: string;
  enrollmentYear: string;
  grade: Grade | '';
  targetCohort: string;
  interests: string[];
  competitionExperience: string;
  weeklyHours: string;
  teamPreference: string;
  improveCourses: string;
  recommendationIntent: string;
}

const TEAM_PREFERENCES = ['个人', '组队', '都可以'];

/** 届别 = 入学年份 + 4；只读展示，删掉一个必填项和一处不一致的来源。 */
function cohortOf(enrollmentYear: string) {
  const year = Number(enrollmentYear);
  return Number.isInteger(year) && year >= 2000 && year <= 2100 ? String(year + 4) : '';
}

export function profileDraft(record: ProfileRecord | null): ProfileDraft {
  const year = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Shanghai', year: 'numeric' }).format(new Date()));
  const enrollmentYear = String(record?.enrollmentYear ?? year);
  return {
    college: record?.college ?? '',
    major: record?.major ?? '',
    enrollmentYear,
    // 年级不预设：默认「大一」会让没注意的大二学生直接写错画像。
    grade: record?.grade ?? '',
    targetCohort: String(record?.targetCohort ?? cohortOf(enrollmentYear)),
    interests: record?.interests ?? [],
    competitionExperience: record?.competitionExperience ?? '',
    weeklyHours: record?.weeklyHours?.toString() ?? '',
    teamPreference: record?.teamPreference ?? '',
    improveCourses: record?.improveCourses.join('、') ?? '',
    recommendationIntent: record?.recommendationIntent === undefined ? '' : String(record.recommendationIntent),
  };
}

export function ProfileFields({ value, onChange }: { value: ProfileDraft; onChange: (next: ProfileDraft) => void }) {
  const id = useId();
  const directory = useResource<{ name: string; majors: string[] }[]>(request, '/content/colleges');
  const colleges = directory.data?.length ? directory.data : COLLEGES;
  const majors = colleges.find(({ name }) => name === value.college)?.majors ?? [];
  const interests = [...new Set([...INTERESTS, ...value.interests])];
  const cohort = cohortOf(value.enrollmentYear);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-college`}>学院 <span className="text-destructive">*</span></Label>
          <Input id={`${id}-college`} list={`${id}-colleges`} required value={value.college} onChange={(event) => onChange({ ...value, college: event.target.value })} />
          <datalist id={`${id}-colleges`}>
            {colleges.map(({ name }) => <option key={name} value={name} />)}
          </datalist>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-major`}>专业 <span className="text-destructive">*</span></Label>
          <Input id={`${id}-major`} list={`${id}-majors`} required value={value.major} onChange={(event) => onChange({ ...value, major: event.target.value })} />
          <datalist id={`${id}-majors`}>
            {majors.map((major) => <option key={major} value={major} />)}
          </datalist>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-enrollment`}>入学年份 <span className="text-destructive">*</span></Label>
          <Input id={`${id}-enrollment`} type="number" min={2000} max={2100} required value={value.enrollmentYear}
            onChange={(event) => onChange({ ...value, enrollmentYear: event.target.value, targetCohort: cohortOf(event.target.value) || value.targetCohort })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-cohort`}>目标毕业届别</Label>
          <Input id={`${id}-cohort`} readOnly value={cohort} placeholder="填入学年份后自动得出" className="bg-muted/50" />
        </div>
      </div>

      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">年级 <span className="text-destructive">*</span></legend>
        <div className="grid grid-cols-4 gap-2">
          {GRADES.map((grade) => (
            <Button key={grade} type="button" aria-pressed={value.grade === grade} variant={value.grade === grade ? 'default' : 'outline'} onClick={() => onChange({ ...value, grade })}>
              {grade}
            </Button>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">兴趣</legend>
        <div className="flex flex-wrap gap-2">
          {interests.map((interest) => {
            const selected = value.interests.includes(interest);
            return (
              <Button key={interest} type="button" size="sm" aria-pressed={selected} disabled={!selected && value.interests.length >= 8}
                variant={selected ? 'default' : 'outline'} onClick={() => onChange({ ...value, interests: selected
                  ? value.interests.filter((item) => item !== interest) : [...value.interests, interest] })}>
                {interest}
              </Button>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">已选 {value.interests.length} / 8 · 决定比赛推荐和资料匹配</p>
      </fieldset>

      <details className="space-y-3 border border-line p-3">
        <summary className="cursor-pointer text-sm font-medium">补充偏好（选填）</summary>
        <p className="text-xs text-muted-foreground">填了比赛推荐更准；不填也能用，只是排序更泛。</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-hours`}>每周可投入小时</Label>
            <Input id={`${id}-hours`} type="number" min={0} max={60} step="any" value={value.weeklyHours}
              onChange={(event) => onChange({ ...value, weeklyHours: event.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-team`}>组队偏好</Label>
            <FieldSelect id={`${id}-team`} label="组队偏好" value={value.teamPreference} placeholder="未设置"
              onChange={(next) => onChange({ ...value, teamPreference: next })}
              options={[{ value: '', label: '未设置' }, ...TEAM_PREFERENCES.map((item) => ({ value: item, label: item }))]} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor={`${id}-improve`}>想提升的课程</Label>
            <Input id={`${id}-improve`} placeholder="用顿号分隔" value={value.improveCourses}
              onChange={(event) => onChange({ ...value, improveCourses: event.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-intent`}>推免意向</Label>
            <FieldSelect id={`${id}-intent`} label="推免意向" value={value.recommendationIntent} placeholder="未设置"
              onChange={(next) => onChange({ ...value, recommendationIntent: next })}
              options={[{ value: '', label: '未设置' }, { value: 'true', label: '考虑推免' }, { value: 'false', label: '暂不考虑' }]} />
          </div>
        </div>
      </details>
    </div>
  );
}

export function profileDraftComplete(draft: ProfileDraft) {
  return Boolean(draft.college.trim() && draft.major.trim() && draft.grade && draft.enrollmentYear && draft.targetCohort);
}

export function toProfile(draft: ProfileDraft): Pick<ProfileInput, keyof ProfileDraft> {
  if (!draft.grade) throw new Error('请选择年级');
  const grade = draft.grade;
  return {
    ...draft, grade, college: draft.college.trim(), major: draft.major.trim(),
    enrollmentYear: Number(draft.enrollmentYear), targetCohort: Number(draft.targetCohort),
    competitionExperience: draft.competitionExperience.trim(), teamPreference: draft.teamPreference.trim(),
    weeklyHours: draft.weeklyHours === '' ? undefined : Number(draft.weeklyHours),
    improveCourses: [...new Set(draft.improveCourses.split(/[、,，]/).map((item) => item.trim()).filter(Boolean))],
    recommendationIntent: draft.recommendationIntent === '' ? undefined : draft.recommendationIntent === 'true',
  };
}
