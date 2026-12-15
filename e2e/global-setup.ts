import { startStack } from './support/stack';

/**
 * 运行所有 E2E 前一次性准备好真实后端、导入数据、种子账号、模型桩与前端静态服务器。
 * 返回的函数会在全部测试结束后被 Playwright 调用，用于终止进程并清理临时目录。
 */
export default async function globalSetup(): Promise<() => Promise<void>> {
  const teardown = await startStack();
  return teardown;
}
