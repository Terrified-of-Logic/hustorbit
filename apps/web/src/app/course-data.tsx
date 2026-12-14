import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import type { CourseCategory, CourseRecord, Difficulty } from '@hustorbit/rules';
import { uid } from '@/lib/format';
import { type CourseFeed, type GradeRecord, type ManualCourse } from './api';
import { invalidateResources } from './query';
import { useResource } from './resources';
import { currentTerm, useApp, type ManualCourseInput } from './store';

const categories: CourseCategory[] = ['必修', '限选', '任选', '实践'];

function courseCategory(value?: string) {
  return categories.find((category) => category === value);
}

/** 冰岩课表把工训、考试也当成排课条目，名字带 [工训]/[考试] 前缀，还夹换行。 */
const SCHEDULE_TAG = /^\s*\[([^\]]+)\]\s*([\s\S]*)$/;

function cleanCourseName(value: string) {
  return value.replace(/\s+/g, ' ').trim();
}

function courseNameKey(value: string) {
  return value.normalize('NFKC').replace(/\s/g, '').toLowerCase();
}

/** 冰岩只给「第几周、星期几」，考试日期按学期起始日推出来，和它自己的按天课表口径一致。 */
function termDate(startDate: string | undefined, week: number, weekday: number) {
  if (!startDate) return undefined;
  const parts = startDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return undefined;
  const start = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  const startWeekday = ((new Date(start).getUTCDay() + 6) % 7) + 1;
  const date = new Date(start + ((week - 1) * 7 + (weekday - startWeekday)) * 86_400_000);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

function termSemester(term: string | undefined, enrollmentYear: number | undefined) {
  if (!term || !enrollmentYear || !/^\d{4}[12]$/.test(term)) return 0;
  return Math.max(0, (Number(term.slice(0, 4)) - enrollmentYear) * 2 + Number(term[4]));
}

function useBingyanValue() {
  const app = useApp();
  const { account, api, profileRecord, localData, updateLocalData } = app;
  const accountId = account?.id ?? null;
  const binding = app.binding;
  const bindingScope = JSON.stringify([accountId, binding?.updatedAt, binding?.keyMasked]);
  const creditScope = JSON.stringify([bindingScope, profileRecord?.college, profileRecord?.major, profileRecord?.enrollmentYear]);
  const termId = app.termId;
  const feed = useResource<CourseFeed>(api, binding?.status === 'connected'
    ? `/courses${termId ? `?termId=${encodeURIComponent(termId)}` : ''}` : null, creditScope);
  const terms = useResource<{ terms: { id: string; name: string; current: boolean }[] }>(
    api, binding?.status === 'connected' ? '/bingyan/schedule/terms' : null, bindingScope);
  const grades = useResource<{ items: GradeRecord[] }>(api, accountId ? '/grades' : null, accountId);
  const draftCourses = useResource<{ items: ManualCourse[] }>(api, accountId ? '/courses/manual' : null, accountId);
  const preferences = useResource<{ difficulty: Record<string, Difficulty> }>(api, accountId ? '/course-preferences' : null, accountId);
  const dismissals = useResource<{ keys: string[] }>(api, accountId ? '/course-dismissals' : null, accountId);

  async function saveGrade(input: ManualCourseInput, id?: string) {
    await api<GradeRecord>(id ? `/grades/${encodeURIComponent(id)}` : '/grades', {
      method: id ? 'PUT' : 'POST',
      body: { ...input, term: input.term || currentTerm() },
    });
    void invalidateResources('/grades', '/courses', '/home');
    if (input.courseId?.startsWith('manual-')) {
      updateLocalData((data) => ({
        ...data,
        manualCourses: data.manualCourses.filter((course) => course.id !== input.courseId),
      }));
    }
  }

  async function addManualCourse(input: ManualCourseInput) {
    if (input.score !== null || input.gradeLabel) {
      await saveGrade(input);
      return;
    }
    await api('/courses/manual', {
      method: 'POST',
      body: {
        id: `manual-${uid()}`, name: input.name, credits: input.credits,
        category: input.category, term: input.term || currentTerm(), courseCode: input.courseCode ?? '',
      },
    });
    void invalidateResources('/courses/manual', '/home');
  }

  async function removeManualCourse(id: string) {
    if (id.startsWith('gr_')) {
      await api<void>(`/grades/${encodeURIComponent(id)}`, { method: 'DELETE' });
      void invalidateResources('/grades', '/courses');
    } else {
      if (draftCourses.data?.items.some((course) => course.id === id)) {
        await api(`/courses/manual/${encodeURIComponent(id)}`, { method: 'DELETE' });
        void invalidateResources('/courses/manual');
      }
      updateLocalData((current) => ({
        ...current,
        manualCourses: current.manualCourses.filter((course) => course.id !== id),
      }));
    }
    void invalidateResources('/home');
  }

  async function setDifficulty(id: string, difficulty?: Difficulty) {
    await api(`/course-preferences/${encodeURIComponent(id)}`, { method: 'PUT', body: { difficulty: difficulty ?? '' } });
    void invalidateResources('/course-preferences');
  }

  const manualItems = draftCourses.data?.items;
  const remoteDifficulty = preferences.data?.difficulty;
  useEffect(() => {
    if (!accountId || !manualItems || !remoteDifficulty ||
      (!localData.manualCourses.some((course) => course.score === null) && !Object.keys(localData.difficulty).length)) return;
    let active = true;
    async function migrate() {
      const written = new Set<string>();
      const syncedDifficulty = new Set<string>();
      try {
        for (const course of localData.manualCourses) {
          if (!active || course.score !== null) continue;
          if (!manualItems?.some(({ id }) => id === course.id)) {
            await api('/courses/manual', {
              method: 'POST',
              body: {
                id: course.id, name: course.name, term: course.term || currentTerm(), credits: course.credits,
                category: course.category, courseCode: course.code,
              },
            });
          }
          written.add(course.id);
        }
        for (const [id, difficulty] of Object.entries(localData.difficulty)) {
          if (!active) break;
          if (!remoteDifficulty?.[id]) await api(`/course-preferences/${encodeURIComponent(id)}`,
            { method: 'PUT', body: { difficulty } });
          syncedDifficulty.add(id);
        }
      } catch { /* Keep any data that has not been saved. */ }
      if (active && (written.size || syncedDifficulty.size)) {
        updateLocalData((current) => ({
          ...current,
          manualCourses: current.manualCourses.filter((course) => !written.has(course.id)),
          difficulty: Object.fromEntries(Object.entries(current.difficulty).filter(([id]) => !syncedDifficulty.has(id))),
        }));
        if (written.size) void invalidateResources('/courses/manual');
        if (syncedDifficulty.size) void invalidateResources('/course-preferences');
      }
    }
    void migrate();
    return () => { active = false; };
  }, [accountId, api, localData, manualItems, remoteDifficulty, updateLocalData]);

  const dismissed = useMemo(() => new Set(dismissals.data?.keys ?? []), [dismissals.data]);
  const syncedCourses = useMemo(() => {
    const data = feed.data;
    if (!data) return [];
    const toCourse = (item: CourseFeed['schedule'][number], status: CourseRecord['status']): CourseRecord => {
      const term = item.term || data.term?.id;
      const match = item.type === 'me' ? '限选' : item.type === 'pe' ? '任选' : courseCategory(item.type);
      return {
        id: `${item.id}:${term ?? ''}:${status}`, syncedId: item.id, name: cleanCourseName(item.name), code: '',
        credits: item.credits.status === 'confirmed' ? item.credits.value ?? 0 : 0,
        creditStatus: item.credits.status, creditSource: item.credits.source,
        creditCandidate: item.credits.status === 'candidate' && item.credits.source === 'catalog' ? item.credits.value ?? undefined : undefined,
        category: match ?? '任选', categoryKnown: Boolean(match), categorySource: match ? 'bingyan' : undefined, term, semester: termSemester(term, profileRecord?.enrollmentYear),
        status, score: null, instructor: item.teacher, source: 'bingyan',
      };
    };
    // 冰岩课表里的 [工训] 并成一条，[考试] 并进同名课程，剩下的才是课程本身。
    const regular: CourseFeed['schedule'] = [];
    const training: CourseFeed['schedule'] = [];
    const examDates = new Map<string, { at: string; startPeriod?: number; endPeriod?: number }>();
    for (const item of data.schedule) {
      if (item.custom) continue;
      const tagged = SCHEDULE_TAG.exec(item.name);
      const tag = tagged?.[1].trim();
      if (tag === '工训') training.push(item);
      else if (tag === '考试') {
        // 上游只给周次和星期几，考试日期按学期起始日换算。
        const lesson = item.lessons?.[0];
        const at = lesson?.weeks?.length ? termDate(data.term?.startDate, lesson.weeks[0], lesson.weekday) : undefined;
        if (at && tagged) examDates.set(courseNameKey(cleanCourseName(tagged[2])), {
          at, startPeriod: lesson?.startPeriod, endPeriod: lesson?.endPeriod,
        });
      } else regular.push(item);
    }
    const scheduled = regular.map((item) => {
      const course = toCourse(item, 'in_progress');
      const exam = examDates.get(courseNameKey(course.name));
      return exam ? { ...course, examAt: exam.at, examStartPeriod: exam.startPeriod, examEndPeriod: exam.endPeriod } : course;
    });
    const trainingCourse: CourseRecord[] = training.length ? [{
      id: `by-training:${data.term?.id ?? ''}:in_progress`, name: '工程实践训练', code: '',
      credits: 0, creditStatus: 'missing', category: '实践', categoryKnown: true, categorySource: 'bingyan',
      term: training[0].term || data.term?.id, semester: termSemester(training[0].term || data.term?.id, profileRecord?.enrollmentYear),
      status: 'in_progress', score: null, source: 'bingyan',
    }] : [];
    return [...scheduled, ...trainingCourse, ...data.completed.map((course) => toCourse(course, 'completed'))];
  }, [feed.data, profileRecord?.enrollmentYear]);
  // 是否已有冰岩本学期在修课程：用于“本学期被冰岩接管”的判断，不能受隐藏操作影响。
  const syncedInProgress = syncedCourses.some((course) => course.status === 'in_progress');
  const courses = useMemo(() => {
    const confirmed = (grades.data?.items ?? []).map((grade): CourseRecord => ({
      id: grade.id, gradeId: grade.id, syncedId: grade.courseId, code: grade.courseCode ?? '',
      name: grade.name, credits: grade.credits, category: grade.category ?? '任选', categoryKnown: Boolean(grade.category), categorySource: grade.category ? 'user' : undefined,
      instructor: grade.instructor, gradeLabel: grade.gradeLabel, gradedOn: grade.gradedOn,
      term: grade.term, semester: termSemester(grade.term, profileRecord?.enrollmentYear),
      status: 'completed', score: grade.score, retake: grade.retake, source: 'manual',
    }));
    const synced = syncedCourses.filter((course) => !confirmed.some((grade) =>
      grade.syncedId === course.syncedId && grade.term === course.term));
    const drafts = (draftCourses.data?.items ?? []).map((course): CourseRecord => ({
      ...course, code: course.courseCode, categorySource: 'user', source: 'manual', score: null, status: 'in_progress',
      // 手动录入时用户自己选了类别，类别是确定的，别让未匹配培养方案的课被当成「类别未知」排除。
      categoryKnown: Boolean(course.category),
      semester: termSemester(course.term, profileRecord?.enrollmentYear),
    }));
    const old = localData.manualCourses.filter((course) => !drafts.some(({ id }) => id === course.id));
    return [...synced, ...confirmed, ...drafts, ...old]
      .filter((course) => !dismissed.has(course.id))
      .map((course) => ({
        ...course,
        difficulty: preferences.data?.difficulty[course.id] ?? localData.difficulty[course.id] ?? course.difficulty,
        expectedScore: localData.expected[course.id] ?? course.expectedScore,
      }));
  }, [grades.data, syncedCourses, localData, draftCourses.data, preferences.data, profileRecord?.enrollmentYear, dismissed]);
  return {
    status: (feed.data?.binding ?? binding)?.status ?? 'disconnected',
    keyMasked: (feed.data?.binding ?? binding)?.keyMasked,
    updatedAt: (feed.data?.binding ?? binding)?.updatedAt,
    bingyanCourses: syncedCourses, manualCourses: courses.filter((course) => course.source === 'manual'), courses,
    connect: (key: string) => app.connectBingyan(key), disconnect: () => app.connectBingyan(),
    bindingPending: app.bindingPending, addManualCourse, saveGrade, removeManualCourse, setDifficulty,
    setExpectedScore: app.setExpectedScore, expectedScores: localData.expected,
    async dismissCourse(courseId: string) {
      await api('/course-dismissals', { method: 'POST', body: { key: courseId } });
      void invalidateResources('/course-dismissals');
    },
    async confirmCatalogCredits(courseId: string, value: number) {
      await api(`/courses/${encodeURIComponent(courseId)}/credits/confirm`, {
        method: 'POST', body: { source: 'catalog', value },
      });
      void invalidateResources('/courses', '/home');
    },
    dismissed, syncedInProgress, feed, grades, draftCourses, terms, termId, setTermId: app.setTermId,
  };
}

const CourseDataContext = createContext<ReturnType<typeof useBingyanValue> | null>(null);

export function CourseDataProvider({ children }: { children: ReactNode }) {
  const value = useBingyanValue();
  return <CourseDataContext.Provider value={value}>{children}</CourseDataContext.Provider>;
}

export function useBingyan() {
  const value = useContext(CourseDataContext);
  if (!value) throw new Error('useBingyan 必须在 CourseDataProvider 里使用');
  return value;
}
