import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { useApp } from '@/app/store';
import { Reveal } from '@/components/common';
import { Logo } from '@/components/Logo';
import { StarTrailField, profileArcs } from '@/components/StarTrailField';
import { Button } from '@/components/ui/button';

/* 三张小图都画在克莱因蓝色块上，线条和文字用 currentColor（白色）。 */

function MiniTimeline() {
  const dots = [
    { x: 12, active: false },
    { x: 70, active: false },
    { x: 128, active: false },
    { x: 186, active: true },
  ];
  return (
    <svg viewBox="0 0 240 72" className="h-20 w-full" aria-hidden="true">
      <line x1="12" y1="28" x2="228" y2="28" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" />
      <line x1="12" y1="28" x2="186" y2="28" stroke="currentColor" strokeWidth="2" />
      {dots.map((dot) => (
        <g key={dot.x}>
          <circle cx={dot.x} cy="28" r={dot.active ? 8 : 5} fill={dot.active ? 'currentColor' : 'var(--brand)'} stroke="currentColor" strokeWidth="2" />
          <rect x={dot.x - 16} y="46" width="32" height="6" fill="currentColor" opacity="0.35" />
        </g>
      ))}
      <circle cx="228" cy="28" r="5" fill="currentColor" opacity="0.35" />
    </svg>
  );
}

function MiniBars() {
  const bars = [
    { width: 196, opacity: 1 },
    { width: 130, opacity: 0.65 },
    { width: 76, opacity: 0.4 },
  ];
  return (
    <svg viewBox="0 0 240 72" className="h-20 w-full" aria-hidden="true">
      {bars.map((bar, index) => (
        <g key={bar.width} transform={`translate(0 ${index * 24})`}>
          <rect x="12" y="4" width="10" height="10" fill="currentColor" opacity={bar.opacity} />
          <rect x="30" y="6" width="198" height="6" fill="currentColor" opacity="0.25" />
          <rect x="30" y="6" width={bar.width} height="6" fill="currentColor" opacity={bar.opacity} />
        </g>
      ))}
    </svg>
  );
}

function MiniGauge() {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  return (
    <svg viewBox="0 0 240 72" className="h-20 w-full" aria-hidden="true">
      <g transform="translate(46 36)">
        <circle r={radius} fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="7" />
        <circle
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="7"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - 0.72)}
          transform="rotate(-90)"
        />
        <text textAnchor="middle" dominantBaseline="central" fill="currentColor" fontSize="12" fontWeight="600">
          72%
        </text>
      </g>
      <line x1="104" y1="24" x2="228" y2="24" stroke="currentColor" strokeOpacity="0.3" strokeWidth="4" />
      <line x1="104" y1="24" x2="190" y2="24" stroke="currentColor" strokeWidth="4" />
      <rect x="183" y="17" width="14" height="14" fill="var(--brand)" stroke="currentColor" strokeWidth="3" />
      <rect x="104" y="44" width="56" height="6" fill="currentColor" opacity="0.3" />
      <rect x="168" y="44" width="60" height="6" fill="currentColor" opacity="0.3" />
    </svg>
  );
}

const BLOCKS = [
  {
    title: '比赛',
    question: '这学期还能报名哪些比赛？',
    art: MiniTimeline,
    points: [
      '按适合程度排序，每条都说明为什么是你、为什么是现在',
      '报名起止、要求、级别、往届本校最好成绩',
      '生成备战时间线，勾选进度存下来',
    ],
  },
  {
    title: '课程',
    question: '每门课对总加权拉动多少？',
    art: MiniBars,
    points: ['连接冰岩后列出本学期课表和已修课程', '每门课直达 1037wiki 对应页面', '按学分权重、提分空间、挂科风险排复习优先级'],
  },
  {
    title: '学业',
    question: '离目标还差多少分？',
    art: MiniGauge,
    points: ['培养方案学分构成和完成进度', '加权与目标的差距，公式按学院推免细则', '拖动预期分数，实时看总加权怎么变'],
  },
];

