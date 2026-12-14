import { afterEach, describe, expect, it, vi } from 'vitest';
import { request, type ChatAnswer } from './api';

function ndjsonResponse(lines: string) {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(lines));
      controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { 'content-type': 'application/x-ndjson' } });
}

describe('request 聊天流', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('逐行解析事件、处理 reset 并返回 done 结果', async () => {
    const stream = [
      '{"type":"delta","text":"你"}',
      '{"type":"reset"}',
      '{"type":"delta","text":"好"}',
      '{"type":"done","result":{"answer":"好","sources":[]}}',
      '',
    ].join('\n');
    vi.stubGlobal('fetch', vi.fn(async () => ndjsonResponse(stream)));
    const onText = vi.fn();

    const result = await request<ChatAnswer>('/ai/chat', {
      method: 'POST', body: { message: '你好' }, onChatText: onText,
    });

    expect(result).toEqual({ answer: '好', sources: [] });
    expect(onText.mock.calls.map(([text]) => text)).toEqual(['你', '', '好']);
  });

  it('未知事件按回答中断处理', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ndjsonResponse('{"type":"unknown"}\n')));
    await expect(request('/ai/chat', { method: 'POST', body: {}, onChatText: vi.fn() })).rejects.toMatchObject({
      status: 502,
      code: 'AI_STREAM_INVALID',
      message: '回答中断，请重试',
    });
  });
});
