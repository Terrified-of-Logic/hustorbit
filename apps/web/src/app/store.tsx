import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { COLLEGES } from '@hustorbit/data';
import { currentSemester } from '@hustorbit/rules';
import type { Competition, CourseCategory, CourseRecord, Difficulty, Profile } from '@hustorbit/rules';
import { uid } from '@/lib/format';
import { readJson, writeJson } from './storage';
import { ApiError, describeError, request, type CourseFeed, type GradeRecord } from './api';
import { useBackendSession } from './backend-session';
import { competitionFromAPI, type PublishedCompetition } from './competition-data';
import { useResource } from './resources';

export interface ManualCourseInput {
  name: string;
  credits: number;
  category: CourseCategory;
  score: number | null;
  term?: string;
  courseCode?: string;
  courseId?: string;
  retake?: boolean;
}

interface LocalData {
  manualCourses: CourseRecord[];
  difficulty: Record<string, Difficulty>;
}

const EMPTY: LocalData = { manualCourses: [], difficulty: {} };
const dataKey = (accountId: string) => `data:${accountId}`;

function loadLocalData(accountId: string | null): LocalData {
  return accountId ? { ...EMPTY, ...readJson<Partial<LocalData>>(dataKey(accountId), {}) } : EMPTY;
}

function useAppValue() {
  const backend = useBackendSession();
  const { api, updateBinding } = backend;
  const me = backend.session?.me;
  const account = me?.account ?? null;
  const accountId = account?.id ?? null;
  const profileRecord = me?.profile ?? null;
  const [local, setLocal] = useState<{ accountId: string | null; data: LocalData }>({ accountId: null, data: EMPTY });
  const localData = useMemo(() => local.accountId === accountId ? local.data : loadLocalData(accountId), [local, accountId]);
  const profile = useMemo<Profile | null>(() => profileRecord ? {
    college: COLLEGES.find(({ name }) => name === profileRecord.college)?.id ?? profileRecord.college,
    grade: profileRecord.grade,
    interests: profileRecord.interests,
  } : null, [profileRecord]);
  const target = profileRecord?.target ?? 85;

  const [term, setTerm] = useState({ accountId: '', id: '' });
  const termId = term.accountId === accountId ? term.id : '';
  const binding = me?.binding;
  const bindingScope = JSON.stringify([accountId, binding?.updatedAt, binding?.keyMasked]);
  const feed = useResource<CourseFeed>(api, binding?.status === 'connected'
    ? `/courses${termId ? `?termId=${encodeURIComponent(termId)}` : ''}` : null, bindingScope);
  const terms = useResource<{ terms: { id: string; name: string; current: boolean }[] }>(
    api, binding?.status === 'connected' ? '/bingyan/schedule/terms' : null, bindingScope);
  const grades = useResource<{ items: GradeRecord[] }>(api, accountId ? '/grades' : null, accountId);
  const favorites = useResource<{ items: PublishedCompetition[] }>(api, accountId ? '/favorites' : null, accountId);
  const favoriteItems = useMemo(() => (favorites.data?.items ?? []).map(competitionFromAPI), [favorites.data]);
  const [favoriteFailure, setFavoriteFailure] = useState<{ accountId: string | null; message: string }>();
  const [bindingPending, setBindingPending] = useState(false);
  const bindingLock = useRef(false);
  const favoriteLock = useRef(new Set<string>());

  const updateLocal = useCallback((patch: (current: LocalData) => LocalData) => {
    setLocal((current) => {
      const next = patch(current.accountId === accountId ? current.data : loadLocalData(accountId));
      if (accountId) writeJson(dataKey(accountId), next);
      return { accountId, data: next };
    });
  }, [accountId]);

  async function setBinding(key?: string) {
    if (bindingLock.current) return;
    if (key !== undefined && !key.trim()) throw new ApiError(400, '', '请填写冰岩 Key');
    bindingLock.current = true;
    setBindingPending(true);
    try {
      await updateBinding(key);
      setTerm({ accountId: accountId ?? '', id: '' });
      feed.reload();
      terms.reload();
    } finally {
      bindingLock.current = false;
      setBindingPending(false);
    }
  }

  async function saveGrade(input: ManualCourseInput, id?: string) {
    await api<GradeRecord>(id ? `/grades/${encodeURIComponent(id)}` : '/grades', {
      method: id ? 'PUT' : 'POST',
      body: { ...input, term: input.term || currentTerm() },
    });
    grades.reload();
    feed.reload();
  }

  async function addManualCourse(input: ManualCourseInput) {
    if (input.score !== null) {
      await saveGrade(input);
      return;
    }
    updateLocal((current) => ({
      ...current,
      manualCourses: [...current.manualCourses, {
        id: `manual-${uid()}`, code: input.courseCode || '', name: input.name.trim(),
        credits: input.credits, category: input.category, semester: profile ? currentSemester(profile.grade) : 1,
        term: input.term || currentTerm(), status: 'in_progress', score: null, source: 'manual',
      }],
    }));
  }

  async function removeManualCourse(id: string) {
    if (id.startsWith('gr_')) {
      await api<void>(`/grades/${encodeURIComponent(id)}`, { method: 'DELETE' });
      grades.reload();
      feed.reload();
    } else {
      updateLocal((current) => ({ ...current, manualCourses: current.manualCourses.filter((course) => course.id !== id) }));
    }
  }

  async function toggleFavorite(id: string) {
    const key = `${accountId}:${id}`;
    if (favorites.loading || favorites.error || favoriteLock.current.has(key)) return;
    favoriteLock.current.add(key);
    setFavoriteFailure(undefined);
    try {
      await api<void>(`/favorites/competitions/${encodeURIComponent(id)}`, {
        method: favoriteItems.some((item) => item.id === id) ? 'DELETE' : 'POST',
      });
      favorites.reload();
    } catch (error) {
      setFavoriteFailure({ accountId, message: describeError(error) });
    } finally {
      favoriteLock.current.delete(key);
    }
  }

  return {
    account, profileRecord, profile, target, api, localData, grades, feed, termId, terms,
    binding: feed.data?.binding ?? binding,
    bindingPending, connectBingyan: setBinding,
    setTermId: (id: string) => setTerm({ accountId: accountId ?? '', id }),
    setDifficulty: (id: string, difficulty: Difficulty) =>
      updateLocal((current) => ({ ...current, difficulty: { ...current.difficulty, [id]: difficulty } })),
    addManualCourse, removeManualCourse, saveGrade,
    favorites, favoriteItems, toggleFavorite, favoriteError: favoriteFailure?.accountId === accountId ? favoriteFailure?.message : undefined,
    sessionStatus: backend.startup.status,
    sessionError: backend.startup.error,
    restoreSession: backend.restore,
    authenticate: backend.authenticate,
    logout: backend.logout,
    profileBusy: backend.profileBusy,
    saveProfile: backend.saveProfile,
    consent: me?.consent ?? null,
    personalization: me?.personalization ?? false,
    setPersonalization: backend.setPersonalization,
    changePassword: backend.changePassword,
    setExtractionConsent: backend.setExtractionConsent,
    setAIConsent: backend.setAIConsent,
    confirmCandidate: backend.confirmCandidate,
    revertPreference: backend.revertPreference,
  };
}

