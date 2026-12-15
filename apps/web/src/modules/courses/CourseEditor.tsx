import { useEffect, useMemo, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, type FieldErrors } from 'react-hook-form';
import type { CourseRecord } from '@hustorbit/rules';
import { describeError } from '@/app/api';
import { useAcademicCatalog } from '@/app/academic-data';
import { useBingyan } from '@/app/course-data';
import { currentTerm, useProfile } from '@/app/store';
import { ConfirmDialog, DisclosureSummary } from '@/components/common';
import { FieldSelect } from '@/components/FieldSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import {
  buildManualCourseInput,
  COURSE_CATEGORIES,
  courseFormSchema,
  courseMatch,
  initialCourseValues,
  type CourseFormValues,
} from './course-form';
import { CREDIT_SOURCES } from './CourseResources';

const categoryOptions = COURSE_CATEGORIES.map((value) => ({ value, label: value }));
export type EditorTarget = CourseRecord | 'current' | 'completed';

/** 校验失败时与 schema 一致的提示和焦点顺序。 */
const errorFocusOrder: { field: keyof CourseFormValues; id: string }[] = [
  { field: 'name', id: 'course-name' },
  { field: 'score', id: 'course-score' },
  { field: 'credits', id: 'course-credits' },
  { field: 'category', id: 'course-category' },
  { field: 'term', id: 'course-term' },
  { field: 'instructor', id: 'course-instructor' },
  { field: 'gradedOn', id: 'course-gradedOn' },
];

function errorMessage(error: unknown) {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') return error.message;
  return undefined;
}

export function semesterLabel(term?: string) {
  if (!term || !/^\d{4}[12]$/.test(term)) return term ?? '';
  const year = Number(term.slice(0, 4));
  return `${year}–${year + 1} 学年 第${term[4] === '1' ? '一' : '二'}学期`;
}

function semesterOptions(current: string, selected: string, enrollmentYear?: number) {
  const year = Number(current.slice(0, 4));
  const first = Math.min(year - 6, enrollmentYear ?? year);
  const options = [];
  for (let y = year + 1; y >= first; y--) {
    for (const value of [`${y}2`, `${y}1`]) {
      options.push({ value, label: semesterLabel(value) + (current === value ? '（本学期）' : '') });
    }
  }
  if (!options.some(({ value }) => value === selected)) options.unshift({ value: selected, label: semesterLabel(selected) });
  return options;
}

