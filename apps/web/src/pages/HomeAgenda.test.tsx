import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it } from 'vitest';
import type { CourseRecord } from '@hustorbit/rules';
import type { HomeCard, HomeTodo } from '@/app/api';
import { HomeAgenda, HomeAgendaDesktop } from './HomeAgenda';

afterEach(cleanup);

const course: CourseRecord = {
  id: 'math', name: '高等数学', code: 'MATH', credits: 5, category: '必修', semester: 1,
  status: 'in_progress', score: null, source: 'manual',
};
const props = {
  today: '2026-12-15', courses: [course], competitions: [], todos: [],
  loading: false, failed: false, connected: false, weighted: null, composite: null, target: 89,
  precision: 2, inProgress: 1, earned: 0, open: 9, hideButton: () => null,
};

it('无成绩时突出目标，已有成绩时显示差距和综合成绩', () => {
  const { rerender } = render(<MemoryRouter><HomeAgenda {...props} /></MemoryRouter>);
  expect(screen.getByText('89.00')).toBeVisible();
  expect(screen.queryByText('当前加权')).toBeNull();
  expect(screen.getAllByRole('link', { name: /推演|学业分析/ })).toHaveLength(1);
  expect(screen.getByRole('link', { name: '录入成绩' })).toHaveAttribute('href', '/app/courses/completed?add=new');
  rerender(<MemoryRouter><HomeAgenda {...props} weighted={87} composite={{ total: 78.3, bonus: 0 }} /></MemoryRouter>);
  expect(screen.getByText('差 2.00 分')).toBeVisible();
  expect(screen.getByText(/综合估分 78.30/)).toBeVisible();
});

it('优先展示考试和报名截止，展开后保留任务并去除重复赛事推荐', () => {
  const todo: HomeTodo = { eventType: 'favorite_deadline_soon', targetId: 'a', eventId: 'a1', version: '1',
    title: '数学竞赛报名即将截止', dueDate: '2026-12-16' };
  const card: HomeCard = { id: 'competition:a', type: 'competition', title: '数学竞赛', targetId: 'a', reason: '推荐' };
  render(<MemoryRouter><HomeAgenda {...props} courses={[{ ...course, examAt: '2026-12-17' }]}
    todos={[{ ...todo, eventId: 't1', eventType: 'task_due', title: '完成报告' }, todo]}
    competitions={[card, { ...card, id: 'competition:b', title: '编程竞赛', targetId: 'b' }]} /></MemoryRouter>);
  const list = within(screen.getByRole('region', { name: '值得关注' }));
  expect(list.getAllByRole('link')).toHaveLength(2);
  expect(list.getAllByRole('link')[0]).toHaveTextContent('高等数学');
  expect(list.getAllByRole('link')[1]).toHaveTextContent('数学竞赛');
  fireEvent.click(list.getByRole('button', { name: '全部 4 条' }));
  expect(list.getAllByText('数学竞赛')).toHaveLength(1);
  expect(list.getByText('完成报告')).toBeVisible();
  expect(list.getByText('编程竞赛')).toBeVisible();
});

it('首次使用可直接录课或连接冰岩，没有提醒时不占据版面', () => {
  render(<MemoryRouter><HomeAgenda {...props} courses={[]} inProgress={0} /></MemoryRouter>);
  expect(screen.getByRole('link', { name: '添加课程' })).toHaveAttribute('href', '/app/courses?add=new');
  expect(screen.getByRole('link', { name: '连接冰岩' })).toHaveAttribute('href', '/app/courses?tab=sync');
  expect(screen.queryByText('值得关注')).toBeNull();
});

it('桌面端共用同一组关注项，默认显示前四条并可展开全部', () => {
  const todo: HomeTodo = { eventType: 'favorite_deadline_soon', targetId: 'a', eventId: 'a1', version: '1',
    title: '数学竞赛报名即将截止', dueDate: '2026-12-16' };
  const card: HomeCard = { id: 'competition:a', type: 'competition', title: '数学竞赛', targetId: 'a', reason: '推荐' };
  render(<MemoryRouter><HomeAgendaDesktop {...props} weighted={87} composite={{ total: 78.3, bonus: 0 }}
    courses={[{ ...course, examAt: '2026-12-17' }]}
    todos={[
      { ...todo, eventId: 't1', eventType: 'task_due', title: '完成报告' },
      todo,
      { ...todo, eventId: 'd1', eventType: 'deadline_changed', title: '数学竞赛时间调整' },
    ]}
    competitions={[card, { ...card, id: 'competition:b', title: '编程竞赛', targetId: 'b' }]} /></MemoryRouter>);
  expect(screen.getByText('当前加权')).toBeVisible();
  expect(screen.getByText('87.00')).toBeVisible();
  expect(screen.getByText('差 2.00 分')).toBeVisible();
  const region = screen.getByText('值得关注').closest<HTMLElement>('[data-slot="card"]');
  if (!region) throw new Error('缺少值得关注区域');
  expect(within(region).getAllByRole('listitem')).toHaveLength(4);
  expect(within(region).getByText('数学竞赛时间调整')).toBeVisible();
  expect(within(region).queryByText('编程竞赛')).toBeNull();
  fireEvent.click(within(region).getByRole('button', { name: '全部 5 条' }));
  expect(within(region).getAllByRole('listitem')).toHaveLength(5);
  expect(within(region).getByText('编程竞赛')).toBeVisible();
});
