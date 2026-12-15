import { defineConfig } from '@playwright/test';
import { STUB_WEB_ORIGIN, STUB_WEB_PORT, WEB_ORIGIN, WEB_PORT } from './e2e/support/config';

const isCI = Boolean(process.env.CI);

/**
 * 真实后端 E2E：
 * - real-backend 项目：无模型后端，覆盖注册/登录 → Onboarding → 录课 → 星伴降级 → 退出。
 * - stub-model 项目：后端接本地模型桩，覆盖流式回答、失败提示与「重试上一条」恢复。
 * 两个栈由 e2e/global-setup.ts 自动编译、导入数据并启动，端口与开发端口 5173/8080 错开。
 */
export default defineConfig({
  testDir: './e2e',
  outputDir: 'test-results',
  fullyParallel: false,
  workers: 1,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
  ],
  globalSetup: './e2e/global-setup.ts',
  globalTeardown: './e2e/global-teardown.ts',
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    viewport: { width: 1280, height: 900 },
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    // 默认使用 Playwright 管理的 Chromium；本机已装系统 Chrome 时可 E2E_CHANNEL=chrome 复用。
    channel: process.env.E2E_CHANNEL || undefined,
  },
  projects: [
    {
      name: 'real-backend',
      testMatch: /(real-backend|seed-account)\.spec\.ts/,
      use: { baseURL: WEB_ORIGIN },
      metadata: { stack: 'no-model', webPort: WEB_PORT },
    },
    {
      name: 'stub-model',
      testMatch: /stub-model\.spec\.ts/,
      use: { baseURL: STUB_WEB_ORIGIN },
      metadata: { stack: 'stub-model', webPort: STUB_WEB_PORT },
    },
  ],
});
