import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CourseRecord, Curriculum } from '@hustorbit/rules';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/app/api';

const mocks = vi.hoisted(() => ({
  addManualCourse: vi.fn(),
  saveGrade: vi.fn(),
  curriculum: undefined as unknown as Curriculum,
  published: undefined as unknown,
}));

vi.mock('@/app/course-data', () => ({
  useBingyan: () => ({ addManualCourse: mocks.addManualCourse, saveGrade: mocks.saveGrade }),
}));
vi.mock('@/app/academic-data', () => ({
  useAcademicCatalog: () => ({ published: mocks.published, curriculum: mocks.curriculum }),
}));
vi.mock('@/app/store', () => ({
  currentTerm: () => '20261',
  useProfile: () => ({ record: null }),
}));

import { CourseEditor, type EditorTarget } from './CourseEditor';

const curriculum: Curriculum = {
  college: 'cs',
  collegeName: '计算机科学与技术学院',
  major: '计算机科学与技术',
  version: 'test',
  sourceUrl: '',
  crawledAt: '2026-12-08',
  categories: [{ name: '必修', requiredCredits: 10 }],
  courses: [{ code: 'MATH101', name: '高等数学', credits: 4.5, category: '限选', semester: 1 }],
};

const unknownCategoryCourse: CourseRecord = {
  id: 'gr_1',
  code: 'X1',
  name: '未知类别课',
  credits: 2,
  category: '必修',
  categoryKnown: false,
  semester: 1,
  status: 'completed',
  score: 90,
  term: '20261',
  source: 'bingyan',
};

function renderEditor(target: EditorTarget = 'current') {
  const onSaved = vi.fn();
  const onClose = vi.fn();
  render(<CourseEditor target={target} feedback="" onClose={onClose} onSaved={onSaved} restoreFocus={vi.fn()} />);
  return { onSaved, onClose };
}

async function fillCompletedCourse(user: ReturnType<typeof userEvent.setup>, name = '线性代数') {
  await user.click(screen.getByRole('radio', { name: '已修课程' }));
  await user.type(await screen.findByLabelText('课程名'), name);
  await user.type(screen.getByLabelText('成绩（百分制）'), '88.5');
  await user.type(screen.getByLabelText('学分'), '4.5');
}

