import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import type { CourseRecord } from '@hustorbit/rules';
import { MobileAnalysis } from './MobileAcademic';

afterEach(cleanup);

const course: CourseRecord = {
  id: 'math', name: '高等数学', code: 'MATH', credits: 5, category: '必修', semester: 1,
  status: 'in_progress', score: null, source: 'manual',
};
const model = {
  weighted: { weighted: 87, countedCredits: 5, countedCourses: 1 },
  projected: { weighted: 88, countedCredits: 10, countedCourses: 2 },
  required: { average: 91, feasible: true, inProgressCredits: 5, inProgressCourses: 1 },
  precision: 2, adjustable: [course], uncounted: [], expected: { math: 89 },
};
const props = {
  model, target: 89, hasGrades: true, count: 0, message: '', onExpected: vi.fn(),
  onTarget: vi.fn(), onSave: vi.fn(), onSaved: vi.fn(), onRules: vi.fn(),
};

it('加权概览突出当前成绩、差距与所需分数，推演列表按需打开', () => {
  render(<MemoryRouter><MobileAnalysis {...props} /></MemoryRouter>);
  expect(screen.getByText('87.00')).toBeVisible();
  expect(screen.getByText('还差 2.00 分')).toBeVisible();
  expect(screen.getByText('91.00')).toBeVisible();
  expect(screen.queryByText('尚无已保存的推演')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '已保存' }));
  expect(props.onSaved).toHaveBeenCalledOnce();
});

it('没有计入加权的成绩时区分尚未录入和已有成绩', () => {
  const empty = { ...model, weighted: { weighted: null, countedCredits: 0, countedCourses: 0 } };
  const { rerender } = render(<MemoryRouter><MobileAnalysis {...props} model={empty} hasGrades={false} /></MemoryRouter>);
  expect(screen.getByRole('link', { name: '录入成绩' })).toHaveAttribute('href', '/app/courses/completed?add=new');
  expect(screen.queryByText('当前加权')).toBeNull();
  rerender(<MemoryRouter><MobileAnalysis {...props} model={empty} /></MemoryRouter>);
  expect(screen.getByRole('link', { name: '暂无计入加权的成绩' })).toHaveAttribute('href', '/app/courses/completed');
});

it('关闭调分面板不改动预期分，确认后才应用', () => {
  render(<MemoryRouter><MobileAnalysis {...props} /></MemoryRouter>);
  const edit = screen.getByRole('button', { name: '高等数学 预期分 89' });
  fireEvent.click(edit);
  fireEvent.click(screen.getByRole('button', { name: '减少' }));
  fireEvent.click(screen.getByRole('button', { name: '关闭' }));
  expect(props.onExpected).not.toHaveBeenCalled();
  fireEvent.click(edit);
  fireEvent.click(screen.getByRole('button', { name: '增加' }));
  fireEvent.click(screen.getByRole('button', { name: '确定' }));
  expect(props.onExpected).toHaveBeenCalledWith(course, 90);
});
