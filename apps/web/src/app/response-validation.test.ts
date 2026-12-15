import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, request, type CourseFeed, type Me } from './api';
import { ResponseValidationError, validateResponse } from './response-validation';

function omit(value: object, ...keys: string[]): Record<string, unknown> {
  const copy = { ...value } as Record<string, unknown>;
  for (const key of keys) delete copy[key];
  return copy;
}

const validProfile = {
  college: '计算机科学与技术学院',
  major: '计算机科学与技术',
  enrollmentYear: 2024,
  grade: '大三',
  targetCohort: 2028,
  interests: ['算法'],
  improveCourses: [],
  meta: {
    college: { source: 'user', confirmedAt: '2026-12-08T19:10:00+08:00' },
    grade: { source: 'derived' },
  },
  version: 3,
};

const validMe = {
  account: { id: 'acc_1', nickname: '张三', createdAt: '2026-12-08T19:00:00+08:00' },
  roles: ['student'],
  profile: validProfile,
  binding: { status: 'connected', keyMasked: 'byk_****abcd', updatedAt: '2026-12-08T18:30:00+08:00' },
  consent: {
    shareProfile: true,
    shareCourses: true,
    shareGrades: false,
    shareSchedule: false,
    extractProfile: false,
    autoApplyProfile: false,
  },
  personalization: true,
};

const validTerm = {
  id: '20261',
  name: '2026-2027 学年秋季学期',
  startDate: '2026-09-01',
  endDate: '2027-01-18',
  weeks: 18,
  current: true,
};

const validScheduleItem = {
  id: 'by-9f2c1a4b7d3e',
  name: '数据结构',
  teacher: '白杨',
  custom: false,
  lessons: [{ weekday: 1, weeks: [1, 2, 3], startPeriod: 3, endPeriod: 4, location: '东九楼C101' }],
  credits: { value: 4, source: 'curriculum', status: 'confirmed' },
};

const validCourses = {
  binding: { status: 'connected', keyMasked: 'byk_****abcd', updatedAt: '2026-12-08T18:30:00+08:00' },
  stale: false,
  notice: null,
  term: validTerm,
  schedule: [validScheduleItem],
  completed: [],
  events: [{ name: '数据结构考试', date: '2027-01-10', period: 3 }],
};

const validGrade = {
  id: 'g-01',
  courseId: 'by-3a7d2c9e11b0',
  name: '微积分',
  term: '20251',
  score: 88,
  credits: 5,
  courseCode: 'MATH101',
  retake: false,
  category: '必修',
  source: 'manual',
  confirmedAt: '2026-12-08T19:00:00+08:00',
};

const validHome = {
  personalized: true,
  asOf: '2026-12-15',
  todos: [
    {
      eventType: 'favorite_deadline_soon',
      eventId: 'c-001',
      version: '2026-12-20',
      targetId: 'c-001',
      title: '中国大学生计算机设计大赛报名即将截止',
      dueDate: '2026-12-20',
    },
  ],
  cards: [
    {
      id: 'competition:c-001',
      type: 'competition',
      title: '中国大学生计算机设计大赛',
      targetId: 'c-001',
      reason: '兴趣匹配，距校内报名截止 5 天',
      status: 'open',
      dueDate: '2026-12-20',
      fit: 82,
    },
  ],
  hot: [{ id: 'hp-01', title: '热点', content: '内容', publisher: '冰岩', publishedAt: '2026-12-08T10:00:00+08:00' }],
  progress: { curriculumId: 'cur_01', title: '计算机科学与技术 · 2026 级', earned: 60, inProgress: 18, gap: 33 },
};

const validCandidate = {
  id: 'cand_01',
  field: 'interests',
  op: 'add',
  scope: 'profile',
  value: ['算法', '数模'],
  delta: ['数模'],
  previous: ['算法'],
  source: 'ai',
  createdAt: '2026-12-08T19:12:00+08:00',
  sourceMessageId: 'msg_01',
  baseProfileVersion: 2,
};

const validClarification = {
  id: 'clar_01',
  question: '你说的「那个比赛」是指哪一项？',
  fields: ['interests'],
  sourceMessageId: 'msg_01',
  createdAt: '2026-12-08T19:13:00+08:00',
};

