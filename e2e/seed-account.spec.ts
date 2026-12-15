import { expect, test } from '@playwright/test';
import { SEED_ACCOUNT } from './support/config';
import { completeOnboarding, loginWithCredentials, trackPageErrors } from './support/flows';

test.describe('真实 Go 后端 · 种子账号', () => {
  test('用后端 CLI 创建的种子账号可登录并完成 Onboarding', async ({ page }) => {
    const pageErrors = trackPageErrors(page);

    await page.goto('/auth');
    await expect(page.getByRole('heading', { name: '欢迎回来' })).toBeVisible();
    await loginWithCredentials(page, SEED_ACCOUNT);
    // 首次运行时种子账号还没有画像，登录后应被引导到 Onboarding；
    // 若 CI 重试时上一次已保存画像，则直接进入工作区（新用户 Onboarding 由主链路用例覆盖）。
    const onboardingHeading = page.getByRole('heading', { name: '完善个人资料' });
    const homeHeading = page.getByRole('heading', { level: 1, name: new RegExp(SEED_ACCOUNT.nickname) });
    await expect(onboardingHeading.or(homeHeading)).toBeVisible();
    if (await onboardingHeading.isVisible()) {
      await completeOnboarding(page, {
        college: '计算机科学与技术学院',
        major: '计算机科学与技术',
        enrollmentYear: '2026',
      });
    }
    await expect(homeHeading).toBeVisible();

    // 刷新后仍凭 localStorage token 恢复会话并停留在工作区。
    await page.reload();
    await expect(page).toHaveURL(/\/app\/home$/);
    await expect(page.getByRole('heading', { level: 1, name: new RegExp(SEED_ACCOUNT.nickname) })).toBeVisible();

    expect(pageErrors, '页面不应出现未捕获异常').toEqual([]);
  });
});
