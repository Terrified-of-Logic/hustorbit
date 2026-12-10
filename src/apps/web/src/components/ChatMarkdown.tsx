import { memo, useLayoutEffect } from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math-extended';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import './ChatMarkdown.css';

const components: Components = {
  a: ({ href, children }) => href
    ? <a href={href} target="_blank" rel="noreferrer">{children}</a>
    : <>{children}</>,
  // Loading an assistant-provided image would contact its host before the user opens it.
  img: ({ src, alt }) => src
    ? <a href={src} target="_blank" rel="noreferrer">{alt || '查看图片'}</a>
    : <>{alt}</>,
  table: ({ children }) => <div className="chat-markdown-table"><table>{children}</table></div>,
};

function ChatMarkdown({ content, onRender }: { content: string; onRender: () => void }) {
  useLayoutEffect(onRender, [content, onRender]);

  return (
    <div className="chat-markdown">
      <Markdown
        skipHtml
        components={components}
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, { trust: false, maxSize: 20, maxExpand: 200 }]]}
      >
        {content}
      </Markdown>
    </div>
  );
}

export default memo(ChatMarkdown);
