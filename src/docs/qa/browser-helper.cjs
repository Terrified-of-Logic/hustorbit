const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const origin = process.env.QA_ORIGIN || 'http://127.0.0.1:5180';
const pass = 'browser-fixture-2026';
const today = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Shanghai'}).format(new Date());
const stamp = Date.now().toString().slice(-8);
const errors = [];
let lastNote = Date.now();

const button = (page, name) => page.getByRole('button', { name, exact: true }).first();
const label = (page, name) => page.getByLabel(name, { exact: true }).first();
const seen = (page, name) => page.getByText(name, { exact: true }).first().waitFor();
const go = (page, path) => page.goto(origin + path);
const note = (text) => { console.log('PASS ' + text + ' (' + ((Date.now()-lastNote)/1000).toFixed(1) + ' s)'); lastNote=Date.now(); };

async function setup(browser, suffix) {
  const ctx = await browser.newContext({ viewport: { width: 1707, height: 1100 }, reducedMotion: 'reduce', acceptDownloads: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (error) => errors.push(error.message));
  const name = '星轨验收' + stamp + suffix;
  await go(page, '/auth');
  await page.getByRole('tab', { name: '注册', exact: true }).click();
  await label(page, '昵称').fill(name);
  await label(page, '密码').fill(pass);
  await button(page, '注册并进入').click();
  await page.waitForURL('**/onboarding');
  await label(page, '学院').fill('物理学院');
  await label(page, '专业').fill('物理学');
  await label(page, '入学年份').fill('2026');
  await label(page, '目标毕业届别').fill('2030');
  await button(page, '进入工作区').click();
  await page.waitForURL('**/app/home');
  return { ctx, page, name };
}

async function api(page, path, options={}) {
  const token = await page.evaluate(() => localStorage.getItem('hustorbit.token'));
  const result = await page.request.fetch(origin + '/api/v1' + path, {
    method: options.method || 'GET',
    headers: {'Authorization': 'Bearer ' + token},
    data: options.data,
  });
  if (!result.ok()) throw Error(path + ' ' + result.status() + ' ' + await result.text());
  return result.status() === 204 ? undefined : await result.json();
}

async function launch() {
  return chromium.launch({
    executablePath: process.env.QA_CHROMIUM || undefined,
    headless: true,
    args: ['--no-sandbox'],
  });
}

module.exports = { assert, origin, pass, today, stamp, errors, button, label, seen, go, note, setup, api, launch };
