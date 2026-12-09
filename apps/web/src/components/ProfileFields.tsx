import { useId } from 'react';
import { COLLEGES, GRADES, INTERESTS } from '@hustorbit/data';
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
  };
}

export function ProfileFields({ value, onChange }: { value: ProfileDraft; onChange: (next: ProfileDraft) => void }) {
  const id = useId();
  const majors = COLLEGES.find(({ name }) => name === value.college)?.majors ?? [];
  const interests = [...new Set([...INTERESTS, ...value.interests])];

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-college`}>学院</Label>
          <Input id={`${id}-college`} list={`${id}-colleges`} required value={value.college} onChange={(event) => onChange({ ...value, college: event.target.value })} />
          <datalist id={`${id}-colleges`}>
            {COLLEGES.map(({ id, name }) => <option key={id} value={name} />)}
          </datalist>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-major`}>专业</Label>
          <Input id={`${id}-major`} list={`${id}-majors`} required value={value.major} onChange={(event) => onChange({ ...value, major: event.target.value })} />
          <datalist id={`${id}-majors`}>
            {majors.map((major) => <option key={major} value={major} />)}
          </datalist>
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
    </div>
  );
}

export function toProfile(draft: ProfileDraft): Pick<ProfileInput, keyof ProfileDraft> {
  return { ...draft, college: draft.college.trim(), major: draft.major.trim(), enrollmentYear: Number(draft.enrollmentYear), targetCohort: Number(draft.targetCohort) };
}
