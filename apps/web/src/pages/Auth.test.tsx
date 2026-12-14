import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/app/api';

const mocks = vi.hoisted(() => ({ authenticate: vi.fn() }));

vi.mock('@/app/store', () => ({
  useApp: () => ({ account: null, authenticate: mocks.authenticate }),
}));
vi.mock('@/app/return-path', () => ({ useReturnPath: () => '/app/home' }));
vi.mock('@/components/BrandPanel', () => ({ BrandPanel: () => null }));

import { AuthPage } from './Auth';

function renderAuth() {
  return render(<MemoryRouter><AuthPage /></MemoryRouter>);
}

function submitButton(name: string) {
  // 登录/注册既是 Tab 名也是提交按钮名；提交按钮在表单内，位于最后。
  return screen.getAllByRole('button', { name }).at(-1)!;
}

describe('AuthPage', () => {
  beforeEach(() => {
    mocks.authenticate.mockReset();
  });
  afterEach(() => {
    cleanup();
  });

  it('空提交显示字段错误，不调用登录接口', async () => {
    const user = userEvent.setup();
    renderAuth();
    await user.click(submitButton('登录'));
    expect(await screen.findByText('请输入昵称')).toBeInTheDocument();
    expect(screen.getByText('请输入密码')).toBeInTheDocument();
    expect(mocks.authenticate).not.toHaveBeenCalled();
  });

  it('注册校验昵称长度，提交时去掉昵称首尾空格', async () => {
    const user = userEvent.setup();
    renderAuth();
    await user.click(screen.getByRole('tab', { name: '注册' }));
    await user.type(screen.getByLabelText('昵称'), 'a');
    await user.type(screen.getByLabelText('密码'), '123456');
    await user.click(submitButton('注册'));
    expect(await screen.findByText('昵称须为 2–20 个字符')).toBeInTheDocument();
    expect(mocks.authenticate).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('昵称'));
    await user.type(screen.getByLabelText('昵称'), ' 林同学 ');
    await user.click(submitButton('注册'));
    await waitFor(() => expect(mocks.authenticate).toHaveBeenCalledWith('register', '林同学', '123456'));
  });

  it('服务端字段错误显示在对应输入框下', async () => {
    const user = userEvent.setup();
    mocks.authenticate.mockRejectedValue(new ApiError(409, 'NICKNAME_TAKEN', '昵称已被使用'));
    renderAuth();
    await user.type(screen.getByLabelText('昵称'), '林同学');
    await user.type(screen.getByLabelText('密码'), '123456');
    await user.click(submitButton('登录'));
    expect(await screen.findByText('昵称已被使用')).toBeInTheDocument();
  });
});
