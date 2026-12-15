import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type ProfileRecord } from '@/app/api';

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  logout: vi.fn(),
  saveProfile: vi.fn(),
  record: null as ProfileRecord | null,
  busy: false,
}));

vi.mock('react-router', () => ({
  useLocation: () => ({ hash: '' }),
  useNavigate: () => mocks.navigate,
  useParams: () => ({}),
}));
vi.mock('@/app/use-mobile', () => ({ useMobile: () => false }));
vi.mock('@/app/store', () => ({
  useApp: () => ({
    account: { id: 'acc-1', nickname: '林同学' },
    logout: mocks.logout,
    consent: null,
    setAIConsent: vi.fn(),
    revertPreference: vi.fn(),
    personalization: false,
    setPersonalization: vi.fn(),
  }),
  useProfile: () => ({ record: mocks.record, busy: mocks.busy, saveProfile: mocks.saveProfile }),
  useSettings: () => ({ target: 85 }),
}));
vi.mock('@/app/course-data', () => ({
  useBingyan: () => ({ status: 'disconnected', keyMasked: null, connect: vi.fn(), disconnect: vi.fn(), bindingPending: false }),
}));
vi.mock('@/app/resources', () => ({ useResource: () => ({ data: undefined, loading: false }) }));
vi.mock('@/components/InstallApp', () => ({ InstallApp: () => null }));
vi.mock('@/modules/academic/CurriculumChecks', () => ({ CurriculumMemberships: () => null }));
vi.mock('@/components/ProfileExtractionSettings', () => ({
  ProfileAISummary: () => null,
  ProfileExtractionSettings: () => null,
}));
vi.mock('@/components/BingyanStatus', () => ({ BingyanStatus: () => null }));
vi.mock('./PersonalData', () => ({ PersonalData: () => null }));

import { AccountPage } from './Account';

function makeRecord(overrides: Partial<ProfileRecord> = {}): ProfileRecord {
  return {
    college: '计算机科学与技术学院',
    major: '计算机科学与技术',
    enrollmentYear: 2025,
    grade: '大二',
    targetCohort: 2029,
    interests: ['算法'],
    improveCourses: ['数据结构'],
    meta: {},
    ...overrides,
  };
}

async function chooseOption(user: ReturnType<typeof userEvent.setup>, field: RegExp, query: string, option: string) {
  const input = screen.getByRole('combobox', { name: field });
  await user.click(input);
  await user.clear(input);
  await user.type(input, query);
  await user.click(screen.getByRole('option', { name: option }));
  return input;
}

