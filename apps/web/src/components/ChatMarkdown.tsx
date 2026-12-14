import { lazy, memo, Suspense, useMemo } from 'react';
import ChatMarkdownPlain from './ChatMarkdownPlain';

const ChatMarkdownMath = lazy(() => import('./ChatMarkdownMath'));

const HAS_MATH = /\$\$[\s\S]+?\$\$|\$[^\s$][^$\n]*?\$|\\\(|\\\[/;

function ChatMarkdown({ content, onRender }: { content: string; onRender: () => void }) {
  const math = useMemo(() => HAS_MATH.test(content), [content]);
  if (!math) return <ChatMarkdownPlain content={content} onRender={onRender} />;

  return (
    <Suspense fallback={<ChatMarkdownPlain content={content} onRender={onRender} />}>
      <ChatMarkdownMath content={content} onRender={onRender} />
    </Suspense>
  );
}

export default memo(ChatMarkdown);
