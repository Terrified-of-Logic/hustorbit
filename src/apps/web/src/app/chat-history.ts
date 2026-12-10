import { useRef, useState } from 'react';
import type { ChatAnswer, ChatSource } from './api';
import { uid } from '@/lib/format';

export interface ChatMessage extends Pick<ChatAnswer, 'scenarioDraft' | 'planDraft' | 'historyProof'> {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: ChatSource[];
}

interface Conversation {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
}

interface History {
  version: 1;
  activeSessionId: string;
  sessions: Conversation[];
}

const keyFor = (accountId: string) => `hustorbit.chat-history.${accountId}`;

function validMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== 'object') return false;
  const item = value as ChatMessage;
  return typeof item.id === 'string' && (item.role === 'user' || item.role === 'assistant') && typeof item.content === 'string'
    && (item.sources === undefined || (Array.isArray(item.sources)
      && item.sources.every((source) => source && typeof source.title === 'string' && typeof source.url === 'string')));
}

export function readChatHistory(accountId: string): History {
  try {
    const data = JSON.parse(localStorage.getItem(keyFor(accountId)) ?? 'null') as History | null;
    if (data?.version === 1 && Array.isArray(data.sessions)) {
      const sessions = data.sessions.filter((item) => item && typeof item.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(item.id)
        && typeof item.title === 'string' && typeof item.updatedAt === 'string'
        && Number.isFinite(Date.parse(item.updatedAt)) && Array.isArray(item.messages) && item.messages.every(validMessage));
      return { version: 1, sessions, activeSessionId: typeof data.activeSessionId === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(data.activeSessionId)
        ? data.activeSessionId : sessions[0]?.id ?? uid() };
    }
  } catch { /* Unavailable storage still allows chatting in memory. */ }
  return { version: 1, sessions: [], activeSessionId: uid() };
}

export function clearChatHistory(accountId: string) {
  localStorage.removeItem(keyFor(accountId));
}

/** Persist at each meaningful change, including before a pending request can be aborted by closing the window. */
export function useChatHistory(accountId: string) {
  const [history, setHistory] = useState(() => readChatHistory(accountId));
  const latest = useRef(history);
  const [storageError, setStorageError] = useState<string | null>(null);
  const current = history.sessions.find((item) => item.id === history.activeSessionId);

  function commit(next: History) {
    latest.current = next;
    setHistory(next);
    try {
      localStorage.setItem(keyFor(accountId), JSON.stringify(next));
      setStorageError(null);
    } catch {
      setStorageError('浏览器未能保存历史记录，当前对话暂存于窗口中。');
    }
  }

  function setMessages(update: ChatMessage[] | ((previous: ChatMessage[]) => ChatMessage[])) {
    const previous = latest.current;
    const active = previous.sessions.find((item) => item.id === previous.activeSessionId);
    const messages = typeof update === 'function' ? update(active?.messages ?? []) : update;
    const firstQuestion = messages.find((item) => item.role === 'user')?.content;
    const session = { id: previous.activeSessionId, messages, updatedAt: new Date().toISOString(),
      title: firstQuestion ? [...firstQuestion].slice(0, 28).join('') : '新对话' };
    commit({ ...previous, sessions: [session, ...previous.sessions.filter((item) => item.id !== session.id)] });
  }

  function newChat() {
    commit({ ...latest.current, activeSessionId: uid() });
  }

  function selectChat(id: string) {
    if (latest.current.sessions.some((item) => item.id === id)) commit({ ...latest.current, activeSessionId: id });
  }

  function removeCurrent() {
    const sessions = latest.current.sessions.filter((item) => item.id !== latest.current.activeSessionId);
    commit({ version: 1, sessions, activeSessionId: sessions[0]?.id ?? uid() });
  }

  return { sessions: history.sessions, sessionId: history.activeSessionId, messages: current?.messages ?? [],
    setMessages, newChat, selectChat, removeCurrent, storageError };
}