const AppContext = createContext<ReturnType<typeof useAppValue> | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const value = useAppValue();
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp 必须在 AppProvider 里使用');
  return value;
}

export function useProfile() {
  const { profile, profileRecord, profileBusy, saveProfile } = useApp();
  return { profile, record: profileRecord, busy: profileBusy, saveProfile };
}

export function useSettings() {
  const { target } = useApp();
  return { target };
}

export function usePlan() {
  const { favoriteItems, favorites, toggleFavorite, favoriteError } = useApp();
  return {
    items: favoriteItems,
    has: (id: string) => favoriteItems.some((item) => item.id === id),
    toggle: toggleFavorite,
    loading: favorites.loading,
    error: favoriteError ?? favorites.error,
    reload: favorites.reload,
  };
}

const categories: CourseCategory[] = ['必修', '限选', '任选', '实践'];

function courseCategory(value?: string) {
  return categories.find((category) => category === value);
}

export function useBingyan() {
  const app = useApp();
  const { feed, grades, profileRecord, localData } = app;
  const syncedCourses = useMemo(() => {
    const data = feed.data;
    if (!data) return [];
    const toCourse = (item: CourseFeed['schedule'][number], status: CourseRecord['status']): CourseRecord => {
      const term = item.term || data.term?.id;
      const match = item.type === 'me' ? '限选' : item.type === 'pe' ? '任选' : courseCategory(item.type);
      return {
        id: `${item.id}:${term ?? ''}:${status}`, syncedId: item.id, name: item.name, code: '',
        credits: item.credits.status === 'confirmed' ? item.credits.value ?? 0 : 0,
        creditStatus: item.credits.status, creditSource: item.credits.source,
        category: match ?? '任选', categoryKnown: Boolean(match), term, semester: termSemester(term, profileRecord?.enrollmentYear),
        status, score: null, instructor: item.teacher, source: 'bingyan',
      };
    };
    const scheduled = data.schedule.filter((course) => !course.custom).map((course) => toCourse(course, 'in_progress'));
    const training = scheduled.filter((course) => /^\[工训\]/.test(course.name));
    const mergedTraining: CourseRecord[] = training.length ? [{
      ...training[0],
      id: `training:${training[0].term ?? ''}`,
      syncedId: undefined,
      name: '工训',
      code: '',
      credits: 0,
      creditStatus: 'missing',
      category: '实践',
      categoryKnown: true,
      instructor: '工创中心',
      score: null,
      status: 'in_progress',
      source: 'bingyan',
    }] : [];
    return [
      ...scheduled.filter((course) => !/^\[工训\]/.test(course.name)),
      ...mergedTraining,
      ...data.completed.map((course) => toCourse(course, 'completed')),
    ];
  }, [feed.data, profileRecord?.enrollmentYear]);
  const courses = useMemo(() => {
    const confirmed = (grades.data?.items ?? []).map((grade): CourseRecord => ({
      id: grade.id, gradeId: grade.id, syncedId: grade.courseId, code: grade.courseCode ?? '',
      name: grade.name, credits: grade.credits, category: grade.category ?? '任选', categoryKnown: Boolean(grade.category),
      term: grade.term, semester: termSemester(grade.term, profileRecord?.enrollmentYear),
      status: 'completed', score: grade.score, retake: grade.retake, source: 'manual',
    }));
    const sameCourse = (grade: CourseRecord, course: CourseRecord) =>
      grade.term === course.term && (
        (Boolean(grade.syncedId) && grade.syncedId === course.syncedId) ||
        (Boolean(grade.code) && Boolean(course.code) && grade.code === course.code) ||
        normalizeCourseName(grade.name) === normalizeCourseName(course.name)
      );
    const synced = syncedCourses.filter((course) => !confirmed.some((grade) => sameCourse(grade, course)));
    return [...synced, ...confirmed, ...localData.manualCourses].map((course) => ({
      ...course, difficulty: localData.difficulty[course.id] ?? course.difficulty,
    }));
  }, [grades.data, syncedCourses, localData, profileRecord?.enrollmentYear]);
  return {
    status: app.binding?.status ?? 'disconnected', keyMasked: app.binding?.keyMasked, updatedAt: app.binding?.updatedAt,
    bingyanCourses: syncedCourses, manualCourses: courses.filter((course) => course.source === 'manual'), courses,
    connect: (key: string) => app.connectBingyan(key), disconnect: () => app.connectBingyan(),
    bindingPending: app.bindingPending, addManualCourse: app.addManualCourse, saveGrade: app.saveGrade,
    removeManualCourse: app.removeManualCourse, setDifficulty: app.setDifficulty,
    feed, grades, terms: app.terms, termId: app.termId, setTermId: app.setTermId,
  };
}

