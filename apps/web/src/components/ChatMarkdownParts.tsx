import type { Components } from 'react-markdown';

export const chatMarkdownComponents: Components = {
  a: ({ href, children }) => href
    ? <a href={href} target="_blank" rel="noreferrer">{children}</a>
    : <>{children}</>,
  // Loading an assistant-provided image would contact its host before the user opens it.
  img: ({ src, alt }) => src
    ? <a href={src} target="_blank" rel="noreferrer">{alt || '查看图片'}</a>
    : <>{alt}</>,
  table: ({ children }) => <div className="chat-markdown-table"><table>{children}</table></div>,
};
