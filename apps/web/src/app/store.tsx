import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { COLLEGES } from '@hustorbit/data';
import type { Competition, CourseCategory, Profile } from '@hustorbit/rules';
import { removeJson, writeJson } from './storage';
import { ApiError, request } from './api';
import { useBackendSession } from './backend-session';
import { competitionFromAPI, type PublishedCompetition } from './competition-data';
import { dataKey, EMPTY, loadLocalData, type LocalData } from './local-data';
import { useResource, clearResourceCache } from './resources';
import { invalidateProfileCandidates, invalidateResources } from './query';

export interface ManualCourseInput {
  name: string;
  credits: number;
  category: CourseCategory;
  score: number | null;
  term?: string;
  courseCode?: string;
  courseId?: string;
  retake?: boolean;
  instructor?: string;
  gradeLabel?: string;
  gradedOn?: string;
}

function useAppValue() {
  const backend = useBackendSession();
  const { api, updateBinding, logout: endSession } = backend;
  const me = backend.session?.me;
  const account = me?.account ?? null;
  const accountId = account?.id ?? null;
  // 缓存 key 虽然带了账号，切换账号时仍整体清空一次，避免上一个账号的列表借缓存出现在新账号页面。
  // 用 ref 记住上一次的 id，只在真正变化时清，避免每次渲染都清缓存。
  const cachedAccountId = useRef<string | null>(accountId);
  useEffect(() => {
    if (cachedAccountId.current === accountId) return;
    cachedAccountId.current = accountId;
    clearResourceCache();
  }, [accountId]);
  const profileRecord = me?.profile ?? null;
  const recommendationScope = accountId ? `${accountId}:${profileRecord?.version ?? 0}:${Boolean(me?.personalization)}` : null;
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
  const [chatRevision, setChatRevision] = useState(0);
  const [bindingPending, setBindingPending] = useState(false);
  const bindingLock = useRef(false);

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
      void invalidateResources('/courses', '/bingyan/schedule/terms', '/home');
    } finally {
      bindingLock.current = false;
      setBindingPending(false);
    }
  }

  /** 预估分暂时存在本机（按账号隔离）；后端要持久化时换成接口即可。 */
  function setExpectedScore(id: string, score?: number) {
    updateLocal((current) => {
      const expected = { ...current.expected };
      if (score === undefined || Number.isNaN(score)) delete expected[id];
      else expected[id] = Math.max(0, Math.min(100, Math.round(score)));
      return { ...current, expected };
    });
  }

  function refreshWorkspace(scope: 'grades' | 'plans' | 'scenarios' | 'conversations' | 'profile-fields' | 'account') {
    if (scope === 'account') {
      if (accountId) removeJson(dataKey(accountId));
      setLocal({ accountId: null, data: EMPTY });
      return;
    }
    if (scope === 'grades') {
      updateLocal((current) => ({ ...current, manualCourses: current.manualCourses.filter((course) => course.score === null) }));
      void invalidateResources('/grades', '/courses', '/home');
    }
    if (scope === 'profile-fields' || scope === 'conversations') {
      void invalidateProfileCandidates();
    }
    if (scope === 'plans') void invalidateResources('/favorites', '/plans', '/home');
    if (scope === 'scenarios') void invalidateResources('/scenarios', '/home');
    if (scope === 'conversations') setChatRevision((value) => value + 1);
  }

  /** 退出登录先清资源缓存再清会话：退出后旧账号数据不会再被任何页面先读出来。 */
  const logout = useCallback(async () => {
    clearResourceCache();
    await endSession();
  }, [endSession]);

  return {
    account, profileRecord, profile, target, recommendationScope, api, localData, termId,
    roles: me?.roles ?? [], refreshWorkspace, chatRevision,
    binding,
    bindingPending, connectBingyan: setBinding,
    setTermId: (id: string) => setTerm({ accountId: accountId ?? '', id }),
    updateLocalData: updateLocal,
    setExpectedScore,
    setReviewHours: (reviewHours?: number) => updateLocal((current) => ({ ...current, reviewHours })),
    sessionStatus: backend.startup.status,
    sessionError: backend.startup.error,
    restoreSession: backend.restore,
    refreshAccount: backend.refreshAccount,
    authenticate: backend.authenticate,
    logout,
    profileBusy: backend.profileBusy,
    saveProfile: backend.saveProfile,
    syncProfile: backend.syncProfile,
    consent: me?.consent ?? null,
    personalization: me?.personalization ?? false,
    setPersonalization: backend.setPersonalization,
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

function shanghaiDate() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date());
}

export function currentTerm() {
  const [year, month] = shanghaiDate().split('-').map(Number);
  return month >= 9 ? `${year}1` : month <= 1 ? `${year - 1}1` : `${year - 1}2`;
}

/** 当前学期序号（1..maxSemester）：按入学年份和当前学期推算，用于按培养方案推断已修课程。 */
export function semesterOfEnrollment(enrollmentYear?: number) {
  if (!enrollmentYear) return 1;
  const term = currentTerm();
  return Math.max(1, 2 * (Number(term.slice(0, 4)) - enrollmentYear) + Number(term[4]));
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
