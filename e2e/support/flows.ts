import { expect, type Page } from '@playwright/test';
import { STUB_MODEL_ORIGIN } from './config';

export interface Credentials {
  nickname: string;
  password: string;
}

export interface ProfileOptions {
  college?: string;
  major?: string;
  enrollmentYear?: string;
}

export interface ManualCourse {
  id: string;
  name: string;
  term: string;
  credits: number;
  category: string;
  courseCode: string;
}

export interface StubRequest {
  kind: string;
  stream?: boolean;
  question?: string;
  outcome: string;
}

export interface StubState {
  requests: StubRequest[];
  failures: Record<string, number>;
}

export interface ChatSessionSummary {
  sessionId: string;
  title: string;
  turns: number;
}

/** 每次运行都用新昵称注册，配合临时数据库保证可重复运行。 */
export function uniqueCredentials(): Credentials {
  const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return { nickname: `e2e_${suffix}`, password: 'e2e-pass-12345' };
}

export function trackPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

export async function tokenOf(page: Page): Promise<string> {
  const token = await page.evaluate(() => localStorage.getItem('hustorbit.token'));
  expect(token, '登录后 localStorage 应保存 hustorbit.token').toBeTruthy();
  return token as string;
}

export async function listManualCourses(page: Page): Promise<ManualCourse[]> {
  const token = await tokenOf(page);
  const origin = new URL(page.url()).origin;
  const response = await page.request.get(`${origin}/api/v1/courses/manual`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(response.ok(), `GET /api/v1/courses/manual 返回 ${response.status()}`).toBeTruthy();
  const payload = await response.json() as { items?: ManualCourse[] };
  return payload.items ?? [];
}

export async function listChatSessions(page: Page): Promise<ChatSessionSummary[]> {
  const token = await tokenOf(page);
  const origin = new URL(page.url()).origin;
  const response = await page.request.get(`${origin}/api/v1/ai/sessions`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(response.ok(), `GET /api/v1/ai/sessions 返回 ${response.status()}`).toBeTruthy();
  const payload = await response.json() as { items?: ChatSessionSummary[] };
  return payload.items ?? [];
}

export async function stubState(): Promise<StubState> {
  const response = await fetch(`${STUB_MODEL_ORIGIN}/__state`, { signal: AbortSignal.timeout(5000) });
  expect(response.ok, `GET stub /__state 返回 ${response.status}`).toBeTruthy();
  return await response.json() as StubState;
}

/** 在 Onboarding 选择学院/专业/入学年份并进入工作区。 */
export async function completeOnboarding(page: Page, options: ProfileOptions = {}): Promise<void> {
  const { college = '物理学院', major = '物理学', enrollmentYear = '2026' } = options;
  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(page.getByRole('heading', { name: '完善个人资料' })).toBeVisible();

  const collegeInput = page.getByRole('combobox', { name: /学院/ });
  await collegeInput.click();
  await collegeInput.fill(college);
  await page.getByRole('listbox', { name: '搜索学院' }).getByRole('option', { name: college, exact: true }).click();

  const majorInput = page.getByRole('combobox', { name: /专业/ });
  await majorInput.click();
  await majorInput.fill(major);
  await page.getByRole('listbox', { name: '搜索专业' }).getByRole('option', { name: major, exact: true }).click();

  await page.getByRole('spinbutton', { name: /入学年份/ }).fill(enrollmentYear);
  const submit = page.getByRole('button', { name: '进入工作区', exact: true });
  await expect(submit).toBeEnabled();
  await submit.click();
  await page.waitForURL((url) => url.pathname === '/app/home');
}

/** 走真实注册表单，随后因画像为空自动进入 Onboarding。 */
export async function registerAndOnboard(page: Page, profile: ProfileOptions = {}): Promise<Credentials> {
  const user = uniqueCredentials();
  await page.goto('/auth');
  await expect(page.getByRole('heading', { name: '欢迎回来' })).toBeVisible();
  await page.getByRole('tab', { name: '注册' }).click();
  await expect(page.getByRole('heading', { name: '创建账号' })).toBeVisible();
  await page.getByLabel('昵称', { exact: true }).fill(user.nickname);
  await page.getByLabel('密码', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: '注册', exact: true }).click();
  await page.waitForURL((url) => url.pathname === '/onboarding');
  await completeOnboarding(page, profile);
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(user.nickname) })).toBeVisible();
  return user;
}

/** 在 /auth 用登录表单登录（默认就是登录页签）。 */
export async function loginWithCredentials(page: Page, credentials: Credentials): Promise<void> {
  await expect(page.getByRole('heading', { name: '欢迎回来' })).toBeVisible();
  await page.getByLabel('昵称', { exact: true }).fill(credentials.nickname);
  await page.getByLabel('密码', { exact: true }).fill(credentials.password);
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await page.waitForURL((url) => url.pathname === '/app/home' || url.pathname === '/onboarding');
}

/**
 * 桌面端侧栏账号菜单 → 退出登录。
 * 退出后 token 必须清除且不能停留在工作区；公开入口可能是营销页或登录页，两者都算成功。
 */
export async function logoutViaAccountMenu(page: Page): Promise<void> {
  await page.getByRole('button', { name: '账号菜单' }).click();
  await page.getByRole('menuitem', { name: '退出登录' }).click();
  await expect.poll(async () => page.evaluate(() => localStorage.getItem('hustorbit.token')), {
    message: '退出登录后应清除 localStorage 中的 hustorbit.token',
  }).toBeNull();
  await page.waitForURL((url) => url.pathname === '/' || url.pathname === '/auth');
  expect(new URL(page.url()).pathname, '退出登录后不应停留在工作区').not.toMatch(/^\/app/);
}

/** 从工作区侧栏打开星伴整页对话。 */
export async function openChatFromSidebar(page: Page): Promise<void> {
  await page.getByRole('button', { name: '打开星伴' }).click();
  await page.waitForURL((url) => url.pathname === '/app/chat');
  await expect(page.getByRole('heading', { name: '今天想聊点什么？' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: '对话消息' })).toBeVisible();
}

/** 在课程页通过「添加课程」面板选中培养方案课程并保存为在修课程。 */
export async function addCurriculumCourseAsInProgress(page: Page, courseName = '工程制图（一）'): Promise<void> {
  await page.getByRole('link', { name: '课程', exact: true }).click();
  await page.waitForURL((url) => url.pathname === '/app/courses');
  await expect(page.getByRole('heading', { name: '课程', exact: true })).toBeVisible();

  await page.getByRole('button', { name: '添加课程', exact: true }).click();
  await expect(page.getByRole('heading', { name: '添加课程', exact: true })).toBeVisible();
  await page.getByLabel('课程名', { exact: true }).fill(courseName);

  const candidates = page.getByRole('list', { name: '培养方案课程候选' });
  await expect(candidates).toBeVisible();
  await candidates.getByRole('button', { name: new RegExp(courseName) }).click();
  // 选中培养方案课程后，学分从培养方案带入并锁定。
  await expect(page.locator('#course-credits')).toHaveValue('2.5');
  await expect(page.locator('#course-credits')).toHaveAttribute('readonly', '');

  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: `《${courseName}》已添加到在修课程` })).toBeVisible();
}

/** 课程页里在修列表中的目标课程行。 */
export function currentCourseRow(page: Page, courseName: string) {
  return page.locator('#courses-current li').filter({ hasText: courseName });
}