describe('AccountPage 画像表单', () => {
  beforeEach(() => {
    mocks.navigate.mockReset();
    mocks.logout.mockReset();
    mocks.saveProfile.mockReset();
    mocks.saveProfile.mockResolvedValue(undefined);
    mocks.record = makeRecord();
    mocks.busy = false;
  });
  afterEach(() => {
    cleanup();
  });

  it('未修改时禁用保存；修改专业只提交变更字段并显示已保存', async () => {
    const user = userEvent.setup();
    render(<AccountPage />);
    const save = screen.getByRole('button', { name: '保存资料' });
    expect(save).toBeDisabled();
    expect(screen.queryByRole('button', { name: '取消' })).not.toBeInTheDocument();
    expect(screen.queryByText('有未保存的修改')).not.toBeInTheDocument();

    await chooseOption(user, /专业/, '软件', '软件工程');
    expect(save).toBeEnabled();
    expect(await screen.findByText('有未保存的修改')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '取消' })).toBeInTheDocument();

    await user.click(save);
    await waitFor(() => expect(mocks.saveProfile).toHaveBeenCalledTimes(1));
    expect(mocks.saveProfile).toHaveBeenCalledWith({ major: '软件工程' });
    expect(await screen.findByText('已保存')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '保存资料' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: '取消' })).not.toBeInTheDocument();
  });

  it('取消恢复为记录值，不调用保存接口', async () => {
    const user = userEvent.setup();
    render(<AccountPage />);
    const year = screen.getByLabelText(/入学年份/);
    await user.clear(year);
    await user.type(year, '2026');
    expect(await screen.findByText('有未保存的修改')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '保存资料' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: '取消' }));
    expect(year).toHaveValue(2025);
    expect(screen.queryByText('有未保存的修改')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '取消' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '保存资料' })).toBeDisabled();
    expect(mocks.saveProfile).not.toHaveBeenCalled();
  });

  it('学院变化会清空不匹配的专业，提交时校验必填并聚焦专业', async () => {
    const user = userEvent.setup();
    render(<AccountPage />);
    await chooseOption(user, /学院/, '电子', '电子信息与通信学院');
    expect(screen.getByRole('combobox', { name: /专业/ })).toHaveValue('');
    expect(screen.queryByText('请填写专业')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '保存资料' }));
    expect(await screen.findByText('请填写专业')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /专业/ })).toHaveFocus();
    expect(mocks.saveProfile).not.toHaveBeenCalled();
  });

  it('兴趣、每周投入和想提升的课程按变更字段保存并完成转换', async () => {
    mocks.record = makeRecord({ interests: ['算法'], weeklyHours: 2 });
    const user = userEvent.setup();
    render(<AccountPage />);

    await user.click(screen.getByRole('button', { name: 'AI' }));
    await user.click(screen.getByText('补充偏好（选填）'));
    const hours = screen.getByLabelText('每周可投入小时');
    await user.clear(hours);
    await user.type(hours, '6');
    const improve = screen.getByLabelText('想提升的课程');
    await user.clear(improve);
    await user.type(improve, '数据结构、算法，数据结构, 网络');

    await user.click(screen.getByRole('button', { name: '保存资料' }));
    await waitFor(() => expect(mocks.saveProfile).toHaveBeenCalledTimes(1));
    expect(mocks.saveProfile).toHaveBeenCalledWith({
      interests: ['算法', 'AI'],
      weeklyHours: 6,
      improveCourses: ['数据结构', '算法', '网络'],
    });
  });

  it('自定义兴趣去空白后加入并随保存提交', async () => {
    const user = userEvent.setup();
    render(<AccountPage />);
    await user.type(screen.getByLabelText('自定义兴趣'), ' 开源硬件 ');
    await user.click(screen.getByRole('button', { name: '添加' }));
    expect(screen.getByText('已选 2 / 8')).toBeInTheDocument();
    expect(screen.getByLabelText('自定义兴趣')).toHaveValue('');
    await user.click(screen.getByRole('button', { name: '保存资料' }));
    await waitFor(() => expect(mocks.saveProfile).toHaveBeenCalledWith({ interests: ['算法', '开源硬件'] }));
  });

  it('每周投入越界时显示格式错误并聚焦，不调用保存', async () => {
    mocks.record = makeRecord({ weeklyHours: 2 });
    const user = userEvent.setup();
    render(<AccountPage />);
    await user.click(screen.getByText('补充偏好（选填）'));
    const hours = screen.getByLabelText('每周可投入小时');
    await user.clear(hours);
    await user.type(hours, '61');
    await user.click(screen.getByRole('button', { name: '保存资料' }));
    expect(await screen.findByText('每周投入须在 0–60 小时之间')).toBeInTheDocument();
    expect(hours).toHaveFocus();
    expect(mocks.saveProfile).not.toHaveBeenCalled();
  });

  it('服务端字段错误显示在字段旁并聚焦，不显示整条错误', async () => {
    mocks.saveProfile.mockRejectedValue(new ApiError(400, 'VALIDATION_FAILED', '画像字段不合法', { college: '请选择学院' }));
    const user = userEvent.setup();
    render(<AccountPage />);
    await chooseOption(user, /专业/, '软件', '软件工程');
    await user.click(screen.getByRole('button', { name: '保存资料' }));
    expect(await screen.findByText('请选择学院')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /学院/ })).toHaveFocus();
    expect(screen.queryByText('画像字段不合法')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '保存资料' })).toBeEnabled();
  });

  it('补充偏好收起时服务端字段错误会展开并聚焦', async () => {
    mocks.saveProfile.mockRejectedValue(new ApiError(400, 'VALIDATION_FAILED', '画像字段不合法', { weeklyHours: '每周投入须在 0–60 小时之间' }));
    const user = userEvent.setup();
    render(<AccountPage />);
    await chooseOption(user, /专业/, '软件', '软件工程');
    await user.click(screen.getByRole('button', { name: '保存资料' }));
    expect(await screen.findByText('每周投入须在 0–60 小时之间')).toBeInTheDocument();
    const hours = screen.getByLabelText('每周可投入小时');
    expect(hours).toHaveFocus();
    expect(hours.closest('details')).toHaveAttribute('open');
    expect(screen.queryByText('画像字段不合法')).not.toBeInTheDocument();
  });

  it('服务端整条错误显示在保存按钮旁', async () => {
    mocks.saveProfile.mockRejectedValue(new ApiError(500, 'INTERNAL', '服务暂不可用，请稍后重试'));
    const user = userEvent.setup();
    render(<AccountPage />);
    await chooseOption(user, /专业/, '软件', '软件工程');
    await user.click(screen.getByRole('button', { name: '保存资料' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('服务暂不可用，请稍后重试');
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
});
