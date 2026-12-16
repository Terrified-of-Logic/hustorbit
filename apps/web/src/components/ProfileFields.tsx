import { DisclosureSummary } from '@/components/common';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Controller } from 'react-hook-form';
import { cn } from 'cn';
import { COLLEGES, INTERESTS, INTEREST_GROUPS } from '@hustorbit/data';
import { request } from '@/app/api';
import { useResource } from '@/app/resources';
import { FieldSelect } from '@/components/FieldSelect';
import { SearchSelect } from '@/components/SearchSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cohortOf, gradeOf, type ProfileForm } from './profile-form';

// 保持 @/components/ProfileFields 的导出面不变，供已有调用方和测试继续使用。
export { gradeOf, profileDraft, profileDraftComplete, toProfile } from './profile-form';
export type { ProfileDraft } from './profile-form';

const TEAM_PREFERENCES = ['个人', '组队', '都可以'];

/** SearchSelect / FieldSelect 不转发 ref 和 onBlur，用 focusout 冒泡补上 RHF 的失焦校验。 */
function FieldShell({ field, onBlur, children }: { field: string; onBlur: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const handle = () => onBlur();
    node.addEventListener('focusout', handle);
    return () => node.removeEventListener('focusout', handle);
  }, [onBlur]);
  return <div ref={ref} className="space-y-2" data-profile-field={field}>{children}</div>;
}

