import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type ProfileRecord } from '@/app/api';
import { gradeOf } from '@/components/profile-form';

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  logout: vi.fn(),
  saveProfile: vi.fn(),
  record: null as ProfileRecord | null,
  busy: false,
  roles: ['student'],
  returnTo: '/app/home',
}));

vi.mock('react-router', () => ({ useNavigate: () => mocks.navigate }));
vi.mock('@/app/store', () => ({
  useProfile: () => ({ record: mocks.record, busy: mocks.busy, saveProfile: mocks.saveProfile }),
  useApp: () => ({ logout: mocks.logout, roles: mocks.roles }),
}));
vi.mock('@/app/return-path', () => ({ useReturnPath: () => mocks.returnTo }));
vi.mock('@/app/resources', () => ({ useResource: () => ({ data: undefined, loading: false }) }));
vi.mock('@/components/BrandPanel', () => ({ BrandPanel: () => null }));

import { OnboardingPage } from './Onboarding';

function makeRecord(overrides: Partial<ProfileRecord> = {}): ProfileRecord {
  return {
    college: '计算机科学与技术学院',
    major: '计算机科学与技术',
    enrollmentYear: 2025,
    grade: '大二',
    targetCohort: 2029,
    interests: [],
    improveCourses: [],
    meta: {},
    ...overrides,
  };
}

describe('OnboardingPage', () => {
  beforeEach(() => {
    mocks.navigate.mockReset();
    mocks.logout.mockReset();
    mocks.saveProfile.mockReset();
    mocks.saveProfile.mockResolvedValue(undefined);
    mocks.record = null;
    mocks.busy = false;
    mocks.roles = ['student'];
    mocks.returnTo = '/app/home';
  });
  afterEach(() => {
    cleanup();
  });

  it('运营人员可不填写学生画像直接进入后台', async () => {
    mocks.roles = ['operator'];
    render(<OnboardingPage />);
    await userEvent.setup().click(screen.getByRole('button', { name: '进入管理后台' }));
    expect(mocks.navigate).toHaveBeenCalledWith('/app/admin');
    expect(mocks.saveProfile).not.toHaveBeenCalled();
  });

  it('必填项为空时显示字段错误、聚焦学院且不保存', async () => {
    const user = userEvent.setup();
    render(<OnboardingPage />);
    await user.click(screen.getByRole('button', { name: '进入工作区' }));
    expect(await screen.findByText('请选择学院')).toBeInTheDocument();
    expect(screen.getByText('请填写专业')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /学院/ })).toHaveFocus();
    expect(mocks.saveProfile).not.toHaveBeenCalled();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it('入学年份为空或越界时提示并聚焦入学年份', async () => {
    mocks.record = makeRecord();
    const user = userEvent.setup();
    render(<OnboardingPage />);
    const year = screen.getByLabelText(/入学年份/);
    await user.clear(year);
    await user.click(screen.getByRole('button', { name: '进入工作区' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('请填写四位入学年份');
    expect(year).toHaveAttribute('aria-invalid', 'true');
    expect(year).toHaveFocus();
    expect(mocks.saveProfile).not.toHaveBeenCalled();

    await user.type(year, '1999');
    await user.click(screen.getByRole('button', { name: '进入工作区' }));
    expect(await screen.findByText('入学年份须在 2000–2100 之间')).toBeInTheDocument();
    expect(year).toHaveFocus();
    expect(mocks.saveProfile).not.toHaveBeenCalled();
  });

  it('提交完整画像：去首尾空白、转换字段类型并保存后返回', async () => {
    mocks.record = makeRecord({
      college: ' 计算机科学与技术学院 ',
      major: ' 计算机科学与技术 ',
      interests: ['算法', 'AI'],
      competitionExperience: ' 数模省一 ',
      weeklyHours: 6,
      teamPreference: '组队',
      improveCourses: ['数据结构', '算法'],
      recommendationIntent: false,
    });
    const user = userEvent.setup();
    render(<OnboardingPage />);
    await user.click(screen.getByRole('button', { name: '进入工作区' }));
    await waitFor(() => expect(mocks.saveProfile).toHaveBeenCalledTimes(1));
    expect(mocks.saveProfile).toHaveBeenCalledWith({
      college: '计算机科学与技术学院',
      major: '计算机科学与技术',
      enrollmentYear: 2025,
      targetCohort: 2029,
      interests: ['算法', 'AI'],
      competitionExperience: '数模省一',
      weeklyHours: 6,
      teamPreference: '组队',
      improveCourses: ['数据结构', '算法'],
      recommendationIntent: false,
      grade: gradeOf('2025'),
    });
    expect(mocks.navigate).toHaveBeenCalledWith('/app/home', { replace: true });
  });

  it('服务端字段错误显示在对应字段旁并聚焦', async () => {
    mocks.record = makeRecord();
    mocks.saveProfile.mockRejectedValue(new ApiError(400, 'VALIDATION_FAILED', '画像字段不合法', { major: '请填写专业' }));
    const user = userEvent.setup();
    render(<OnboardingPage />);
    await user.click(screen.getByRole('button', { name: '进入工作区' }));
    expect(await screen.findByText('请填写专业')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /专业/ })).toHaveFocus();
    expect(screen.queryByText('画像字段不合法')).not.toBeInTheDocument();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it('没有对应字段的服务端错误显示在表单错误位', async () => {
    mocks.record = makeRecord();
    mocks.saveProfile.mockRejectedValue(new ApiError(500, 'INTERNAL', '服务暂不可用，请稍后重试'));
    const user = userEvent.setup();
    render(<OnboardingPage />);
    await user.click(screen.getByRole('button', { name: '进入工作区' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('服务暂不可用，请稍后重试');
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it('只返回隐藏字段的服务端错误时回退到整条错误提示', async () => {
    mocks.record = makeRecord();
    mocks.saveProfile.mockRejectedValue(new ApiError(400, 'VALIDATION_FAILED', '画像字段不合法', { interests: '兴趣最多 8 项且不可重复' }));
    const user = userEvent.setup();
    render(<OnboardingPage />);
    await user.click(screen.getByRole('button', { name: '进入工作区' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('画像字段不合法');
    expect(screen.queryByText('兴趣最多 8 项且不可重复')).not.toBeInTheDocument();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it('保存中禁用提交按钮并保留宽度文案', () => {
    mocks.record = makeRecord();
    mocks.busy = true;
    render(<OnboardingPage />);
    const button = screen.getByRole('button', { name: '保存中…' });
    expect(button).toBeDisabled();
  });
});
