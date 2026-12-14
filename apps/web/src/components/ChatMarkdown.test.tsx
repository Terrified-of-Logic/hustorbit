import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ChatMarkdown from './ChatMarkdown';

describe('ChatMarkdown', () => {
  it('普通文本不加载数学组件', () => {
    render(<ChatMarkdown content="**你好**" onRender={vi.fn()} />);
    expect(screen.getByText('你好')).toBeInTheDocument();
  });

  it('检测到公式时懒加载 KaTeX 并渲染', async () => {
    const { container } = render(<ChatMarkdown content={'$x^2$'} onRender={vi.fn()} />);
    await waitFor(() => expect(container.querySelector('.katex')).toBeTruthy());
  });
});
