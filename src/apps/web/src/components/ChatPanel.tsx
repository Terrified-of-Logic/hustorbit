import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from 'cn';
import { Bot, Send, Square, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import { PRESET_QUESTIONS, answerPreset } from '@hustorbit/rules';
import { useCandidates } from '@/app/ai-candidates';
import { describeError, type AgentHistoryTurn, type ChatAnswer, type ChatSource, type ChatTurn } from '@/app/api';
import { useAgentContext } from '@/app/chat-context';
import { useApp } from '@/app/store';
import { PlanDraftCard, ScenarioDraftCard } from './AgentDrafts';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { uid } from '@/lib/format';

const ChatMarkdown = lazy(() => import('./ChatMarkdown'));

interface Message extends Pick<ChatAnswer, 'scenarioDraft' | 'planDraft'> {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: ChatSource[];
}

function isWebLink(value: string) {
  try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
}

export function ChatPanel({ onOpenSettings }: { onOpenSettings?: () => void }) {
  const { api } = useApp();
  const { items, refresh } = useCandidates();
  const { preset: presetContext, academic } = useAgentContext();
  const [messages, setMessages] = useState<Message[]>([]);
  const [history, setHistory] = useState<AgentHistoryTurn[]>([]);
  const [input, setInput] = useState('');
  const [sessionId, setSessionId] = useState(uid);
  const [pending, setPending] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState<ChatTurn | null>(null);
  const reduce = useReducedMotion();
  const active = useRef<AbortController | null>(null);
  const transcript = useRef<HTMLDivElement>(null);

  useEffect(() => () => active.current?.abort(), []);
  const scrollToLatest = useCallback(() => {
    if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, []);
  useEffect(() => { scrollToLatest(); }, [messages, pending, error, scrollToLatest]);

  const send = async (turn: ChatTurn) => {
    if (active.current || clearing) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setError(null);
    setRetry(null);
    try {
      const result = await api<ChatAnswer>('/ai/chat', { method: 'POST', body: { ...turn, academic, history }, signal: controller.signal });
      if (controller.signal.aborted) return;
      const proof = result.historyProof;
      if (proof) {
        const reply = Array.from(result.answer).slice(0, 1000).join('');
        setHistory((current) => [...current.slice(-1), { message: turn.message, reply, proof }]);
      }
      setMessages((current) => [...current, { id: uid(), role: 'assistant', content: result.answer, sources: result.sources, scenarioDraft: result.scenarioDraft, planDraft: result.planDraft }]);
    } catch (cause) {
      setError(controller.signal.aborted ? '已停止等待回答' : describeError(cause));
      setRetry(turn);
    } finally {
      if (active.current === controller) {
        active.current = null;
        setPending(false);
        refresh();
      }
    }
  };

  const submit = () => {
    const message = input.trim();
    if (!message || active.current || clearing) return;
    const messageId = uid();
    setMessages((current) => [...current, { id: messageId, role: 'user', content: message }]);
    setInput('');
    void send({ message, messageId, sessionId });
  };

  const clear = async () => {
    setClearing(true);
    setError(null);
    try {
      await api(`/ai/chat/${encodeURIComponent(sessionId)}`, { method: 'DELETE' });
      setMessages([]);
      setHistory([]);
      setRetry(null);
      setSessionId(uid());
      refresh();
    } catch (cause) {
      setError(describeError(cause));
    } finally {
      setClearing(false);
    }
  };

  return (
    <Card className="flex h-dvh flex-col">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Bot className="size-4" /> 对话</CardTitle>
        <CardDescription>
          <Link to="/app/account#ai-profile" onClick={onOpenSettings} className="underline underline-offset-4">
            {items?.length ? `待确认画像建议 ${items.length} 项` : '画像提取设置'}
          </Link>
        </CardDescription>
        <CardAction>
          <Button variant="ghost" size="icon-sm" aria-label="清除对话" title="清除对话" disabled={!messages.length || pending || clearing} onClick={() => void clear()}>
            <Trash2 />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col gap-3">
        <div ref={transcript} aria-live="polite" className="flex-1 space-y-3 overflow-y-auto pr-1">
          {messages.length === 0 ? <p className="text-sm text-muted-foreground">可以问竞赛、课程或推免规则。</p> : null}
          {messages.map(({ id, role, content, sources, scenarioDraft, planDraft }) => (
            <motion.div
              key={id}
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className={cn('flex flex-col gap-1', role === 'user' ? 'items-end' : 'items-start')}
            >
              <div className={cn('min-w-0 max-w-[92%] rounded-lg px-3 py-2 text-sm', role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground')}>
                {role === 'assistant' ? (
                  <Suspense fallback={<p className="whitespace-pre-wrap break-words">{content}</p>}>
                    <ChatMarkdown content={content} onRender={scrollToLatest} />
                  </Suspense>
                ) : <p className="whitespace-pre-wrap break-words">{content}</p>}
              </div>
              {sources?.length ? <ul aria-label="回答来源" className="space-y-1 pl-3 text-xs text-muted-foreground">
                {sources.filter(({ url }) => isWebLink(url)).map(({ title, url }) => (
                  <li key={url}><a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-4">{title || '查看来源'}</a></li>
                ))}
              </ul> : null}
              {scenarioDraft ? <ScenarioDraftCard draft={scenarioDraft} academic={academic} onNavigate={onOpenSettings} /> : null}
              {planDraft ? <PlanDraftCard draft={planDraft} onNavigate={onOpenSettings} /> : null}
            </motion.div>
          ))}
          {pending ? <p role="status" className="text-sm text-muted-foreground">正在等候回答…</p> : null}
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          {retry ? <Button size="sm" variant="outline" onClick={() => void send(retry)} disabled={clearing}>重试上一条</Button> : null}
        </div>

        {presetContext && messages.length === 0 ? (
          <div className="grid gap-1.5">
            {PRESET_QUESTIONS.map((preset) => (
              <Button key={preset.id} variant="outline" size="sm" className="h-auto justify-start py-1.5 text-left whitespace-normal"
                onClick={() => setMessages([{ id: uid(), role: 'user', content: preset.question }, { id: uid(), role: 'assistant', content: answerPreset(preset.id, presetContext) }])}>
                {preset.question}
              </Button>
            ))}
          </div>
        ) : null}
        <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); submit(); }}>
          <Textarea aria-label="对话消息" value={input} rows={2} maxLength={2000} placeholder="输入问题，回车发送"
            onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                submit();
              }
            }} />
          {pending ? (
            <Button type="button" variant="outline" size="icon" className="self-end" aria-label="停止" onClick={() => active.current?.abort()}><Square /></Button>
          ) : (
            <Button type="submit" size="icon" className="self-end" aria-label="发送" disabled={!input.trim() || clearing}><Send /></Button>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
