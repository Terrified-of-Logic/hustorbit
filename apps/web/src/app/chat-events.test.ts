import { describe, expect, it } from 'vitest';
import { parseChatEvent } from './chat-events';

describe('parseChatEvent', () => {
  it('解析流式事件的四种类型', () => {
    expect(parseChatEvent('{"type":"delta","text":"你好"}')).toEqual({ type: 'delta', text: '你好' });
    expect(parseChatEvent('{"type":"reset"}')).toEqual({ type: 'reset' });
    expect(parseChatEvent('{"type":"done","result":{"answer":"完成","sources":[]}}')).toEqual({
      type: 'done',
      result: { answer: '完成', sources: [] },
    });
    expect(parseChatEvent('{"type":"error","status":429,"code":"RATE_LIMITED","message":"请求过于频繁"}')).toEqual({
      type: 'error',
      status: 429,
      code: 'RATE_LIMITED',
      message: '请求过于频繁',
    });
  });

  it('拒绝损坏、未知或缺少关键字段的事件', () => {
    expect(parseChatEvent('not json')).toBeNull();
    expect(parseChatEvent('{"type":"unknown"}')).toBeNull();
    expect(parseChatEvent('{"type":"done","result":{}}')).toBeNull();
    expect(parseChatEvent('{"type":"delta"}')).toBeNull();
    expect(parseChatEvent('{"type":"error","status":"500","code":"X","message":"bad"}')).toBeNull();
  });

  it('done.result 的 sources 缺失时补为空数组', () => {
    expect(parseChatEvent('{"type":"done","result":{"answer":"完成"}}')).toEqual({
      type: 'done',
      result: { answer: '完成', sources: [] },
    });
  });
});
