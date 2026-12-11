import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { describeError, type Candidate, type Clarification, type ProfileRecord } from './api';
import { useApp } from './store';

interface CandidatesValue {
  items: Candidate[] | null;
  clarifications: Clarification[];
  /** 本周生效的每周投入；本周有临时安排时与画像里的长期值不同 */
  weeklyHours: number | null;
  error: string | null;
  refresh: () => void;
  remove: (id: string) => void;
  dismiss: (id: string) => void;
}

const CandidatesContext = createContext<CandidatesValue | null>(null);

export function CandidatesProvider({ children }: { children: ReactNode }) {
  const { api, account, consent, profileRecord, syncProfile, workspaceRevision } = useApp();
  const accountId = account?.id;
  const profileVersion = profileRecord?.version ?? 0;
  const enabled = consent?.extractProfile === true;
  const [items, setItems] = useState<Candidate[] | null>(null);
  const [clarifications, setClarifications] = useState<Clarification[]>([]);
  const [weeklyHours, setWeeklyHours] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshCount, setRefreshCount] = useState(0);
  const generation = useRef(0);

  const refresh = useCallback(() => {
    generation.current += 1;
    setRefreshCount((count) => count + 1);
  }, []);

  const remove = (id: string) => {
    setItems((current) => current?.filter((item) => item.id !== id) ?? null);
    refresh();
  };

  const dismiss = (id: string) => {
    setClarifications((current) => current.filter((item) => item.id !== id));
    refresh();
  };

  useEffect(() => {
    if (!enabled || !accountId) {
      setItems(null);
      setClarifications([]);
      setWeeklyHours(null);
      setError(null);
      return;
    }
    const controller = new AbortController();
    let loading = false;
    const load = async () => {
      if (document.hidden || loading) return;
      const requested = generation.current;
      loading = true;
      try {
        const result = await api<{
          items: Candidate[]; clarifications: Clarification[]; weeklyHours: number | null; profile?: ProfileRecord;
        }>(`/profile/candidates?afterVersion=${profileVersion}`, { signal: controller.signal });
        if (!controller.signal.aborted && generation.current === requested) {
          setItems(result.items);
          setClarifications(result.clarifications);
          setWeeklyHours(result.weeklyHours);
          if (result.profile) syncProfile(accountId, result.profile);
          setError(null);
        }
      } catch (cause) {
        if (!controller.signal.aborted && generation.current === requested) setError(describeError(cause));
      } finally {
        loading = false;
      }
    };
    void load();
    const timer = window.setInterval(load, 3500);
    document.addEventListener('visibilitychange', load);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
    };
  }, [api, accountId, enabled, profileVersion, refreshCount, syncProfile, workspaceRevision]);

  return (
    <CandidatesContext.Provider value={{
      items: enabled ? items : null,
      clarifications: enabled ? clarifications : [],
      weeklyHours: enabled ? weeklyHours : null,
      error: enabled ? error : null,
      refresh,
      remove,
      dismiss,
    }}>
      {children}
    </CandidatesContext.Provider>
  );
}

export function useCandidates() {
  const state = useContext(CandidatesContext);
  if (!state) throw new Error('useCandidates requires CandidatesProvider');
  return state;
}
