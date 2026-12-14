import { memo, useLayoutEffect } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import './ChatMarkdown.css';
import { chatMarkdownComponents } from './ChatMarkdownParts';

function ChatMarkdownPlain({ content, onRender }: { content: string; onRender: () => void }) {
  useLayoutEffect(onRender, [content, onRender]);

  return (
    <div className="chat-markdown">
      <Markdown skipHtml components={chatMarkdownComponents} remarkPlugins={[remarkGfm]}>
        {content}
      </Markdown>
    </div>
  );
}

export default memo(ChatMarkdownPlain);