const validCandidates = {
  items: [validCandidate],
  clarifications: [validClarification],
  weeklyHours: 5,
  profile: null,
};

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function spyWarn() {
  return vi.spyOn(console, 'warn').mockImplementation(() => undefined);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('响应运行时校验：合法响应', () => {
  it('五个已登记 GET 接口的合法响应原样返回，不记录警告', () => {
    const warn = spyWarn();
    const cases: [string, unknown][] = [
      ['/me', validMe],
      ['/courses', validCourses],
      ['/grades', { items: [validGrade] }],
      ['/home', validHome],
      ['/profile/candidates', validCandidates],
    ];
    for (const [path, payload] of cases) {
      expect(validateResponse('GET', path, payload)).toBe(payload);
    }
    expect(warn).not.toHaveBeenCalled();
  });

  it('带查询串的读取按路径校验，额外字段原样保留', () => {
    const warn = spyWarn();
    const courses = { ...validCourses, termId: '20261', futureField: { ok: true } };
    expect(validateResponse('GET', '/courses?termId=20261', courses)).toBe(courses);
    const candidates = { ...validCandidates, futureField: 1 };
    expect(validateResponse('GET', '/profile/candidates?afterVersion=3', candidates)).toBe(candidates);
    expect(warn).not.toHaveBeenCalled();
  });

  it('写接口、未登记接口和透传层不做校验', () => {
    const warn = spyWarn();
    const garbage = { anything: 'goes' };
    expect(validateResponse('POST', '/grades', garbage)).toBe(garbage);
    expect(validateResponse('DELETE', '/me', garbage)).toBe(garbage);
    expect(validateResponse('GET', '/notifications', garbage)).toBe(garbage);
    expect(validateResponse('GET', '/bingyan/schedule/terms', garbage)).toBe(garbage);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('/me 降级与身份错误', () => {
  it('缺少 binding、consent、roles、personalization 和画像 meta 时逐项修补', () => {
    const warn = spyWarn();
    const payload = omit(
      {
        ...validMe,
        profile: omit(validProfile, 'meta', 'interests', 'improveCourses'),
      },
      'binding',
      'consent',
      'roles',
      'personalization',
    );
    const result = validateResponse('GET', '/me', payload) as Me;

    expect(result.account).toEqual(validMe.account);
    expect(result.binding).toEqual({ status: 'disconnected' });
    expect(result.consent).toEqual({
      shareProfile: false,
      shareCourses: false,
      shareGrades: false,
      shareSchedule: false,
      extractProfile: false,
      autoApplyProfile: false,
    });
    expect(result.roles).toEqual(['student']);
    expect(result.personalization).toBe(true);
    expect(result.profile).toMatchObject({
      college: validProfile.college,
      major: validProfile.major,
      grade: validProfile.grade,
      interests: [],
      improveCourses: [],
    });
    expect(result.profile?.meta.grade).toEqual({ source: 'derived' });
    expect(result.profile?.meta.college).toEqual({ source: 'user' });
    expect(result.profile?.version).toBe(3);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('/me');
  });

  it('consent 部分缺失时只保留明确为 true 的授权', () => {
    spyWarn();
    const payload = { ...validMe, consent: { shareProfile: true, shareGrades: 'yes' } };
    const result = validateResponse('GET', '/me', payload) as Me;
    expect(result.consent).toEqual({
      shareProfile: true,
      shareCourses: false,
      shareGrades: false,
      shareSchedule: false,
      extractProfile: false,
      autoApplyProfile: false,
    });
  });

  it('画像结构异常时丢弃坏画像或尽量保留，不抛错', () => {
    spyWarn();
    const broken = validateResponse('GET', '/me', { ...validMe, profile: 'broken' }) as Me;
    expect(broken.profile).toBeNull();

    const partial = validateResponse('GET', '/me', {
      ...validMe,
      profile: { college: '计算机科学与技术学院', major: '软件工程', enrollmentYear: 2024 },
    }) as Me;
    expect(partial.profile).toMatchObject({
      college: '计算机科学与技术学院',
      major: '软件工程',
      enrollmentYear: 2024,
      interests: [],
      improveCourses: [],
      meta: { grade: { source: 'derived' } },
      version: 0,
    });
  });

  it('account 缺失时抛 ResponseValidationError，不伪造登录态', () => {
    spyWarn();
    expect(() => validateResponse('GET', '/me', omit(validMe, 'account'))).toThrow(ResponseValidationError);
    expect(() => validateResponse('GET', '/me', { ...validMe, account: { id: '', nickname: '张三' } }))
      .toThrow(ResponseValidationError);
    expect(() => validateResponse('GET', '/me', null)).toThrow(ResponseValidationError);
  });
});

describe('/courses 降级', () => {
  it('缺顶层字段时补齐空课表与断开的绑定', () => {
    const warn = spyWarn();
    const result = validateResponse('GET', '/courses', { schedule: 'oops' }) as CourseFeed;
    expect(result).toEqual({
      binding: { status: 'disconnected' },
      stale: false,
      notice: null,
      term: null,
      schedule: [],
      completed: [],
    });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('/courses');
  });

  it('坏课程条目被丢弃，合法条目和额外字段保留', () => {
    spyWarn();
    const payload = {
      ...validCourses,
      schedule: [validScheduleItem, { id: 'by-broken', name: 123 }, null],
      completed: [{ id: 'by-c1', name: '微积分', teacher: '李四', credits: { status: 'confirmed' } }],
      unknownTopLevel: 'keep',
    };
    const result = validateResponse('GET', '/courses', payload) as CourseFeed;
    expect(result.schedule).toHaveLength(1);
    expect(result.schedule[0]?.id).toBe(validScheduleItem.id);
    expect(result.completed).toHaveLength(1);
    expect(result.completed[0]?.name).toBe('微积分');
    expect((result as unknown as Record<string, unknown>).unknownTopLevel).toBe('keep');
    expect(result.events).toEqual(validCourses.events);
  });

  it('非对象响应降级为空课表', () => {
    spyWarn();
    expect(validateResponse('GET', '/courses', null)).toEqual({
      binding: { status: 'disconnected' },
      stale: false,
      notice: null,
      term: null,
      schedule: [],
      completed: [],
    });
  });
});

describe('/grades 降级', () => {
  it('坏成绩条目被过滤，合法条目保留', () => {
    const warn = spyWarn();
    const payload = {
      items: [validGrade, { id: 'g-bad', name: '缺字段' }, { ...validGrade, id: 'g-bad2', score: '88' }],
    };
    const result = validateResponse('GET', '/grades', payload) as { items: unknown[] };
    expect(result.items).toEqual([validGrade]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('/grades');
  });

  it('items 不是数组时返回空列表', () => {
    spyWarn();
    expect(validateResponse('GET', '/grades', { items: { bad: true } })).toEqual({ items: [] });
    expect(validateResponse('GET', '/grades', [])).toEqual({ items: [] });
  });
});

describe('/home 降级', () => {
  it('缺字段时给出安全默认值并过滤坏条目', () => {
    const warn = spyWarn();
    const payload = {
      personalized: 'yes',
      cards: [validHome.cards[0], { id: 'broken-card' }],
      todos: [validHome.todos[0], { eventType: 'unknown_kind', eventId: 'x' }],
      progress: { curriculumId: 'cur_01', earned: '60' },
    };
    const result = validateResponse('GET', '/home', payload) as Record<string, unknown>;
    expect(result.personalized).toBe(false);
    expect(result.asOf).toBe('');
    expect(result.todos).toEqual(validHome.todos);
    expect(result.cards).toEqual(validHome.cards);
    expect(result.hot).toEqual([]);
    expect(result.progress).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('/home');
  });

  it('非对象响应返回空首页', () => {
    spyWarn();
    expect(validateResponse('GET', '/home', 'oops')).toEqual({
      personalized: false,
      asOf: '',
      todos: [],
      cards: [],
      hot: [],
      progress: null,
    });
  });
});

describe('/profile/candidates 降级', () => {
  it('澄清、候选、每周投入和画像逐项修补', () => {
    const warn = spyWarn();
    const payload = {
      items: [validCandidate, { id: 'candidate-broken' }],
      clarifications: [validClarification, { id: 'clar-broken', fields: 'x' }],
      weeklyHours: '5',
      profile: validProfile,
      unknownTopLevel: 1,
    };
    const result = validateResponse('GET', '/profile/candidates', payload) as Record<string, unknown>;
    expect(result.items).toEqual([validCandidate]);
    expect(result.clarifications).toEqual([validClarification]);
    expect(result.weeklyHours).toBeNull();
    expect(result.profile).toEqual(validProfile);
    expect(result.unknownTopLevel).toBe(1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('/profile/candidates');
  });

  it('坏画像被移除，非对象响应返回空候选', () => {
    spyWarn();
    const result = validateResponse('GET', '/profile/candidates', {
      items: [],
      clarifications: [],
      weeklyHours: null,
      profile: { college: 123 },
    }) as Record<string, unknown>;
    expect(result).toEqual({ items: [], clarifications: [], weeklyHours: null });
    expect(validateResponse('GET', '/profile/candidates', null)).toEqual({
      items: [],
      clarifications: [],
      weeklyHours: null,
    });
  });
});

describe('request 读取边界接入', () => {
  it('合法 /home 响应行为不变且不告警', async () => {
    const warn = spyWarn();
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(validHome)));
    await expect(request('/home')).resolves.toEqual(validHome);
    expect(warn).not.toHaveBeenCalled();
  });

  it('/grades 结构异常时降级返回而不是让页面拿到坏数据', async () => {
    const warn = spyWarn();
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ items: [{ id: 'g-bad' }, validGrade] })));
    await expect(request<{ items: unknown[] }>('/grades')).resolves.toEqual({ items: [validGrade] });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('/grades');
  });

  it('/me 缺少账号身份时转成 502 ApiError，供会话进入可重试错误态', async () => {
    spyWarn();
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(omit(validMe, 'account'))));
    await expect(request('/me')).rejects.toBeInstanceOf(ApiError);
    await expect(request('/me')).rejects.toMatchObject({
      status: 502,
      code: 'RESPONSE_INVALID',
      message: '服务返回的数据不完整，请稍后重试',
    });
  });

  it('POST 写接口和未登记接口不被校验拦截', async () => {
    const warn = spyWarn();
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ id: 'g-01', unexpected: true })));
    await expect(request('/grades', { method: 'POST', body: {} })).resolves.toEqual({ id: 'g-01', unexpected: true });
    expect(warn).not.toHaveBeenCalled();
  });
});
