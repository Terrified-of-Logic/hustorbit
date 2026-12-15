import { expect, test } from '@playwright/test';
import {
  listChatSessions,
  openChatFromSidebar,
  registerAndOnboard,
  stubState,
  trackPageErrors,
} from './support/flows';

test.describe('真实 Go 后端 · 本地 stub 模型', () => {
  test('星伴流式回答可用；模型上游失败后可从「重试上一条」恢复', async ({ page }) => {
    const pageErrors = trackPageErrors(page);
    await registerAndOnboard(page);
    await openChatFromSidebar(page);

    const nonce = Date.now().toString(36);
    const composer = page.getByRole('textbox', { name: '对话消息' });
    const transcript = page.getByRole('log', { name: '对话记录' });

    // 1. 正常提问：真实后端把 SSE 分片转成 ndjson 流式返回，前端实时呈现最终回答。
    const normalQuestion = `请介绍在修课程 ${nonce}`;
    await composer.fill(normalQuestion);
    const normalResponsePromise = page.waitForResponse((response) =>
      response.url().includes('/api/v1/ai/chat') && response.request().method() === 'POST');
    await page.getByRole('button', { name: '发送', exact: true }).click();
    const normalResponse = await normalResponsePromise;
    expect(normalResponse.status()).toBe(200);
    // 回答完成后前端会把会话写入地址栏，响应体不再可读；用响应头证明后端走的是 ndjson 事件流。
    expect(normalResponse.headers()['content-type'], '后端应以 ndjson 事件流返回').toContain('application/x-ndjson');
    await expect(transcript).toContainText(`已收到你的问题「${normalQuestion}」`);
    await expect(transcript).toContainText('本地模型桩返回的流式回答');
    await expect(page.getByRole('button', { name: '复制回答' })).toHaveCount(1);
    await expect(page.getByRole('alert')).toHaveCount(0);

    const afterNormal = await stubState();
    const normalRequest = afterNormal.requests.find((item) =>
      item.kind === 'chat-stream' && item.question === normalQuestion);
    expect(normalRequest, '模型桩应收到这次提问').toBeTruthy();
    expect(normalRequest?.stream, '后端应以 stream=true 请求模型').toBe(true);
    expect(normalRequest?.outcome).toBe('ok');

    // 2. 上游失败：桩的前两次请求返回 503（后端自动重试一次），界面展示错误与恢复入口。
    const failureQuestion = `请触发失败再重试 ${nonce}`;
    await composer.fill(failureQuestion);
    const failureResponsePromise = page.waitForResponse((response) =>
      response.url().includes('/api/v1/ai/chat') && response.request().method() === 'POST');
    await page.getByRole('button', { name: '发送', exact: true }).click();
    const failureResponse = await failureResponsePromise;
    expect(failureResponse.status()).toBe(502);
    const failurePayload = await failureResponse.json() as { error?: { code?: string } };
    expect(failurePayload.error?.code).toBe('AI_UPSTREAM_ERROR');
    await expect(transcript).toContainText(failureQuestion);
    await expect(page.getByRole('alert').filter({ hasText: '模型服务暂不可用' })).toBeVisible();
    const retryButton = page.getByRole('button', { name: '重试上一条' });
    await expect(retryButton).toBeEnabled();
    const afterFailure = await stubState();
    expect(afterFailure.failures[failureQuestion], '后端自动重试 + 首次请求共失败两次').toBe(2);

    // 3. 点击「重试上一条」：第 3 次请求成功，回答流式出现，错误提示清除。
    const retryResponsePromise = page.waitForResponse((response) =>
      response.url().includes('/api/v1/ai/chat') && response.request().method() === 'POST');
    await retryButton.click();
    const retryResponse = await retryResponsePromise;
    expect(retryResponse.status()).toBe(200);
    expect(retryResponse.headers()['content-type'], '重试成功时同样返回 ndjson 事件流').toContain('application/x-ndjson');
    await expect(transcript).toContainText('重试成功');
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByRole('button', { name: '复制回答' })).toHaveCount(2);

    const afterRetry = await stubState();
    expect(afterRetry.failures[failureQuestion]).toBe(2);
    // 只统计聊天流请求；会话标题与画像抽取是后端另外发起的非流式调用。
    const retried = afterRetry.requests.filter((item) =>
      item.kind === 'chat-stream' && item.question === failureQuestion);
    expect(retried.map((item) => item.outcome), '失败两次后第三次成功').toEqual(['failed-1', 'failed-2', 'ok-after-retry']);

    // 4. API 效果：两轮成功问答写入真实后端；首轮还会异步生成会话标题。
    await expect.poll(async () => {
      const sessions = await listChatSessions(page);
      const session = sessions.find((item) => item.turns === 2);
      return session ? { turns: session.turns, title: session.title } : null;
    }, { message: '后端应保存两轮问答并生成会话标题', timeout: 15_000 }).toEqual({ turns: 2, title: '课程与加权咨询' });

    expect(pageErrors, '页面不应出现未捕获异常').toEqual([]);
  });
});
