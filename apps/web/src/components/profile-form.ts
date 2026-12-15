import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useRef, useState } from 'react';
import { useForm, type FieldErrors, type UseFormReturn } from 'react-hook-form';
import { z } from 'zod';
import { GRADES } from '@hustorbit/data';
import { ApiError, type ProfileInput, type ProfileRecord } from '@/app/api';

export interface ProfileDraft {
  college: string;
  major: string;
  enrollmentYear: string;
  targetCohort: string;
  interests: string[];
  competitionExperience: string;
  weeklyHours: string;
  teamPreference: string;
  improveCourses: string;
  recommendationIntent: string;
}

export type ProfileForm = UseFormReturn<ProfileDraft>;

/** 届别 = 入学年份 + 4；只读展示，删掉一个必填项和一处不一致的来源。 */
export function cohortOf(enrollmentYear: string) {
  const year = Number(enrollmentYear);
  return Number.isInteger(year) && year >= 2000 && year <= 2100 ? String(year + 4) : '';
}

function academicYear() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: 'numeric',
  }).formatToParts(new Date());
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value);
  return part('year') - (part('month') < 9 ? 1 : 0);
}

export function gradeOf(year: string) {
  if (!cohortOf(year)) return '';
  return GRADES[Math.max(0, Math.min(GRADES.length - 1, academicYear() - Number(year)))];
}

export function profileDraft(record: ProfileRecord | null): ProfileDraft {
  const enrollmentYear = String(record?.enrollmentYear ?? academicYear());
  return {
    college: record?.college ?? '',
    major: record?.major ?? '',
    enrollmentYear,
    targetCohort: String(record?.targetCohort ?? cohortOf(enrollmentYear)),
    interests: record?.interests ?? [],
    competitionExperience: record?.competitionExperience ?? '',
    weeklyHours: record?.weeklyHours?.toString() ?? '',
    teamPreference: record?.teamPreference ?? '',
    improveCourses: record?.improveCourses.join('、') ?? '',
    recommendationIntent: record?.recommendationIntent === undefined ? '' : String(record.recommendationIntent),
  };
}

/** 想提升的课程：顿号或中英文逗号分隔，去空白、去重、丢空项。校验和提交共用同一套口径。 */
export function splitCourses(value: string) {
  return [...new Set(value.split(/[、,，]/).map((item) => item.trim()).filter(Boolean))];
}

/** 保留旧调用方的完整性判断；表单提交校验统一由 profileSchema 负责。 */
export function profileDraftComplete(draft: ProfileDraft) {
  return Boolean(draft.college.trim() && draft.major.trim() && gradeOf(draft.enrollmentYear) && draft.targetCohort);
}

export function toProfile(draft: ProfileDraft): Pick<ProfileInput, keyof ProfileDraft | 'grade'> {
  const grade = gradeOf(draft.enrollmentYear);
  if (!grade) throw new Error('请填写有效的入学年份');
  return {
    ...draft, grade, college: draft.college.trim(), major: draft.major.trim(),
    enrollmentYear: Number(draft.enrollmentYear), targetCohort: Number(draft.targetCohort),
    competitionExperience: draft.competitionExperience.trim(), teamPreference: draft.teamPreference.trim(),
    weeklyHours: draft.weeklyHours === '' ? undefined : Number(draft.weeklyHours),
    improveCourses: splitCourses(draft.improveCourses),
    recommendationIntent: draft.recommendationIntent === '' ? undefined : draft.recommendationIntent === 'true',
  };
}

/** 表单字段顺序，也是校验失败时聚焦和滚动的顺序。 */
const UI_FIELDS = [
  'college',
  'major',
  'enrollmentYear',
  'targetCohort',
  'interests',
  'weeklyHours',
  'teamPreference',
  'improveCourses',
  'recommendationIntent',
] as const;

export type ProfileFieldName = keyof ProfileDraft;

