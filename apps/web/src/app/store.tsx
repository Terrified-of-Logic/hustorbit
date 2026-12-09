import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { COLLEGES, loadCompetitions, loadCourses } from '@hustorbit/data';
import { currentSemester } from '@hustorbit/rules';
import type { Competition, CourseCategory, CourseRecord, Difficulty, Profile } from '@hustorbit/rules';
import { uid } from '@/lib/format';
import { readJson, writeJson } from './storage';
import type { Account, AIConsent, ApiRequest, ProfileInput, ProfileRecord } from './api';
import { useBackendSession } from './backend-session';

export type BingyanStatus = 'disconnected' | 'connected' | 'expired' | 'rate_limited';

interface PlanState {
  ids: string[];
  checked: Record<string, boolean>;
}

interface BingyanState {
  status: BingyanStatus;
  keyMasked: string | null;
  updatedAt: string | null;
}

/** 跟着账号走的数据。 */
export interface AccountData {
  profile: Profile | null;
  target: number;
  bingyan: BingyanState;
  manualCourses: CourseRecord[];
  /** 课程 id → 吃力程度，覆盖在课程上 */
  difficulty: Record<string, Difficulty>;
  plan: PlanState;
}

type LocalData = Omit<AccountData, 'profile' | 'target'>;

const EMPTY: LocalData = {
  bingyan: { status: 'disconnected', keyMasked: null, updatedAt: null },
  manualCourses: [],
  difficulty: {},
  plan: { ids: [], checked: {} },
};

const dataKey = (accountId: string) => `data:${accountId}`;

function maskKey(key: string): string {
  return key.length <= 8 ? `${key.slice(0, 2)}****` : `${key.slice(0, 4)}****${key.slice(-4)}`;
}

function loadData(accountId: string | null): LocalData {
  if (!accountId) return EMPTY;
  const stored = readJson<Partial<LocalData>>(dataKey(accountId), {});
  return {
    ...EMPTY,
    ...stored,
    bingyan: { ...EMPTY.bingyan, ...stored.bingyan },
    plan: { ...EMPTY.plan, ...stored.plan },
  };
}

export interface ManualCourseInput {
  name: string;
  credits: number;
  category: CourseCategory;
  /** null 表示在修、还没出分 */
  score: number | null;
}

interface AppValue {
  account: Account | null;
  data: AccountData;
  sessionStatus: 'ready' | 'loading' | 'error';
  sessionError?: string;
  restoreSession: () => Promise<void>;
  authenticate: (mode: 'login' | 'register', nickname: string, password: string) => Promise<void>;
  logout: () => void;
  profileRecord: ProfileRecord | null;
  profileBusy: boolean;
  saveProfile: (profile: Partial<ProfileInput>) => Promise<ProfileRecord>;
  api: ApiRequest;
  consent: AIConsent | null;
  setExtractionConsent: (value: boolean) => Promise<void>;
  confirmCandidate: (id: string) => Promise<ProfileRecord>;
  connectBingyan: (key: string) => string | null;
  disconnectBingyan: () => void;
  simulateBingyan: (status: BingyanStatus) => void;
  addManualCourse: (input: ManualCourseInput) => void;
  removeManualCourse: (id: string) => void;
  setDifficulty: (id: string, difficulty: Difficulty) => void;
  togglePlan: (competitionId: string) => void;
  toggleNode: (nodeId: string) => void;
}