export function CourseEditor({ target, feedback, onClose, onSaved, restoreFocus }: {
  target: EditorTarget;
  feedback: string;
  onClose: () => void;
  onSaved: (name: string, completed: boolean, more: boolean) => void;
  restoreFocus: (event: Event) => void;
}) {
  const course = typeof target === 'string' ? undefined : target;
  const { addManualCourse, saveGrade } = useBingyan();
  const { published, curriculum } = useAcademicCatalog();
  const { record } = useProfile();
  const year = record?.enrollmentYear;
  const now = currentTerm();
  const [initial, setInitial] = useState(() => {
    const semester = course?.semester;
    const inferred = year && semester && course?.assumed ? `${year + Math.floor((semester - 1) / 2)}${semester % 2 ? 1 : 2}` : now;
    return initialCourseValues(target !== 'current', course?.term || inferred, course);
  });
  const [error, setError] = useState('');
  const [discard, setDiscard] = useState(false);
  const [saving, setSaving] = useState(false);
  const [nameFocused, setNameFocused] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const schema = useMemo(() => courseFormSchema({ curriculum, course }), [curriculum, course]);
  const resolver = useMemo(() => zodResolver(schema), [schema]);
  const {
    register, handleSubmit, watch, setValue, reset, control,
  } = useForm<CourseFormValues>({ defaultValues: initial, resolver, shouldFocusError: false });

  const values = watch();
  const { name, credits, code, category, gradeLabel, term, completed, retake } = values;
  const busy = saving;
  const dirty = (Object.keys(initial) as (keyof CourseFormValues)[]).some((field) => values[field] !== initial[field]);
  const terms = useMemo(() => semesterOptions(now, initial.term, year), [now, initial.term, year]);
  const { matched, original, planCredits } = useMemo(
    () => courseMatch(curriculum, { name, code }, course),
    [curriculum, name, code, course],
  );
  // 添加课程时，输入课程名就从培养方案里给候选，选中后自动带出代码、学分和类别。
  const candidates = useMemo(() => {
    const query = name.normalize('NFKC').replace(/\s/g, '').toLowerCase();
    if (query.length < 1) return [];
    return curriculum.courses
      .filter((item) => `${item.name} ${item.code}`.normalize('NFKC').replace(/\s/g, '').toLowerCase().includes(query))
      .sort((a, b) => (a.semester || 99) - (b.semester || 99) || a.name.localeCompare(b.name, 'zh'))
      .slice(0, 8);
  }, [curriculum.courses, name]);
  const source = course && original && course.creditSource ? CREDIT_SOURCES[course.creditSource] : undefined;
  const reference = course && original && !course.credits ? course.creditCandidate : undefined;
  const gradeLabels = Object.keys(published?.gradeScaleValues ?? {});
  if (initial.gradeLabel && !gradeLabels.includes(initial.gradeLabel)) gradeLabels.push(initial.gradeLabel);

  useEffect(() => {
    if (!dirty && !busy) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, busy]);

  function clearError() {
    setError('');
  }

  function focusField(id: string) {
    (form.current?.querySelector<HTMLElement>(`#${id}`) ?? document.getElementById(id))?.focus();
  }

  function close() {
    if (busy) return;
    if (dirty) setDiscard(true);
    else onClose();
  }

  function focusFirst() {
    const element = form.current;
    if (!element) return;
    element.scrollTop = 0;
    element.querySelector<HTMLElement>(!course ? '#course-name' : course.gradeLabel ? '#course-grade-label' : '#course-score')?.focus({ preventScroll: true });
  }

  function onInvalid(errors: FieldErrors<CourseFormValues>) {
    for (const { field, id } of errorFocusOrder) {
      const message = errorMessage(errors[field]);
      if (!message) continue;
      setError(message);
      focusField(id);
      return;
    }
  }

  const submit = handleSubmit(async (submitted, event) => {
    if (busy) return;
    const more = (event?.nativeEvent as SubmitEvent | undefined)?.submitter?.getAttribute('value') === 'more';
    const input = buildManualCourseInput(submitted, { course, matched, planCredits });
    setError('');
    setSaving(true);
    try {
      if (course?.gradeId) await saveGrade(input, course.gradeId);
      else await addManualCourse(input);
      if (more) {
        const next = initialCourseValues(submitted.completed, submitted.term);
        setInitial(next);
        reset(next);
        requestAnimationFrame(focusFirst);
      }
      onSaved(input.name, submitted.completed, more);
    } catch (cause) { setError(describeError(cause)); }
    finally { setSaving(false); }
  }, onInvalid);

  const pickCandidate = (item: (typeof curriculum.courses)[number]) => {
    setValue('name', item.name);
    setValue('code', item.code);
    setValue('credits', String(item.credits));
    setValue('category', item.category);
    clearError();
    setNameFocused(false);
  };

  const nameField = (withCandidates: boolean) => <div className="space-y-1">
    <Label className="flex flex-col items-start" htmlFor="course-name">课程名
      <Input id="course-name" required maxLength={50} autoComplete="off"
        {...register('name', {
          onChange: () => { clearError(); setNameFocused(true); },
          onBlur: () => window.setTimeout(() => setNameFocused(false), 120),
        })}
        onFocus={() => setNameFocused(true)} />
    </Label>
    {withCandidates && nameFocused && candidates.length ? <ul aria-label="培养方案课程候选"
      className="control-menu max-h-56 divide-y divide-line/40 overflow-y-auto border border-line bg-card animate-in fade-in-0 slide-in-from-top-1">
      {candidates.map((item) => <li key={item.code || item.name}>
        <button type="button" className="control-option flex w-full items-baseline justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-course-soft"
          onMouseDown={(event) => {
            event.preventDefault();
            pickCandidate(item);
          }}>
          <span className="min-w-0 wrap-anywhere">{item.name}</span>
          <span className="meta-zh shrink-0">{item.semester ? `第 ${item.semester} 学期 ` : ''}{item.credits} 学分 {item.category}</span>
        </button>
      </li>)}
    </ul> : null}
  </div>;

  return <Sheet open onOpenChange={(open) => { if (!open) close(); }}>
    <SheetContent side="right" className="w-full! max-w-[480px]! gap-0 p-0" onCloseAutoFocus={restoreFocus}
      onOpenAutoFocus={(event) => { event.preventDefault(); focusFirst(); }}>
      <SheetHeader className="shrink-0 border-b pr-14">
        <SheetTitle>{course ? `${course.score == null ? '录入' : '编辑'}成绩 ${course.name}` : '添加课程'}</SheetTitle>
        <SheetDescription>{completed ? '保存后计入已修课程，加权按适用规则计算。' : '先记入在修课程，出分后再录入成绩。'}</SheetDescription>
      </SheetHeader>
      <form ref={form} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pt-4" noValidate onSubmit={submit}
        onKeyDown={(event) => {
          if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's' && !event.nativeEvent.isComposing) {
            event.preventDefault();
            if (!busy && !discard) event.currentTarget.requestSubmit();
          }
        }}>
        {feedback ? <p role="status" className="rounded-sm bg-course-soft p-3 text-course-ink">{feedback}</p> : null}
        <fieldset disabled={busy} className="min-w-0 space-y-4">
          {!course ? <fieldset className="grid min-w-0 grid-cols-2 gap-2">
            <legend className="mb-2 font-medium">课程状态</legend>
            {['在修课程', '已修课程'].map((label, index) => <Label key={label}
              className="min-h-11 cursor-pointer justify-center rounded-md border border-line has-checked:border-course has-checked:bg-course-soft has-focus-visible:ring-2 has-focus-visible:ring-ring">
              <input type="radio" name="course-status" className="size-4 accent-course" checked={completed === Boolean(index)}
                onChange={() => { setValue('completed', Boolean(index)); clearError(); }} />{label}
            </Label>)}
          </fieldset> : null}
          {!course ? nameField(true) : null}
          {completed ? <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <Label htmlFor="course-score" className="flex flex-col items-start">成绩（百分制）
              <Controller control={control} name="score" render={({ field }) => (
                <Input id="course-score" required={!gradeLabel} disabled={Boolean(gradeLabel)} type="number" inputMode="decimal"
                  min={0} max={100} step="any" placeholder={gradeLabel ? '已选择等级' : '0–100'}
                  {...field} value={gradeLabel ? published?.gradeScaleValues?.[gradeLabel] ?? '' : field.value}
                  onChange={(event) => { field.onChange(event); clearError(); }} />
              )} />
            </Label>
            {gradeLabels.length ? <div className="min-w-0 space-y-2">
              <Label htmlFor="course-grade-label">等级成绩</Label>
              <FieldSelect id="course-grade-label" label="等级成绩" value={gradeLabel}
                onChange={(value) => { setValue('gradeLabel', value); clearError(); }}
                options={[{ value: '', label: '填写百分制' }, ...gradeLabels.map((label) => ({ value: label, label }))]} />
            </div> : null}
          </div> : null}
          {course ? nameField(false) : null}
          <div className="grid min-w-0 grid-cols-2 gap-3">
            <Label htmlFor="course-credits" className="flex min-w-0 flex-col items-start">学分
              <Controller control={control} name="credits" render={({ field }) => (
                <Input id="course-credits" type="number" inputMode="decimal" min={0.01} max={60} step="any" required
                  aria-describedby="course-credit-source" readOnly={planCredits !== undefined}
                  {...field} value={planCredits ?? field.value}
                  onChange={(event) => { field.onChange(event); clearError(); }} />
              )} />
            </Label>
            <div className="min-w-0 space-y-2">
              <Label htmlFor="course-category">类别</Label>
              <FieldSelect id="course-category" label="类别" value={category} placeholder="请选择"
                onChange={(value) => { setValue('category', value); clearError(); }} options={categoryOptions} />
            </div>
            <p id="course-credit-source" className="col-span-2 text-sm text-ink-2">
              {planCredits !== undefined ? '学分来自培养方案，已自动填写并锁定。'
                : reference !== undefined ? `冰岩课程库参考 ${reference} 学分，请核对后填写。`
                  : original && initial.credits && credits === initial.credits ? `学分来源：${source ?? (course?.gradeId ? '成绩记录' : '手动录入')}`
                    : '手动填写学分，以教务系统为准。'}
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="course-term">学期</Label>
            <FieldSelect id="course-term" label="学期" value={term}
              onChange={(value) => { setValue('term', value); clearError(); }} options={terms} />
          </div>
          {completed ? <details className="space-y-3 rounded-md border border-line p-2" open={Boolean(initial.instructor || initial.gradedOn || initial.retake)}>
            <DisclosureSummary className="min-h-11">教师、出分日期与重修</DisclosureSummary>
            <div className="grid min-w-0 gap-3 p-1 sm:grid-cols-2">
                <Label htmlFor="course-instructor" className="flex flex-col items-start">教师<Input id="course-instructor" maxLength={80} {...register('instructor', { onChange: clearError })} /></Label>
                <Label htmlFor="course-gradedOn" className="flex min-w-0 flex-col items-start">出分日期<Input id="course-gradedOn" type="date" {...register('gradedOn', { onChange: clearError })} /></Label>
                <Label className="min-h-11"><input type="checkbox" className="size-4" checked={retake}
                  onChange={(event) => { setValue('retake', event.target.checked); clearError(); }} />重修</Label>

            </div>
          </details> : null}
        </fieldset>
        <div className="mobile-form-footer space-y-2 pb-4">
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" className="flex-1" disabled={busy}>{busy ? '保存中…' : error ? '重试保存' : course ? '保存成绩' : '保存'}</Button>
            {!course ? <Button type="submit" variant="outline" value="more" disabled={busy}>保存并继续添加</Button> : null}
          </div>
        </div>
      </form>
      <ConfirmDialog open={discard} title="放弃未保存的修改？" description="本次填写的内容将丢失，已保存的课程不受影响。"
        confirmLabel="放弃修改" onCancel={() => setDiscard(false)} onConfirm={onClose} />
    </SheetContent>
  </Sheet>;
}
