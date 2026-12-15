import { useEffect, useState } from 'react';
import type { Account } from '@/app/api';
import { useApp } from '@/app/store';

export interface Draft {
  target?: number;
  expected: Record<string, number>;
  name: string;
  dirty: boolean;
}

// 路由切换会卸载学业页。草稿仅留在当前账号会话的内存里，不写入课程、网址或本地存储。
const drafts = new WeakMap<Account, Draft>();
export const emptyDraft: Draft = { expected: {}, name: '', dirty: false };

export function useAcademicDraft() {
  const { account, target } = useApp();
  const [draft, setDraft] = useState(() => (account && drafts.get(account)) ?? emptyDraft);
  useEffect(() => {
    if (account) drafts.set(account, draft);
  }, [account, draft]);
  return {
    draft, setDraft, target: draft.target ?? target,
    changeTarget: (value: number) => setDraft((current) => ({ ...current, target: value })),
  };
}
