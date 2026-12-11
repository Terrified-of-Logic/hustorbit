import { motion, useReducedMotion } from 'framer-motion';
import { KandinskyArt } from '@/components/KandinskyArt';
import { Logo } from '@/components/Logo';

/** 登录左侧的品牌面板：亮纸 + 康定斯基构成，小屏隐藏。 */
export function BrandPanel({ caption }: { caption?: string }) {
  const reduce = useReducedMotion();

  return (
    <div className="canvas-grain relative hidden overflow-hidden border-r border-line bg-paper p-12 lg:flex lg:flex-col lg:justify-between">
      <KandinskyArt className="pointer-events-none absolute -right-28 -bottom-28 w-[620px] opacity-80" />
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10"
      >
        <Logo />
      </motion.div>
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 max-w-md space-y-4"
      >
        <div className="kicker text-brand-deep">HUSTORBIT / ORBIT</div>
        <h2 className="h2">填好画像，结论就出来</h2>
        <p className="body-text text-ink-2">比赛、课程、学业共用一份画像，每条结论都附来源</p>
        <ul className="grid gap-2 border-t border-line-strong pt-4">
          {[
            { label: '比赛', note: '还能报哪些', color: 'var(--competition)' },
            { label: '课程', note: '哪门拉动加权', color: 'var(--course)' },
            { label: '学业', note: '离目标差多少', color: 'var(--academic)' },
          ].map((item) => (
            <li key={item.label} className="flex items-center gap-3">
              <span aria-hidden className="size-2" style={{ backgroundColor: item.color }} />
              <span className="text-[14px] leading-[24px] font-medium">{item.label}</span>
              <span className="meta-zh">{item.note}</span>
            </li>
          ))}
        </ul>
      </motion.div>
      <motion.p
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
        className="meta-zh relative z-10"
      >
        {caption ?? '演示版 · 页面数据均为示例'}
      </motion.p>
    </div>
  );
}