/** 与后端 /profile 的字段校验保持一致；文案沿用现有提示或后端已有文案。 */
export const profileSchema = z.object({
  college: z.string().superRefine((value, ctx) => {
    if (!value.trim()) ctx.addIssue({ code: 'custom', message: '请选择学院' });
  }),
  major: z.string().superRefine((value, ctx) => {
    if (!value.trim()) ctx.addIssue({ code: 'custom', message: '请填写专业' });
  }),
  enrollmentYear: z.string().superRefine((value, ctx) => {
    if (!value.trim()) {
      ctx.addIssue({ code: 'custom', message: '请填写四位入学年份' });
      return;
    }
    if (!cohortOf(value)) ctx.addIssue({ code: 'custom', message: '入学年份须在 2000–2100 之间' });
  }),
  targetCohort: z.string(),
  interests: z.array(z.string()).superRefine((items, ctx) => {
    const unique = new Set(items.map((item) => item.trim())).size;
    if (items.length > 8 || unique !== items.length) {
      ctx.addIssue({ code: 'custom', message: '兴趣最多 8 项且不可重复' });
    }
  }),
  competitionExperience: z.string(),
  weeklyHours: z.string().superRefine((value, ctx) => {
    if (value === '') return;
    const hours = Number(value);
    if (!Number.isFinite(hours) || hours < 0 || hours > 60) {
      ctx.addIssue({ code: 'custom', message: '每周投入须在 0–60 小时之间' });
    }
  }),
  teamPreference: z.string(),
  improveCourses: z.string().superRefine((value, ctx) => {
    if (splitCourses(value).length > 20) ctx.addIssue({ code: 'custom', message: '希望提升的课程最多 20 项' });
  }),
  recommendationIntent: z.string(),
}).superRefine((value, ctx) => {
  // 入学年份本身不合法时只报年份错误；年份合法后再确认届别（后端同样要求不早于入学年份）。
  if (!cohortOf(value.enrollmentYear)) return;
  const entry = Number(value.enrollmentYear);
  const cohort = Number(value.targetCohort);
  if (!value.targetCohort.trim() || !Number.isInteger(cohort) || cohort < entry || cohort > 9999) {
    ctx.addIssue({ code: 'custom', path: ['targetCohort'], message: '推免届别须为不早于入学年份的四位数年份' });
  }
});

export interface ProfileFormHandle {
  form: ProfileForm;
  /** 表单基线；Account 用它算变更字段，保存、取消或同步记录后更新。 */
  baseline: { current: ProfileDraft };
  resetTo: (values: ProfileDraft) => void;
}

/**
 * 画像表单状态只归 React Hook Form 所有：ProfileFields 读写同一份 formState，
 * Onboarding / Account 不再各自维护 draft 副本。默认值只在首次挂载时从 record 读取，
 * 之后由页面决定何时 reset（Onboarding 提交即离开，Account 在保存/取消/记录变化时同步）。
 */
export function useProfileForm(record: ProfileRecord | null): ProfileFormHandle {
  const [initial] = useState(() => profileDraft(record));
  const baseline = useRef(initial);
  const form = useForm<ProfileDraft>({
    defaultValues: initial,
    resolver: zodResolver(profileSchema),
    // 字段级校验在 blur 后出现；提交时再统一校验并聚焦第一个错误。
    mode: 'onTouched',
    shouldFocusError: false,
  });
  const resetTo = useCallback((values: ProfileDraft) => {
    baseline.current = values;
    form.reset(values);
  }, [form]);
  return { form, baseline, resetTo };
}

/**
 * 把校验错误聚焦到对应控件。SearchSelect / FieldSelect 没有转发 ref，
 * 所以按 ProfileFields 上的 data-profile-field 包装找到输入框或触发器。
 */
export function focusProfileField(form: HTMLFormElement | null, field: ProfileFieldName) {
  if (!form) return;
  // 届别没有独立输入，提示显示在入学年份旁边。
  const name = field === 'targetCohort' ? 'enrollmentYear' : field;
  const control = form.querySelector<HTMLElement>(
    `[data-profile-field="${name}"] input, [data-profile-field="${name}"] textarea, [data-profile-field="${name}"] select, [data-profile-field="${name}"] [role="combobox"], [data-profile-field="${name}"] button`,
  );
  if (!control) return;
  // 补充偏好默认折叠；错误落在折叠区里时先展开，否则聚焦和滚动都看不到字段。
  const details = control.closest('details');
  if (details) details.open = true;
  control.focus();
  control.scrollIntoView?.({ block: 'center' });
}

export function focusFirstProfileError(form: HTMLFormElement | null, errors: FieldErrors<ProfileDraft>) {
  const first = UI_FIELDS.find((name) => Boolean(errors[name]));
  if (first) focusProfileField(form, first);
}

/** 当前表单里有没有这个字段的展示位；Onboarding 只展示必填项，隐藏字段的错误不能吞掉。 */
function fieldVisible(form: HTMLFormElement | null, field: ProfileFieldName) {
  if (!form) return true;
  const name = field === 'targetCohort' ? 'enrollmentYear' : field;
  return Boolean(form.querySelector(`[data-profile-field="${name}"]`));
}

/**
 * 服务端字段错误落到对应字段并聚焦第一个。全部字段错误都已展示时返回 true；
 * 没有可展示的字段错误或还有隐藏字段错误时返回 false，由页面再用 describeError 显示整条错误。
 */
export function applyProfileServerErrors(form: ProfileForm, error: unknown, formElement?: HTMLFormElement | null) {
  if (!(error instanceof ApiError)) return false;
  const mapped = UI_FIELDS.flatMap((name) => {
    const message = error.fields[name];
    return message && fieldVisible(formElement ?? null, name) ? [{ name, message }] : [];
  });
  if (!mapped.length) return false;
  for (const { name, message } of mapped) form.setError(name, { type: 'server', message });
  focusProfileField(formElement ?? null, mapped[0].name);
  return Object.keys(error.fields).every((name) => !error.fields[name] || mapped.some((item) => item.name === name));
}
