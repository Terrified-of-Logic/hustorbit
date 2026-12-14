import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SearchSelect } from './SearchSelect';

describe('SearchSelect', () => {
  it('聚焦展开，输入过滤并选择选项', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SearchSelect
        id="college"
        value=""
        onChange={onChange}
        options={['计算机科学与技术学院', '机械科学与工程学院']}
        placeholder="搜索学院"
      />,
    );

    const input = screen.getByRole('combobox');
    await user.click(input);
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    await user.type(input, '计算机');
    await user.click(screen.getByRole('option', { name: /计算机科学与技术学院/ }));
    expect(onChange).toHaveBeenCalledWith('计算机科学与技术学院');
  });
});