const AppContext = createContext<AppValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const backend = useBackendSession();
  const account = backend.session?.me.account ?? null;
  const profileRecord = backend.session?.me.profile ?? null;
  const accountId = account?.id ?? null;
  const [local, setLocal] = useState<{ accountId: string | null; data: LocalData }>({ accountId: null, data: EMPTY });
  const localData = useMemo(() => local.accountId === accountId ? local.data : loadData(accountId), [local, accountId]);
  const profile = useMemo<Profile | null>(() => profileRecord ? {
    college: COLLEGES.find(({ name }) => name === profileRecord.college)?.id ?? profileRecord.college,
    grade: profileRecord.grade,
    interests: profileRecord.interests,
  } : null, [profileRecord]);
  const data: AccountData = { ...localData, profile, target: profileRecord?.target ?? 85 };

  const update = useCallback(
    (patch: (current: LocalData) => LocalData) => {
      setLocal((current) => {
        const next = patch(current.accountId === accountId ? current.data : loadData(accountId));
        if (accountId) writeJson(dataKey(accountId), next);
        return { accountId, data: next };
      });
    },
    [accountId],
  );

  const connectBingyan = useCallback(
    (key: string): string | null => {
      const trimmed = key.trim();
      if (trimmed.length < 8) return 'Key 格式不正确';
      update((current) => ({
        ...current,
        bingyan: { status: 'connected', keyMasked: maskKey(trimmed), updatedAt: new Date().toISOString() },
      }));
      return null;
    },
    [update],
  );

  const disconnectBingyan = useCallback(
    () => update((current) => ({ ...current, bingyan: { status: 'disconnected', keyMasked: null, updatedAt: null } })),
    [update],
  );

  const simulateBingyan = useCallback(
    (status: BingyanStatus) =>
      update((current) => ({
        ...current,
        bingyan: {
          status,
          keyMasked: status === 'disconnected' ? null : (current.bingyan.keyMasked ?? 'demo****key'),
          updatedAt: status === 'disconnected' ? null : (current.bingyan.updatedAt ?? new Date().toISOString()),
        },
      })),
    [update],
  );

  const addManualCourse = useCallback(
    (input: ManualCourseInput) =>
      update((current) => {
        const semester = profile ? currentSemester(profile.grade) : 1;
        const course: CourseRecord = {
          id: `manual-${uid()}`,
          code: `MANUAL-${current.manualCourses.length + 1}`,
          name: input.name.trim(),
          credits: input.credits,
          category: input.category,
          semester,
          status: input.score === null ? 'in_progress' : 'completed',
          score: input.score,
          source: 'manual',
        };
        return { ...current, manualCourses: [...current.manualCourses, course] };
      }),
    [profile, update],
  );

  const removeManualCourse = useCallback(
    (id: string) => update((current) => ({ ...current, manualCourses: current.manualCourses.filter((course) => course.id !== id) })),
    [update],
  );

  const setDifficulty = useCallback(
    (id: string, difficulty: Difficulty) =>
      update((current) => ({ ...current, difficulty: { ...current.difficulty, [id]: difficulty } })),
    [update],
  );

  const togglePlan = useCallback(
    (competitionId: string) =>
      update((current) => {
        const exists = current.plan.ids.includes(competitionId);
        return {
          ...current,
          plan: {
            ...current.plan,
            ids: exists ? current.plan.ids.filter((id) => id !== competitionId) : [...current.plan.ids, competitionId],
          },
        };
      }),
    [update],
  );

  const toggleNode = useCallback(
    (nodeId: string) =>
      update((current) => ({
        ...current,
        plan: { ...current.plan, checked: { ...current.plan.checked, [nodeId]: !current.plan.checked[nodeId] } },
      })),
    [update],
  );

  const value: AppValue = {
      account,
      data,
      sessionStatus: backend.startup.status,
      sessionError: backend.startup.error,
      restoreSession: backend.restore,
      authenticate: backend.authenticate,
      logout: backend.logout,
      profileRecord,
      profileBusy: backend.profileBusy,
      saveProfile: backend.saveProfile,
      api: backend.api,
      consent: backend.session?.me.consent ?? null,
      setExtractionConsent: backend.setExtractionConsent,
      confirmCandidate: backend.confirmCandidate,
      connectBingyan,
      disconnectBingyan,
      simulateBingyan,
      addManualCourse,
      removeManualCourse,
      setDifficulty,
      togglePlan,
      toggleNode,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp 必须在 AppProvider 里使用');
  return value;
}

export function useProfile() {
  const { data, profileRecord, profileBusy, saveProfile } = useApp();
  return { profile: data.profile, record: profileRecord, busy: profileBusy, saveProfile };
}

