import { createContext, useCallback, useContext, useEffect, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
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

interface CandidatesResponse {
  items: Candidate[];
  clarifications: Clarification[];
  weeklyHours: number | null;
  profile?: ProfileRecord;
}

const POLL_INTERVAL = 3500;

export function CandidatesProvider({ children }: { children: ReactNode }) {
  const { api, account, consent, profileRecord, syncProfile } = useApp();
  const accountId = account?.id;
  const profileVersion = profileRecord?.version ?? 0;
  const enabled = consent?.extractProfile === true;
  const queryClient = useQueryClient();
  const queryKey = ['profile-candidates', accountId ?? null, profileVersion] as const;
  const query = useQuery<CandidatesResponse>({
    queryKey,
    queryFn: ({ signal }) => api<CandidatesResponse>(`/profile/candidates?afterVersion=${profileVersion}`, { signal }),
    enabled: Boolean(enabled && accountId),
    staleTime: 0,
    refetchInterval: enabled ? POLL_INTERVAL : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    placeholderData: (previous) => previous,
  });
  const { refetch } = query;
  const refresh = useCallback(() => { void refetch(); }, [refetch]);

  const remove = (id: string) => {
    queryClient.setQueryData<CandidatesResponse>(queryKey, (current) => current
      ? { ...current, items: current.items.filter((item) => item.id !== id) }
      : current);
    refresh();
  };

  const dismiss = (id: string) => {
    queryClient.setQueryData<CandidatesResponse>(queryKey, (current) => current
      ? { ...current, clarifications: current.clarifications.filter((item) => item.id !== id) }
      : current);
    refresh();
  };

  useEffect(() => {
    if (!enabled || !accountId || !query.data?.profile) return;
    syncProfile(accountId, query.data.profile);
  }, [accountId, enabled, query.data?.profile, syncProfile]);

  const data = enabled ? query.data : undefined;

  return (
    <CandidatesContext.Provider value={{
      items: data?.items ?? null,
      clarifications: data?.clarifications ?? [],
      weeklyHours: data?.weeklyHours ?? null,
      error: enabled && query.error ? describeError(query.error) : null,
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