const STEPS = [
  { title: '注册', description: '昵称加密码，不要邮箱，不要学号' },
  { title: '填写画像', description: '学院、年级、兴趣' },
  { title: '看到结论', description: '比赛、课程、学业各一条结论，点开看细节，右侧可以提问' },
];

const FACTS = ['注册只要昵称和密码', '冰岩可随时断开', 'AI 画像提取由你授权'];

/** 未注册用户唯一能看到的页面：产品介绍，不调任何数据。 */
export function LandingPage() {
  const { account } = useApp();
  const reduce = useReducedMotion();
  const entry = account ? '/app' : '/auth';
  const entryLabel = account ? '进入工作区' : '注册后使用';

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between px-6 lg:px-10">
          <Logo />
          <nav className="hidden items-center gap-8 md:flex">
            <a href="#blocks" className="kicker text-muted-foreground transition-colors hover:text-ink">
              功能
            </a>
            <a href="#flow" className="kicker text-muted-foreground transition-colors hover:text-ink">
              怎么用
            </a>
            <a href="#trust" className="kicker text-muted-foreground transition-colors hover:text-ink">
              数据与隐私
            </a>
          </nav>
          <div className="flex items-center gap-2">
            {account ? (
              <Button asChild size="sm">
                <Link to="/app">进入工作区</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/auth">登录</Link>
                </Button>
                <Button asChild size="sm">
                  <Link to="/auth">注册</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden bg-night text-white">
          <StarTrailField variant="night" layout="hero" arcs={profileArcs('night', 'hero')} className="absolute inset-0 h-full w-full translate-x-[12%]" />
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-r from-night via-night/75 to-transparent" />
          <div className="relative mx-auto grid w-full max-w-[1200px] items-center gap-10 px-6 pt-16 pb-12 lg:grid-cols-[160px_1.3fr] lg:px-10 lg:pt-24 lg:pb-16">
            <div className="kicker leading-relaxed text-white/70 lg:self-start lg:pt-3">
              Hustorbit
              <br />
              华中科技大学本科生
              <br />
              大一到大三
            </div>
            <motion.div
              initial={reduce ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-8"
            >
              <h1 className="text-[34px] font-light leading-[1.15] tracking-tight sm:text-[44px] lg:text-[46px] xl:text-[52px]">
                把比赛、课程、学业
                <br />
                放在一起想清楚
              </h1>
              <p className="max-w-[34em] text-base leading-relaxed text-white/85 sm:text-lg">
                填学院、年级、兴趣三项，看到这学期还能报名的比赛、每门课对加权的拉动、离目标还差多少分。
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Button asChild size="lg" className="btn-on-brand h-12 px-6">
                  <Link to={entry}>
                    {entryLabel}
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="btn-ghost-on-brand h-12 px-6">
                  <a href="#blocks">先看功能</a>
                </Button>
              </div>
            </motion.div>
          </div>
          <div className="relative mx-auto w-full max-w-[1200px] px-6 lg:px-10">
            <ul className="grid gap-2 border-t border-white/30 py-5 text-sm text-white/85 sm:grid-cols-3">
              {FACTS.map((fact) => (
                <li key={fact}>{fact}</li>
              ))}
            </ul>
          </div>
        </section>

        <section id="blocks" className="mx-auto w-full max-w-[1200px] px-6 py-20 lg:px-10 lg:py-28">
          <div className="grid gap-12 lg:grid-cols-[200px_1fr]">
            <div className="kicker text-muted-foreground lg:sticky lg:top-24 lg:self-start">比赛、课程、学业各解决什么</div>
            <div className="space-y-20">
              {BLOCKS.map((block, index) => (
                <Reveal key={block.title} delay={index * 0.08}>
                  <article className="grid gap-6 md:grid-cols-[120px_1fr]">
                    <div className="section-number">{String(index + 1).padStart(2, '0')}</div>
                    <div className="space-y-6">
                      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                        <h2 className="text-3xl font-light tracking-tight">{block.title}</h2>
                        <span className="text-lg text-muted-foreground">{block.question}</span>
                      </div>
                      <div className="grid gap-4 md:grid-cols-[1fr_260px]">
                        <ul className="space-y-2">
                          {block.points.map((point) => (
                            <li key={point} className="bg-card px-4 py-3 text-sm">
                              {point}
                            </li>
                          ))}
                        </ul>
                        <div className="flex items-center justify-center bg-night p-5 text-white">
                          <block.art />
                        </div>
                      </div>
                    </div>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="flow" className="bg-card">
          <div className="mx-auto grid w-full max-w-[1200px] gap-12 px-6 py-20 lg:grid-cols-[200px_1fr] lg:px-10 lg:py-24">
            <div className="kicker text-muted-foreground">怎么用</div>
            <div className="space-y-8">
              <h2 className="text-3xl font-light tracking-tight">三步看到结论</h2>
              <div className="grid gap-4 md:grid-cols-3">
                {STEPS.map((step, index) => (
                  <Reveal key={step.title} delay={index * 0.08} className="h-full">
                    <div className="flex h-full flex-col gap-4 bg-paper p-6">
                      <span className="kicker text-brand-deep">{String(index + 1).padStart(2, '0')}</span>
                      <h3 className="text-xl font-light">{step.title}</h3>
                      <p className="text-sm leading-relaxed text-muted-foreground">{step.description}</p>
                    </div>
                  </Reveal>
                ))}
              </div>
              <p className="text-sm text-muted-foreground">注册后填写画像即可使用</p>
            </div>
          </div>
        </section>

        <section id="trust" className="mx-auto grid w-full max-w-[1200px] gap-12 px-6 py-20 lg:grid-cols-[200px_1fr] lg:px-10 lg:py-24">
          <div className="kicker text-muted-foreground">数据与隐私</div>
          <div className="grid gap-10 md:grid-cols-2">
            <div className="space-y-4">
              <h2 className="text-2xl font-light">给谁用</h2>
              <p className="text-sm text-muted-foreground">想把竞赛和学业路径想清楚的本科生</p>
              <ul className="space-y-2 text-sm">
                <li className="bg-card px-4 py-3">大一：不知道有哪些比赛，也不知道从哪查。</li>
                <li className="bg-card px-4 py-3">大二：报了比赛，事后才知道学院不认。</li>
                <li className="bg-card px-4 py-3">大三：算完加权，才发现差的那几分早就补不上。</li>
              </ul>
            </div>
            <div className="space-y-4">
              <h2 className="text-2xl font-light">数据从哪来</h2>
              <p className="text-sm text-muted-foreground">每类数据的更新方式不同，页面上会标出来</p>
              <ul className="space-y-2 text-sm">
                <li className="bg-card px-4 py-3">竞赛：来自各学院通知，页面标注数据截至日期，过期条目置灰保留。</li>
                <li className="bg-card px-4 py-3">课程与课表来自冰岩开放平台，成绩由本人录入。</li>
                <li className="bg-card px-4 py-3">培养方案和推免细则：按学院整理，公式以学院最新细则为准。</li>
              </ul>
              <p className="text-sm font-medium">冰岩可随时断开。开启 AI 画像提取后，建议经你确认才会写入画像。</p>
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden bg-night text-white">
          <StarTrailField variant="night" layout="band" arcs={profileArcs('night', 'band')} className="absolute inset-0 h-full w-full" />
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-r from-night via-night/75 to-transparent" />
          <div className="relative mx-auto grid w-full max-w-[1200px] items-end gap-8 px-6 py-20 lg:grid-cols-[200px_1fr_auto] lg:px-10 lg:py-24">
            <div className="kicker text-white/70">开始</div>
            <div className="space-y-4">
              <h2 className="text-4xl font-light tracking-tight sm:text-5xl">注册后开始</h2>
              <p className="max-w-md text-sm text-white/85">注册后填写画像，查看比赛、课程、学业三部分结论</p>
            </div>
            <Button asChild size="lg" className="btn-on-brand h-12 px-6">
              <Link to={entry}>
                {account ? '进入工作区' : '注册'}
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-6">
        <div className="mx-auto w-full max-w-[1200px] px-6 lg:px-10">
          <p className="kicker text-muted-foreground">Hustorbit · <Link to="/competitions" className="underline">公开竞赛</Link></p>
        </div>
      </footer>
    </div>
  );
}