export function useSettings() {
  const { data } = useApp();
  return { target: data.target };
}

export function usePlan() {
  const { data, togglePlan, toggleNode } = useApp();
  return {
    ids: data.plan.ids,
    checked: data.plan.checked,
    has: (competitionId: string) => data.plan.ids.includes(competitionId),
    isChecked: (nodeId: string) => data.plan.checked[nodeId] === true,
    toggle: togglePlan,
    toggleNode,
  };
}

/**
 * 课程数据：连上冰岩后是模拟的课表和成绩（失效、限流时是上次快照），再加上手动添加的课程。
 * 没连接时只有手动课程。
 */
export function useBingyan() {
  const { data, connectBingyan, disconnectBingyan, simulateBingyan, addManualCourse, removeManualCourse, setDifficulty } =
    useApp();
  const { profile, bingyan, manualCourses, difficulty } = data;
  const bingyanCourses = useMemo(
    () =>
      profile && bingyan.status !== 'disconnected'
        ? loadCourses(profile).map((course) => ({ ...course, difficulty: difficulty[course.id] ?? course.difficulty }))
        : [],
    [profile, bingyan.status, difficulty],
  );
  const courses = useMemo(
    () => [...bingyanCourses, ...manualCourses.map((course) => ({ ...course, difficulty: difficulty[course.id] ?? course.difficulty }))],
    [bingyanCourses, manualCourses, difficulty],
  );
  return {
    status: bingyan.status,
    keyMasked: bingyan.keyMasked,
    updatedAt: bingyan.updatedAt,
    bingyanCourses,
    manualCourses,
    courses,
    connect: connectBingyan,
    disconnect: disconnectBingyan,
    simulate: simulateBingyan,
    addManualCourse,
    removeManualCourse,
    setDifficulty,
  };
}

interface QaValue {
  offline: boolean;
  setOffline: (value: boolean) => void;
  /** 模拟竞赛数据没爬完：只收录前 8 场 */
  partialData: boolean;
  setPartialData: (value: boolean) => void;
}

const QaContext = createContext<QaValue | null>(null);

/** 状态模拟：让第 8 节的五种错误态在概念版里都能点到。 */
export function QaProvider({ children }: { children: ReactNode }) {
  const [offline, setOffline] = useState(false);
  const [partialData, setPartialData] = useState(false);
  const value = useMemo(() => ({ offline, setOffline, partialData, setPartialData }), [offline, partialData]);
  return <QaContext.Provider value={value}>{children}</QaContext.Provider>;
}

export function useQa(): QaValue {
  const value = useContext(QaContext);
  if (!value) throw new Error('useQa 必须在 QaProvider 里使用');
  return value;
}

interface DataValue {
  today: string;
  loading: boolean;
  error: string | null;
  competitions: Competition[];
  crawledAt: string;
  reload: () => void;
}

const DataContext = createContext<DataValue | null>(null);

function localToday(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function DataProvider({ children }: { children: ReactNode }) {
  const { offline, partialData } = useQa();
  const [today] = useState(localToday);
  const [state, setState] = useState<{ loading: boolean; error: string | null; competitions: Competition[] }>({
    loading: true,
    error: null,
    competitions: [],
  });

  const reload = useCallback(() => {
    if (offline) {
      setState({ loading: false, error: '网络异常，竞赛数据加载失败', competitions: [] });
      return;
    }
    const all = loadCompetitions(today);
    setState({ loading: false, error: null, competitions: partialData ? all.slice(0, 8) : all });
  }, [offline, partialData, today]);

  useEffect(() => {
    reload();
  }, [reload]);

  const value = useMemo<DataValue>(
    () => ({
      today,
      loading: state.loading,
      error: state.error,
      competitions: state.competitions,
      crawledAt: state.competitions[0]?.crawledAt ?? today,
      reload,
    }),
    [today, state, reload],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataValue {
  const value = useContext(DataContext);
  if (!value) throw new Error('useData 必须在 DataProvider 里使用');
  return value;
}