export function ProfileFields({ form, essentialsOnly = false }: { form: ProfileForm; essentialsOnly?: boolean }) {
  const id = useId();
  const [customInterest, setCustomInterest] = useState('');
  const { control, register, setValue, clearErrors, formState: { errors } } = form;
  const value = form.watch();
  const directory = useResource<{ name: string; majors: string[] }[]>(request, '/content/colleges');
  const colleges = [...new Map([...COLLEGES, ...(directory.data ?? [])].map((item) => [item.name, item])).values()];
  const majors = colleges.find(({ name }) => name === value.college)?.majors ?? [];
  const customInterests = value.interests.filter((item) => !(INTERESTS as readonly string[]).includes(item));
  const interest = customInterest.trim();
  const canAddInterest = Boolean(interest && !value.interests.includes(interest) && value.interests.length < 8);

  // 前两组是比赛方向（和推荐直接相关），后两组是素养与发展目标，默认折叠
  const matchGroups = INTEREST_GROUPS.slice(0, 2);
  const moreGroups = INTEREST_GROUPS.slice(2);
  const moreSelected = value.interests.filter((item) => moreGroups.some((group) => (group.items as readonly string[]).includes(item))).length;

  function renderChip(item: string) {
    const selected = value.interests.includes(item);
    return (
      <Button key={item} type="button" size="sm" aria-pressed={selected} disabled={!selected && value.interests.length >= 8}
        variant="choice" className="h-9 max-w-full justify-center px-3 text-sm wrap-anywhere whitespace-normal"
        onClick={() => setValue('interests', selected
          ? value.interests.filter((entry) => entry !== item) : [...value.interests, item], { shouldDirty: true, shouldValidate: true })}>
        {item}
      </Button>
    );
  }

  const directionItems = [...matchGroups.flatMap((group) => group.items), ...customInterests];
  const moreItems = moreGroups.flatMap((group) => group.items);
  const yearError = errors.enrollmentYear?.message ?? errors.targetCohort?.message;

  function addInterest() {
    if (!canAddInterest) return;
    setValue('interests', [...value.interests, interest], { shouldDirty: true, shouldValidate: true });
    setCustomInterest('');
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Controller control={control} name="college" render={({ field }) => (
          <FieldShell field="college" onBlur={field.onBlur}>
            <Label htmlFor={`${id}-college`}>学院 <span className="text-destructive">*</span></Label>
            <SearchSelect id={`${id}-college`} placeholder="搜索学院" value={field.value} options={colleges.map(({ name }) => name)}
              onChange={(college) => {
                const nextMajors = colleges.find(({ name }) => name === college)?.majors ?? [];
                const currentMajor = form.getValues('major');
                field.onChange(college);
                if (!nextMajors.includes(currentMajor)) {
                  setValue('major', '', { shouldDirty: true });
                  clearErrors('major');
                }
              }} />
            {errors.college ? <p role="alert" className="text-sm text-destructive">{errors.college.message}</p> : null}
          </FieldShell>
        )} />
        <Controller control={control} name="major" render={({ field }) => (
          <FieldShell field="major" onBlur={field.onBlur}>
            <Label htmlFor={`${id}-major`}>专业 <span className="text-destructive">*</span></Label>
            <SearchSelect id={`${id}-major`} placeholder="搜索专业" value={field.value} options={majors}
              onChange={field.onChange} />
            {errors.major ? <p role="alert" className="text-sm text-destructive">{errors.major.message}</p> : null}
          </FieldShell>
        )} />
        <Controller control={control} name="enrollmentYear" render={({ field }) => (
          <div className="space-y-2" data-profile-field="enrollmentYear">
            <Label htmlFor={`${id}-enrollment`}>入学年份 <span className="text-destructive">*</span>
              <span className="ml-auto text-ink-2" aria-live="polite">{gradeOf(field.value)}</span>
            </Label>
            <Input id={`${id}-enrollment`} type="number" inputMode="numeric" min={2000} max={2100} required
              value={field.value} aria-invalid={Boolean(errors.enrollmentYear)} aria-describedby={`${id}-enrollment-note`}
              onChange={(event) => {
                field.onChange(event);
                setValue('targetCohort', cohortOf(event.target.value), { shouldDirty: true, shouldValidate: true });
              }}
              onBlur={field.onBlur} />
          </div>
        )} />
        <p id={`${id}-enrollment-note`} aria-live="polite" role={yearError ? 'alert' : undefined}
          className={cn('self-center text-sm', yearError ? 'text-destructive' : 'text-ink-2')}>
          {yearError ?? (value.targetCohort ? `按四年制预计 ${value.targetCohort} 届毕业` : '请填写四位入学年份')}
        </p>
      </div>

      {!essentialsOnly ? <>
      <fieldset className="space-y-3 border-t border-line pt-5" data-profile-field="interests">
        <legend className="flex w-full items-center justify-between text-sm font-medium lg:text-xl lg:leading-7 lg:font-semibold">
          <span>兴趣</span>
          <span className="meta-zh tabular">已选 {value.interests.length} / 8</span>
        </legend>
        {errors.interests ? <p role="alert" className="text-sm text-destructive">{errors.interests.message}</p> : null}
        <div className="space-y-2">
          <p className="meta-zh lg:font-semibold! lg:pl-1.5 lg:pb-1">比赛方向</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {directionItems.map(renderChip)}
          </div>
        </div>

        <details className="border-t border-line pt-4" open={moreSelected > 0 || undefined}>
          <DisclosureSummary className="text-sm font-medium lg:font-semibold">更多偏好 素养与发展目标</DisclosureSummary>
          <div className="space-y-2 pt-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {moreItems.map(renderChip)}
            </div>
          </div>
        </details>

        <div className="flex items-center gap-3">
          <Input aria-label="自定义兴趣" placeholder="添加自定义兴趣" maxLength={100} value={customInterest}
            onChange={(event) => setCustomInterest(event.target.value)} onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault();
                addInterest();
              }
            }} />
          <Button type="button" variant="outline" onClick={addInterest} disabled={!canAddInterest}>添加</Button>
        </div>
      </fieldset>

      <details className="space-y-4 border-t border-line pt-5">
        <DisclosureSummary className="text-sm font-medium lg:font-semibold">补充偏好（选填）</DisclosureSummary>
        <div className="grid gap-4 pt-1 sm:grid-cols-2">
          <div className="space-y-2" data-profile-field="weeklyHours">
            <Label htmlFor={`${id}-hours`}>每周可投入小时</Label>
            <Input id={`${id}-hours`} type="number" min={0} max={60} step="any" {...register('weeklyHours')}
              aria-invalid={Boolean(errors.weeklyHours)}
              aria-describedby={errors.weeklyHours ? `${id}-hours-error` : undefined} />
            {errors.weeklyHours ? <p id={`${id}-hours-error`} role="alert" className="text-sm text-destructive">{errors.weeklyHours.message}</p> : null}
          </div>
          <Controller control={control} name="teamPreference" render={({ field }) => (
            <FieldShell field="teamPreference" onBlur={field.onBlur}>
              <Label htmlFor={`${id}-team`}>组队偏好</Label>
              <FieldSelect id={`${id}-team`} label="组队偏好" value={field.value} placeholder="未设置"
                onChange={field.onChange}
                options={[{ value: '', label: '未设置' }, ...TEAM_PREFERENCES.map((item) => ({ value: item, label: item }))]} />
              {errors.teamPreference ? <p role="alert" className="text-sm text-destructive">{errors.teamPreference.message}</p> : null}
            </FieldShell>
          )} />
          <div className="space-y-2 sm:col-span-2" data-profile-field="improveCourses">
            <Label htmlFor={`${id}-improve`}>想提升的课程</Label>
            <Input id={`${id}-improve`} placeholder="用顿号分隔" {...register('improveCourses')}
              aria-invalid={Boolean(errors.improveCourses)}
              aria-describedby={errors.improveCourses ? `${id}-improve-error` : undefined} />
            {errors.improveCourses ? <p id={`${id}-improve-error`} role="alert" className="text-sm text-destructive">{errors.improveCourses.message}</p> : null}
          </div>
          <Controller control={control} name="recommendationIntent" render={({ field }) => (
            <FieldShell field="recommendationIntent" onBlur={field.onBlur}>
              <Label htmlFor={`${id}-intent`}>推免意向</Label>
              <FieldSelect id={`${id}-intent`} label="推免意向" value={field.value} placeholder="未设置"
                onChange={field.onChange}
                options={[{ value: '', label: '未设置' }, { value: 'true', label: '考虑推免' }, { value: 'false', label: '暂不考虑' }]} />
              {errors.recommendationIntent ? <p role="alert" className="text-sm text-destructive">{errors.recommendationIntent.message}</p> : null}
            </FieldShell>
          )} />
        </div>
      </details>
      </> : null}
    </div>
  );
}
