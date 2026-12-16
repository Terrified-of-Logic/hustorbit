import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Expandable } from './Expandable';

afterEach(cleanup);

const panel = (open: boolean) => <Expandable open={open}><button type="button">编辑任务</button></Expandable>;

it('收起时立即禁用交互，最后一个过渡结束后才卸载内容', async () => {
  const { container, rerender } = render(panel(true));
  const root = container.firstElementChild!;
  let finish!: () => void;
  const height = new Promise<void>((resolve) => { finish = resolve; });
  Object.defineProperty(root, 'getAnimations', { value: () => [{ finished: Promise.resolve() }, { finished: height }] });
  rerender(panel(false));
  expect(root).toHaveAttribute('inert');
  expect(screen.getByText('编辑任务')).toBeInTheDocument();
  await act(async () => { finish(); });
  expect(screen.queryByText('编辑任务')).not.toBeInTheDocument();
});

it('快速重新展开时，已取消的收起动画不会卸载现有控件', async () => {
  const { container, rerender } = render(panel(true));
  const root = container.firstElementChild!;
  const button = screen.getByText('编辑任务');
  let cancel!: () => void;
  const finished = new Promise<void>((_, reject) => { cancel = reject; });
  Object.defineProperty(root, 'getAnimations', { value: () => [{ finished }] });
  rerender(panel(false));
  rerender(panel(true));
  await act(async () => { cancel(); });
  expect(root).not.toHaveAttribute('inert');
  expect(screen.getByText('编辑任务')).toBe(button);
});
