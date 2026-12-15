import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { presentCompetition, type Competition } from '@hustorbit/rules';
import { MobileCompetitionCard } from './CompetitionCard';

afterEach(cleanup);

const today = '2026-12-15';
const event: Competition = {
  id: 'design', name: '设计大赛', level: '国家级', category: '设计', organizer: '组委会',
  registrationStart: '2026-12-10', registrationEnd: '2026-12-18', eventStart: '', eventEnd: '',
  eligibleGrades: [], teamMode: 'team', teamModeKnown: true, tags: [], prepWeeks: 2, crawledAt: today,
};
const plan = { inPlan: false, disabled: false, pending: false, feedback: null, save: vi.fn(async () => {}) };

it('点卡片查看详情，点书签独立加入计划', () => {
  const onOpen = vi.fn();
  render(<MobileCompetitionCard item={presentCompetition(event, today)} plan={plan} today={today} onOpen={onOpen} />);
  expect(screen.getByText('还剩 3 天')).toBeVisible();
  expect(screen.getByText('12月18日截止')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '加入计划：设计大赛' }));
  expect(plan.save).toHaveBeenCalledOnce();
  expect(onOpen).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('设计大赛'));
  expect(onOpen).toHaveBeenCalledOnce();
});

it('跨年显示年份，资格不符时只允许查看详情', () => {
  const item = presentCompetition({ ...event, registrationEnd: '2027-01-05' }, today,
    { eligible: false, fit: null, reason: '', unknowns: [] });
  render(<MobileCompetitionCard item={item} plan={plan} today={today} onOpen={vi.fn()} />);
  expect(screen.getByText('2027年1月5日截止')).toBeVisible();
  expect(screen.getByText('不符合报名条件')).toBeVisible();
  expect(screen.getAllByRole('button')).toHaveLength(1);
});

it('报名日期未公布时不显示倒计时，已有计划仍可移出', () => {
  const item = presentCompetition({ ...event, status: 'unannounced', registrationStart: '' }, today);
  render(<MobileCompetitionCard item={item} plan={{ ...plan, inPlan: true }} today={today} onOpen={vi.fn()} />);
  expect(screen.getByText('报名时间待公布')).toBeVisible();
  expect(screen.queryByText(/还剩|12月18日截止/)).toBeNull();
  expect(screen.getByRole('button', { name: '移出计划：设计大赛' })).toHaveAttribute('aria-pressed', 'true');
});