function normalizeCourseName(value: string) {
  return value.normalize('NFKC').replace(/\s/g, '').toLowerCase();
}

function termSemester(term: string | undefined, enrollmentYear: number | undefined) {
  if (!term || !enrollmentYear || !/^\d{4}[12]$/.test(term)) return 0;
  return Math.max(0, (Number(term.slice(0, 4)) - enrollmentYear) * 2 + Number(term[4]));
}

function shanghaiDate() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date());
}

export function currentTerm() {
  const [year, month] = shanghaiDate().split('-').map(Number);
  return month >= 9 ? `${year}1` : month <= 1 ? `${year - 1}1` : `${year - 1}2`;
}

const DataContext = createContext<{
  today: string; competitions: Competition[]; crawledAt: string; loading: boolean; error?: string; reload: () => void;
} | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const list = useResource<PublishedCompetition[]>(request, '/content/competitions');
  const today = shanghaiDate();
  const competitions = useMemo(() => (list.data ?? []).map(competitionFromAPI), [list.data]);
  const crawledAt = competitions.reduce((date, item) => item.crawledAt > date ? item.crawledAt : date, '');
  return <DataContext.Provider value={{ ...list, today, competitions, crawledAt }}>{children}</DataContext.Provider>;
}

export function useData() {
  const value = useContext(DataContext);
  if (!value) throw new Error('useData 必须在 DataProvider 里使用');
  return value;
}
