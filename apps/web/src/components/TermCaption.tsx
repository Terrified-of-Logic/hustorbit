import { currentTerm } from '@/app/store';

export function TermCaption() {
  const term = currentTerm();
  const year = Number(term.slice(0, 4));
  return <p className="mt-1 text-sm text-ink-2">{year} — {year + 1} 学年 · {term.endsWith('1') ? '秋' : '春'}季学期</p>;
}