describe('CourseEditor', () => {
  beforeEach(() => {
    mocks.addManualCourse.mockReset();
    mocks.saveGrade.mockReset();
    mocks.addManualCourse.mockResolvedValue(undefined);
    mocks.saveGrade.mockResolvedValue(undefined);
    mocks.curriculum = curriculum;
    mocks.published = undefined;
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
    });
    Element.prototype.hasPointerCapture = vi.fn(() => false);
    Element.prototype.setPointerCapture = vi.fn();
    Element.prototype.releasePointerCapture = vi.fn();
    Element.prototype.scrollIntoView = vi.fn();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false, media: query, onchange: null,
        addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
      })),
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('空提交显示「请填写课程名」并聚焦课程名，不提交', async () => {
    const user = userEvent.setup();
    renderEditor();
    await user.click(screen.getByRole('button', { name: '保存' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('请填写课程名');
    expect(screen.getByLabelText('课程名')).toHaveFocus();
    expect(mocks.addManualCourse).not.toHaveBeenCalled();
  });

  it('学分未填写时提示并聚焦学分', async () => {
    const user = userEvent.setup();
    renderEditor();
    await user.type(screen.getByLabelText('课程名'), '线性代数');
    await user.click(screen.getByRole('button', { name: '保存' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('学分须大于 0 且不超过 60');
    expect(screen.getByLabelText('学分')).toHaveFocus();
    expect(mocks.addManualCourse).not.toHaveBeenCalled();
  });

  it('已修课程提交换算后的 payload，去掉课程名首尾空格', async () => {
    const user = userEvent.setup();
    const { onSaved } = renderEditor();
    await user.click(screen.getByRole('radio', { name: '已修课程' }));
    await user.type(await screen.findByLabelText('课程名'), ' 线性代数 ');
    await user.type(screen.getByLabelText('成绩（百分制）'), '88.5');
    await user.type(screen.getByLabelText('学分'), '4.5');
    await user.click(screen.getByRole('button', { name: '保存' }));
    await waitFor(() => expect(mocks.addManualCourse).toHaveBeenCalledTimes(1));
    expect(mocks.addManualCourse).toHaveBeenCalledWith({
      name: '线性代数',
      category: '必修',
      term: '20261',
      credits: 4.5,
      courseCode: '',
      courseId: undefined,
      score: 88.5,
      gradeLabel: '',
      gradedOn: '',
      instructor: '',
      retake: false,
    });
    expect(onSaved).toHaveBeenCalledWith('线性代数', true, false);
  });

  it('编辑未知类别课程时提示选择类别并聚焦类别控件', async () => {
    const user = userEvent.setup();
    renderEditor(unknownCategoryCourse);
    await user.click(screen.getByRole('button', { name: '保存成绩' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('请核对并选择课程类别');
    expect(document.getElementById('course-category')).toHaveFocus();
    expect(mocks.addManualCourse).not.toHaveBeenCalled();
    expect(mocks.saveGrade).not.toHaveBeenCalled();
  });

  it('从类别下拉选择后清除错误，并按所选类别提交', async () => {
    const user = userEvent.setup();
    renderEditor(unknownCategoryCourse);
    await user.click(screen.getByRole('button', { name: '保存成绩' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('请核对并选择课程类别');

    const category = screen.getByRole('combobox', { name: '类别' });
    await user.click(category);
    await user.click(await screen.findByRole('option', { name: '任选' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(category).toHaveTextContent('任选');

    await user.click(screen.getByRole('button', { name: '保存成绩' }));
    await waitFor(() => expect(mocks.addManualCourse).toHaveBeenCalledTimes(1));
    expect(mocks.addManualCourse.mock.calls[0][0]).toMatchObject({
      name: '未知类别课',
      category: '任选',
      credits: 2,
      score: 90,
    });
  });

  it('选择等级成绩后锁定百分制输入，提交 gradeLabel 且 score 为 null', async () => {
    mocks.published = { gradeScaleValues: { 优秀: 95 } };
    const user = userEvent.setup();
    renderEditor('completed');
    await user.type(screen.getByLabelText('课程名'), '线性代数');
    await user.type(screen.getByLabelText('学分'), '4');
    await user.type(screen.getByLabelText('成绩（百分制）'), '88');
    await user.click(screen.getByRole('combobox', { name: '等级成绩' }));
    await user.click(await screen.findByRole('option', { name: '优秀' }));

    const score = screen.getByLabelText('成绩（百分制）');
    expect(score).toBeDisabled();
    expect(score).toHaveValue(95);
    await user.click(screen.getByRole('button', { name: '保存' }));
    await waitFor(() => expect(mocks.addManualCourse).toHaveBeenCalledTimes(1));
    expect(mocks.addManualCourse.mock.calls[0][0]).toMatchObject({
      name: '线性代数',
      category: '必修',
      credits: 4,
      score: null,
      gradeLabel: '优秀',
    });
  });

  it('成绩超出 0–100 时提示格式错误，修改后错误消失并可重试保存', async () => {
    const user = userEvent.setup();
    renderEditor();
    await user.click(screen.getByRole('radio', { name: '已修课程' }));
    await user.type(await screen.findByLabelText('课程名'), '线性代数');
    await user.type(screen.getByLabelText('成绩（百分制）'), '150');
    await user.type(screen.getByLabelText('学分'), '4.5');
    await user.click(screen.getByRole('button', { name: '保存' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('请输入 0–100 的百分制成绩');
    expect(screen.getByLabelText('成绩（百分制）')).toHaveFocus();
    expect(mocks.addManualCourse).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('成绩（百分制）'));
    await user.type(screen.getByLabelText('成绩（百分制）'), '90');
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: '保存' }));
    await waitFor(() => expect(mocks.addManualCourse).toHaveBeenCalledTimes(1));
    expect(mocks.addManualCourse.mock.calls[0][0]).toMatchObject({ score: 90 });
  });

  it('服务端错误显示在表单底部，不触发保存成功回调', async () => {
    const user = userEvent.setup();
    const { onSaved } = renderEditor();
    mocks.addManualCourse.mockRejectedValueOnce(new ApiError(400, 'VALIDATION_FAILED', '学分不能为空'));
    await fillCompletedCourse(user);
    await user.click(screen.getByRole('button', { name: '保存' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('学分不能为空');
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('从培养方案选中候选后带出代码、学分和类别，锁定学分并提交', async () => {
    const user = userEvent.setup();
    renderEditor();
    await user.type(screen.getByLabelText('课程名'), '高等数学');
    const candidate = await screen.findByRole('button', { name: /高等数学/ });
    fireEvent.mouseDown(candidate);
    const credits = screen.getByLabelText('学分');
    expect(credits).toHaveValue(4.5);
    expect(credits).toHaveAttribute('readonly');
    await user.click(screen.getByRole('button', { name: '保存' }));
    await waitFor(() => expect(mocks.addManualCourse).toHaveBeenCalledTimes(1));
    expect(mocks.addManualCourse.mock.calls[0][0]).toMatchObject({
      name: '高等数学',
      category: '限选',
      credits: 4.5,
      courseCode: 'MATH101',
      score: null,
    });
  });

  it('选中候选后再改课程名，仍保留带出的课程代码与锁定学分', async () => {
    const user = userEvent.setup();
    renderEditor();
    const nameInput = screen.getByLabelText('课程名');
    await user.type(nameInput, '高等数学');
    fireEvent.mouseDown(await screen.findByRole('button', { name: /高等数学/ }));
    await user.clear(nameInput);
    await user.type(nameInput, '自定义课名');
    expect(screen.getByLabelText('学分')).toHaveValue(4.5);
    expect(screen.getByLabelText('学分')).toHaveAttribute('readonly');
    await user.click(screen.getByRole('button', { name: '保存' }));
    await waitFor(() => expect(mocks.addManualCourse).toHaveBeenCalledTimes(1));
    expect(mocks.addManualCourse.mock.calls[0][0]).toMatchObject({
      name: '自定义课名',
      category: '限选',
      credits: 4.5,
      courseCode: 'MATH101',
      score: null,
    });
  });

  it('未修改时关闭直接退出，有修改时先确认放弃', async () => {
    const user = userEvent.setup();
    const first = renderEditor();
    await user.click(screen.getByRole('button', { name: '关闭' }));
    expect(first.onClose).toHaveBeenCalledTimes(1);
    cleanup();

    const second = renderEditor();
    await user.type(screen.getByLabelText('课程名'), '线性代数');
    await user.click(screen.getByRole('button', { name: '关闭' }));
    expect(await screen.findByText('放弃未保存的修改？')).toBeInTheDocument();
    expect(second.onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: '取消' }));
    await waitFor(() => expect(screen.queryByText('放弃未保存的修改？')).not.toBeInTheDocument());
    expect(second.onClose).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: '关闭' }));
    await user.click(await screen.findByRole('button', { name: '放弃修改' }));
    expect(second.onClose).toHaveBeenCalledTimes(1);
  });

  it('「保存并继续添加」提交 more 标记、清空表单并回到课程名', async () => {
    const user = userEvent.setup();
    const { onSaved } = renderEditor('completed');
    await user.type(screen.getByLabelText('课程名'), '线性代数');
    await user.type(screen.getByLabelText('成绩（百分制）'), '90');
    await user.type(screen.getByLabelText('学分'), '4');
    await user.click(screen.getByRole('button', { name: '保存并继续添加' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('线性代数', true, true));
    expect(mocks.addManualCourse).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByLabelText('课程名')).toHaveValue(''));
    await waitFor(() => expect(screen.getByLabelText('课程名')).toHaveFocus());
    expect(screen.getByLabelText('学分')).toHaveValue(null);

    await user.type(screen.getByLabelText('课程名'), '第二门课');
    await user.type(screen.getByLabelText('成绩（百分制）'), '85');
    await user.type(screen.getByLabelText('学分'), '2');
    await user.click(screen.getByRole('button', { name: '保存' }));
    await waitFor(() => expect(mocks.addManualCourse).toHaveBeenCalledTimes(2));
    expect(mocks.addManualCourse.mock.calls[1][0]).toMatchObject({
      name: '第二门课',
      credits: 2,
      score: 85,
      term: '20261',
    });
    expect(onSaved).toHaveBeenLastCalledWith('第二门课', true, false);
  });
});
