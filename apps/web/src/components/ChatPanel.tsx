import { useCallback, useRef, useState } from 'react';
import { cn } from 'cn';
import { Bot, Send, Settings2, Square } from 'lucide-react';
import { PRESET_QUESTIONS, answerPreset, buildSystemPrompt } from '@hustorbit/rules';
import { useChatContext } from '@/app/chat-context';
import { readSession, removeSession, writeSession } from '@/app/storage';
import { StateBanner } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { uid } from '@/lib/format';

/** 文档第 7 节列的五家 OpenAI 兼容 provider。 */
export const PROVIDERS = [
  { id: 'deepseek', name: 'DeepSeek', baseURL: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  { id: 'bailian', name: '阿里百炼', baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
  { id: 'moonshot', name: 'Moonshot', baseURL: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k' },
  { id: 'ark', name: '火山方舟', baseURL: 'https://ark.cn-beijing.volces.com/api/v3', model: '' },
  { id: 'siliconflow', name: '硅基流动', baseURL: 'https://api.siliconflow.cn/v1', model: 'Qwen/Qwen2.5-7B-Instruct' },
] as const;

export interface AiConfig {
  provider: string;
  baseURL: string;
  model: string;
  apiKey: string;
}

const AI_KEY = 'ai';
const EMPTY_CONFIG: AiConfig = { provider: PROVIDERS[0].id, baseURL: PROVIDERS[0].baseURL, model: PROVIDERS[0].model, apiKey: '' };

export function loadAiConfig(): AiConfig {
  return readSession<AiConfig>(AI_KEY, EMPTY_CONFIG);
}

export function clearAiConfig(): void {
  removeSession(AI_KEY);
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  source: 'rules' | 'model';
}

class ChatError extends Error {
  constructor(
    readonly status: number,
    readonly body: string,
  ) {
    super(`HTTP ${status}`);
  }
}

function providerMessage(body: string): string | null {
  try {
    const parsed: unknown = JSON.parse(body);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const record = parsed as { error?: { message?: unknown }; message?: unknown };
    const message = record.error?.message ?? record.message;
    return typeof message === 'string' ? message : null;
  } catch {
    return null;
  }
}

/** 错误提示按文档第 7 节的表来。 */
function describeError(cause: unknown): string {
  if (cause instanceof ChatError) {
    if (cause.status === 401) return 'Key 无效或已失效';
    if (cause.status === 429) return '请求过于频繁，请稍后再试';
    if (cause.status === 402) return providerMessage(cause.body) ?? '余额不足';
    return `服务返回 ${cause.status}：${providerMessage(cause.body) ?? '未知错误'}`;
  }
  if (cause instanceof TypeError) return '连接失败，请检查网络';
  return cause instanceof Error ? cause.message : '请求失败';
}

export function ChatPanel() {
  const ctx = useChatContext();
  const [config, setConfig] = useState<AiConfig>(loadAiConfig);
  const [draft, setDraft] = useState<AiConfig>(config);
  const [showSettings, setShowSettings] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const hasKey = config.apiKey.length > 0;
  const providerName = PROVIDERS.find((item) => item.id === config.provider)?.name ?? config.provider;

  const appendToAssistant = useCallback((id: string, delta: string) => {
    setMessages((current) => current.map((message) => (message.id === id ? { ...message, content: message.content + delta } : message)));
  }, []);

  const askPreset = (id: string, question: string) => {
    if (!ctx) return;
    setError(null);
    setMessages((current) => [
      ...current,
      { id: uid(), role: 'user', content: question, source: 'rules' },
      { id: uid(), role: 'assistant', content: answerPreset(id, ctx), source: 'rules' },
    ]);
  };

  const send = async () => {
    const text = input.trim();
    if (!ctx || !hasKey || streaming || text.length === 0) return;
    setInput('');
    setError(null);
    const history = [...messages, { role: 'user' as const, content: text }].map(({ role, content }) => ({ role, content }));
    const assistantId = uid();
    setMessages((current) => [
      ...current,
      { id: uid(), role: 'user', content: text, source: 'model' },
      { id: assistantId, role: 'assistant', content: '', source: 'model' },
    ]);
    setStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await fetch(`${config.baseURL.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` },
        body: JSON.stringify({
          model: config.model,
          stream: true,
          messages: [{ role: 'system', content: buildSystemPrompt(ctx) }, ...history],
        }),
        signal: controller.signal,
      });
      if (!response.ok) throw new ChatError(response.status, await response.text().catch(() => ''));
      if (!response.body) throw new Error('服务未返回内容');
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          const payload = line.trim();
          if (!payload.startsWith('data:')) continue;
          const data = payload.slice(5).trim();
          if (data === '[DONE]') continue;
          try {
            const delta: unknown = JSON.parse(data)?.choices?.[0]?.delta?.content;
            if (typeof delta === 'string') appendToAssistant(assistantId, delta);
          } catch {
            // 解析不了的行直接跳过。
          }
        }
      }
    } catch (cause) {
      const aborted = cause instanceof DOMException && cause.name === 'AbortError';
      if (!aborted) {
        setError(describeError(cause));
        setMessages((current) => current.filter((message) => message.id !== assistantId));
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const saveSettings = () => {
    setConfig(draft);
    writeSession(AI_KEY, draft);
    setShowSettings(false);
  };

  const clearSettings = () => {
    setDraft(EMPTY_CONFIG);
    setConfig(EMPTY_CONFIG);
    clearAiConfig();
  };

  return (
    <Card className="flex h-[calc(100vh-9rem)] min-h-[520px] flex-col">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bot className="size-4" />
          对话
        </CardTitle>
        <CardDescription>
          {hasKey ? `${providerName} · ${config.model}` : '未配置 Key，可先点下面的问题'}
        </CardDescription>
        <CardAction>
          <Button variant="ghost" size="icon-sm" aria-label="配置 AI Key" onClick={() => setShowSettings((value) => !value)}>
            <Settings2 />
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent className="flex min-h-0 flex-1 flex-col gap-3">
        {showSettings ? (
          <div className="space-y-3 rounded-lg border p-3">
            <div className="space-y-1.5">
              <Label>服务商</Label>
              <Select
                value={draft.provider}
                onValueChange={(value) => {
                  const provider = PROVIDERS.find((item) => item.id === value) ?? PROVIDERS[0];
                  setDraft({ ...draft, provider: provider.id, baseURL: provider.baseURL, model: provider.model });
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROVIDERS.map((provider) => (
                    <SelectItem key={provider.id} value={provider.id}>
                      {provider.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ai-base-url">baseURL</Label>
              <Input id="ai-base-url" value={draft.baseURL} onChange={(event) => setDraft({ ...draft, baseURL: event.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ai-model">model</Label>
              <Input
                id="ai-model"
                value={draft.model}
                placeholder={draft.provider === 'ark' ? '填写 endpoint id' : ''}
                onChange={(event) => setDraft({ ...draft, model: event.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ai-key">apiKey</Label>
              <Input
                id="ai-key"
                type="password"
                value={draft.apiKey}
                placeholder="仅保存在当前标签页"
                onChange={(event) => setDraft({ ...draft, apiKey: event.target.value })}
              />
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={saveSettings}>
                保存
              </Button>
              <Button size="sm" variant="outline" onClick={clearSettings}>
                清除
              </Button>
            </div>
          </div>
        ) : null}

        <div className="flex-1 space-y-3 overflow-y-auto pr-1">
          {messages.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              配置 Key 后可自由提问
            </p>
          ) : null}
          {messages.map((message) => (
            <div key={message.id} className={cn('flex flex-col gap-1', message.role === 'user' ? 'items-end' : 'items-start')}>
              <div
                className={cn(
                  'max-w-[92%] rounded-lg px-3 py-2 text-sm whitespace-pre-wrap',
                  message.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
                )}
              >
                {message.content || (streaming ? '…' : '')}
              </div>
              {message.role === 'assistant' ? (
                <Badge variant="outline" className="text-[10px] text-muted-foreground">
                  {message.source === 'rules' ? '预置答案' : providerName}
                </Badge>
              ) : null}
            </div>
          ))}
          {error ? <StateBanner kind="error" title="请求失败" description={error} /> : null}
        </div>

        <div className="space-y-2">
          <div className="grid gap-1.5">
            {PRESET_QUESTIONS.map((preset) => (
              <Button
                key={preset.id}
                variant="outline"
                size="sm"
                className="h-auto w-full justify-start py-1.5 text-left whitespace-normal"
                disabled={!ctx || streaming}
                onClick={() => askPreset(preset.id, preset.question)}
              >
                {preset.question}
              </Button>
            ))}
          </div>
          <div className="flex gap-2">
            <Textarea
              value={input}
              rows={2}
              placeholder={hasKey ? '问点什么，回车发送' : '配置 Key 后可以自由提问'}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  void send();
                }
              }}
            />
            {streaming ? (
              <Button variant="outline" size="icon" className="self-end" aria-label="停止" onClick={() => abortRef.current?.abort()}>
                <Square />
              </Button>
            ) : (
              <Button
                size="icon"
                className="self-end"
                aria-label="发送"
                disabled={!hasKey || input.trim().length === 0}
                onClick={() => void send()}
              >
                <Send />
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
