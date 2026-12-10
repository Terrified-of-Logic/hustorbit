import { useId } from 'react';
import { COLLEGE_MAJORS, COLLEGE_NAMES, GRADES, INTERESTS } from '@hustorbit/data';
import type { Grade } from '@hustorbit/rules';
import type { ProfileInput, ProfileRecord } from '@/app/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export interface ProfileDraft {
  college: string;
  major: string;
  enrollmentYear: string;
  grade: Grade;
  targetCohort: string;
  interests: string[];
  competitionExperience: string;
  weeklyHours: string;
  teamPreference: string;
  improveCourses: string;
  recommendationIntent: string;
}

export function profileDraft(record: ProfileRecord | null): ProfileDraft {
  const year = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Shanghai', year: 'numeric' }).format(new Date()));
  return {
    college: record?.college ?? '',
    major: record?.major ?? '',
    enrollmentYear: String(record?.enrollmentYear ?? year),
    grade: record?.grade ?? '大一',
    targetCohort: String(record?.targetCohort ?? year + 4),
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
  const majors = COLLEGE_MAJORS[value.college] ?? [];
  const collegeOptions = value.college && !COLLEGE_NAMES.includes(value.college)
    ? [value.college, ...COLLEGE_NAMES]
    : COLLEGE_NAMES;
  const majorOptions = value.major && !majors.includes(value.major) ? [value.major, ...majors] : majors;
  const interests = [...new Set([...INTERESTS, ...value.interests])];

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-college`}>学院</Label>
          <select
            id={`${id}-college`}
            required
            value={value.college}
            className="h-8 w-full rounded-none border border-input bg-transparent px-3 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
            onChange={(event) => onChange({ ...value, college: event.target.value, major: '' })}
          >
            <option value="">请选择学院</option>
            {collegeOptions.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-major`}>专业</Label>
          <select
            id={`${id}-major`}
            required
            disabled={!value.college}
            value={value.major}
            className="h-8 w-full rounded-none border border-input bg-transparent px-3 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
            onChange={(event) => onChange({ ...value, major: event.target.value })}
          >
            <option value="">{value.college ? '请选择专业' : '请先选择学院'}</option>
            {majorOptions.map((major) => <option key={major} value={major}>{major}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-enrollment`}>入学年份</Label>
          <Input id={`${id}-enrollment`} type="number" min={2000} max={2100} required value={value.enrollmentYear} onChange={(event) => onChange({ ...value, enrollmentYear: event.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-cohort`}>目标毕业届别</Label>
          <Input id={`${id}-cohort`} type="number" min={value.enrollmentYear || 2000} max={9999} required value={value.targetCohort} onChange={(event) => onChange({ ...value, targetCohort: event.target.value })} />
        </div>
      </div>

      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">年级</legend>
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
        <p className="text-xs text-muted-foreground">最多选择 8 项</p>
      </fieldset>
      <details className="space-y-3 rounded border p-3">
        <summary className="cursor-pointer text-sm font-medium">竞赛和学业偏好（选填）</summary>
        <div className="grid gap-3 sm:grid-cols-2">
          <Label className="flex flex-col items-start">竞赛经历<Input maxLength={500} value={value.competitionExperience}
            onChange={(event) => onChange({ ...value, competitionExperience: event.target.value })} /></Label>
          <Label className="flex flex-col items-start">每周可投入小时<Input type="number" min={0} max={60} step="any" value={value.weeklyHours}
            onChange={(event) => onChange({ ...value, weeklyHours: event.target.value })} /></Label>
          <Label className="flex flex-col items-start">组队偏好<Input maxLength={50} value={value.teamPreference}
            onChange={(event) => onChange({ ...value, teamPreference: event.target.value })} /></Label>
          <Label className="flex flex-col items-start">想提升的课程<Input placeholder="用顿号分隔" value={value.improveCourses}
            onChange={(event) => onChange({ ...value, improveCourses: event.target.value })} /></Label>
          <Label className="flex flex-col items-start">推免意向<select className="rounded-none border bg-background p-1" value={value.recommendationIntent}
            onChange={(event) => onChange({ ...value, recommendationIntent: event.target.value })}>
            <option value="">未设置</option><option value="true">考虑推免</option><option value="false">暂不考虑</option>
          </select></Label>
        </div>
      </details>
    </div>
  );
}

export function toProfile(draft: ProfileDraft): Pick<ProfileInput, keyof ProfileDraft> {
  return {
    ...draft, college: draft.college.trim(), major: draft.major.trim(),
    enrollmentYear: Number(draft.enrollmentYear), targetCohort: Number(draft.targetCohort),
    competitionExperience: draft.competitionExperience.trim(), teamPreference: draft.teamPreference.trim(),
    weeklyHours: draft.weeklyHours === '' ? undefined : Number(draft.weeklyHours),
    improveCourses: [...new Set(draft.improveCourses.split(/[、,，]/).map((item) => item.trim()).filter(Boolean))],
    recommendationIntent: draft.recommendationIntent === '' ? undefined : draft.recommendationIntent === 'true',
  };
}
