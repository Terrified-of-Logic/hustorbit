import { expect, test } from '@playwright/test';
import {
  addCurriculumCourseAsInProgress,
  currentCourseRow,
  listManualCourses,
  logoutViaAccountMenu,
  openChatFromSidebar,
  registerAndOnboard,
  trackPageErrors,
} from './support/flows';

const COURSE = '工程制图（一）';

test.describe('真实 Go 后端 · 未配置模型', () => {
  test('注册 → Onboarding → 手动录课 → 星伴降级 → 退出 → 重新登录后课程仍在', async ({ page }) => {
    const pageErrors = trackPageErrors(page);

    // 1. 真实注册 + Onboarding（物理学院 · 物理学 · 2026 级）。
    const user = await registerAndOnboard(page);

    // 2. 手动录课：从培养方案候选中选择「工程制图（一）」，保存为在修课程。
    await addCurriculumCourseAsInProgress(page, COURSE);
    const row = currentCourseRow(page, COURSE);
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('2.5 学分');
    await expect(row).toContainText('限选');
    // 手动记录保存后不再是「培养方案推断」。
    await expect(row).not.toContainText('培养方案推断');

    // 3. 真实 API 效果：后端数据库里已有这门手动课程。
    const saved = await listManualCourses(page);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ name: COURSE, credits: 2.5, category: '限选', courseCode: 'MESE0891' });
    expect(saved[0].id).toMatch(/^manual-/);
    expect(saved[0].term).toMatch(/^\d{4}[12]$/);

    // 4. 星伴提问：没有模型凭据时后端返回 503 AI_UNAVAILABLE，界面显示可读降级文案。
    await openChatFromSidebar(page);
    const composer = page.getByRole('textbox', { name: '对话消息' });
    const transcript = page.getByRole('log', { name: '对话记录' });
    const question = '我现在的加权离目标差多少？';
    await composer.fill(question);
    const chatResponsePromise = page.waitForResponse((response) =>
      response.url().includes('/api/v1/ai/chat') && response.request().method() === 'POST');
    await page.getByRole('button', { name: '发送', exact: true }).click();
    const chatResponse = await chatResponsePromise;
    expect(chatResponse.status()).toBe(503);
    const chatPayload = await chatResponse.json() as { error?: { code?: string } };
    expect(chatPayload.error?.code).toBe('AI_UNAVAILABLE');

    await expect(transcript).toContainText(question);
    await expect(page.getByRole('alert').filter({ hasText: 'AI 服务尚未配置' })).toBeVisible();
    const retryButton = page.getByRole('button', { name: '重试上一条' });
    await expect(retryButton).toBeEnabled();
    await expect(page.getByText('星伴正在思考…')).toHaveCount(0);

    // 出错后界面保持可恢复：还能继续输入、发送按钮重新可用。
    await composer.fill('换一个问题：近期有什么比赛可以报名？');
    await expect(composer).toBeEditable();
    await expect(page.getByRole('button', { name: '发送', exact: true })).toBeEnabled();

    // 5. 退出登录：token 清除、离开工作区；公开营销页可访问，受保护页面会被送回登录页。
    await page.getByRole('link', { name: '返回工作台' }).click();
    await page.waitForURL((url) => url.pathname === '/app/home');
    await logoutViaAccountMenu(page);
    await page.goto('/');
    await expect(page.getByRole('link', { name: '进入登录页面' })).toBeVisible();
    await page.goto('/app/courses');
    await page.waitForURL((url) => url.pathname === '/auth');
    await expect(page.getByRole('heading', { name: '欢迎回来' })).toBeVisible();

    // 6. 用同一真实账号重新登录，课程仍在（验证登录与数据库持久化）。
    await page.getByLabel('昵称', { exact: true }).fill(user.nickname);
    await page.getByLabel('密码', { exact: true }).fill(user.password);
    await page.getByRole('button', { name: '登录', exact: true }).click();
    await page.waitForURL((url) => url.pathname === '/app/home');
    await expect(page.getByRole('heading', { level: 1, name: new RegExp(user.nickname) })).toBeVisible();

    await page.getByRole('link', { name: '课程', exact: true }).click();
    await page.waitForURL((url) => url.pathname === '/app/courses');
    const rowAfterLogin = currentCourseRow(page, COURSE);
    await expect(rowAfterLogin).toHaveCount(1);
    await expect(rowAfterLogin).toContainText('2.5 学分');
    await expect(rowAfterLogin).toContainText('限选');
    await expect(rowAfterLogin).not.toContainText('培养方案推断');

    const afterLogin = await listManualCourses(page);
    expect(afterLogin).toHaveLength(1);
    expect(afterLogin[0]).toMatchObject({ name: COURSE, credits: 2.5, category: '限选' });

    expect(pageErrors, '页面不应出现未捕获异常').toEqual([]);
  });
});

test.describe('移动端工作区导航', () => {
  test.use({ hasTouch: true });

  test('悬停和点按时底栏不出现整格底色，选中背景跟随图标', async ({ page }) => {
    await registerAndOnboard(page);
    await page.setViewportSize({ width: 390, height: 844 });
    const nav = page.getByRole('navigation', { name: '工作区导航' });
    const indicator = nav.locator('.mobile-nav-indicator');
    const courses = nav.getByRole('link', { name: '课程' });
    await courses.hover();
    // 等待悬停过渡结束，不能只检查刚移入、底色仍透明的第一帧。
    await courses.evaluate((link) => Promise.allSettled(link.getAnimations().map((a) => a.finished)));
    await expect(courses).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    for (const name of ['课程', '比赛', '学业', '首页']) {
      const link = nav.getByRole('link', { name });
      await link.tap();
      await expect(link).toHaveAttribute('aria-current', 'page');
      await expect(link).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect.poll(async () => {
        const [pill, target] = await Promise.all([indicator.boundingBox(), link.boundingBox()]);
        return pill && target ? Math.abs(pill.x - target.x) : Infinity;
      }).toBeLessThan(1);
    }
  });
});
