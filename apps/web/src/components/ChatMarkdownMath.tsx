import { memo, useLayoutEffect } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math-extended';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import './ChatMarkdown.css';
import { chatMarkdownComponents } from './ChatMarkdownParts';

function ChatMarkdownMath({ content, onRender }: { content: string; onRender: () => void }) {
  useLayoutEffect(onRender, [content, onRender]);

  return (
    <div className="chat-markdown">
      <Markdown
        skipHtml
        components={chatMarkdownComponents}
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, { trust: false, maxSize: 20, maxExpand: 200 }]]}
      >
        {content}
      </Markdown>
    </div>
  );
}

export default memo(ChatMarkdownMath);
