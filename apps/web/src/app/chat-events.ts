import { z } from 'zod';
import type { ChatEvent } from './api';

const chatSourceSchema = z.object({ title: z.string(), url: z.string() });

const chatEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('delta'), text: z.string() }),
  z.object({ type: z.literal('reset') }),
  z.object({
    type: z.literal('done'),
    result: z.looseObject({
      answer: z.string(),
      sources: z.array(chatSourceSchema).default([]),
    }),
  }),
  z.object({
    type: z.literal('error'),
    status: z.number(),
    code: z.string(),
    message: z.string(),
  }),
]);

/** 解析一条 NDJSON 聊天事件；协议不认识的行返回 null，由调用方按中断处理。 */
export function parseChatEvent(line: string): ChatEvent | null {
  let raw: unknown;
  try {
    raw = JSON.parse(line);
  } catch {
    return null;
  }
  const parsed = chatEventSchema.safeParse(raw);
  return parsed.success ? parsed.data as ChatEvent : null;
}
