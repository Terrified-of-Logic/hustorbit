#!/usr/bin/env node
/**
 * 本地预览用的 mock API。
 *
 * 只覆盖登录、画像、AI 授权和对话这几条前端会走到的路径，数据放内存，
 * 重启即恢复。真实接口以 docs/openapi.yaml 为准。
 *
 * 用法：
 *   pnpm --filter @hustorbit/web mock:api
 *   PORT=8081 node scripts/mock-api.mjs
 */

import { createServer } from 'node:http';

const port = Number(process.env.PORT || 8080);
const account = { id: 'acc-preview', nickname: '林同学', createdAt: new Date().toISOString() };
let profile = {
  version: 1,
  college: '计算机科学与技术学院',
  major: '计算机科学与技术',
  enrollmentYear: 2024,
  grade: '大二',
  targetCohort: 2028,
  interests: ['算法', '数据分析'],
  competitionExperience: '',
  weeklyHours: 10,
  teamPreference: '都可以',
  improveCourses: ['高等数学（下）'],
  target: 88,
  recommendationIntent: true,
  meta: {},
};
const consent = {
  shareProfile: false,
  shareCourses: false,
  shareGrades: false,
  shareSchedule: false,
  extractProfile: false,
  autoApplyProfile: false,
};
const binding = { status: 'disconnected', keyMasked: '', updatedAt: null };

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
  });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const path = url.pathname;

  if (path === '/api/v1/auth/login' || path === '/api/v1/auth/register') {
    const body = await readBody(req);
    account.nickname = body.nickname || account.nickname;
    return json(res, 200, { token: 'mock-token', account });
  }

  if (path === '/api/v1/me') {
    return json(res, 200, { account, roles: ['student'], profile, binding, consent, personalization: true });
  }

  if (path === '/api/v1/profile' && req.method === 'PUT') {
    const body = await readBody(req);
    profile = { ...profile, ...body };
    return json(res, 200, profile);
  }

  if (path.startsWith('/api/v1/profile/candidates/') && req.method === 'POST') {
    return json(res, 200, profile);
  }

  if (path === '/api/v1/ai/consent') {
    if (req.method === 'PUT') {
      const body = await readBody(req);
      Object.assign(consent, body);
    }
    return json(res, 200, consent);
  }

  if (path === '/api/v1/chat' && req.method === 'POST') {
    await readBody(req);
    return json(res, 200, {
      answer: '按你当前的画像，先把高等数学（下）的复习优先级排在最前面。',
      sources: [],
    });
  }

  return json(res, 404, { error: { code: 'NOT_FOUND', message: '未实现' } });
});

server.listen(port, '127.0.0.1', () => console.log(`mock api on ${port}`));
