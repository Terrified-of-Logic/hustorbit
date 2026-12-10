import { Link } from 'react-router';
import { COLLEGES } from '@hustorbit/data';
import { competitionStatus, weightedScore } from '@hustorbit/rules';
import { matchCurriculum, policyRecords, useAcademicCatalog } from '@/app/academic-data';
import { useBingyan, useData, useProfile, useSettings } from '@/app/store';

const RINGS = [
  { radius: 42, color: 'var(--competition)', shape: 'triangle', angle: -54, label: '比赛' },
  { radius: 54, color: 'var(--course)', shape: 'square', angle: 32, label: '课程' },
  { radius: 64, color: 'var(--academic)', shape: 'circle', angle: 158, label: '学业' },
] as const;

function NodeShape({ shape, color, x, y }: { shape: 'triangle' | 'square' | 'circle'; color: string; x: number; y: number }) {
  if (shape === 'triangle') return <path d={`M${x} ${y - 4.6} L${x + 4.4} ${y + 3.8} L${x - 4.4} ${y + 3.8} Z`} fill={color} />;
  if (shape === 'square') return <rect x={x - 4} y={y - 4} width={8} height={8} fill={color} />;
  return <circle cx={x} cy={y} r={4} fill={color} />;
}

function OrbitDiagram() {
  return (
    <svg width="132" height="132" viewBox="0 0 132 132" aria-hidden="true" className="shrink-0">
      {RINGS.map((ring) => (
        <circle key={ring.radius} cx="66" cy="66" r={ring.radius} fill="none" stroke={ring.color} strokeOpacity="0.28" strokeWidth="1" />
      ))}
      <circle cx="66" cy="66" r="19" fill="var(--paper-2)" stroke="var(--line-strong)" strokeWidth="1" />
      <circle cx="66" cy="66" r="5" fill="var(--ink)" />
      <text x="66" y="88" textAnchor="middle" className="fill-ink-2" style={{ fontFamily: 'var(--font-mono)', fontSize: 9, letterSpacing: '0.08em' }}>
        YOU
      </text>
      {RINGS.map((ring) => {
        const rad = (ring.angle * Math.PI) / 180;
        const x = 66 + Math.cos(rad) * ring.radius;
        const y = 66 + Math.sin(rad) * ring.radius;
        return <NodeShape key={ring.label} shape={ring.shape} color={ring.color} x={x} y={y} />;
      })}
    </svg>
  );
}

/** 工作区顶带：亮底、细线、一个中心三条环；星轨只在这里和截止星座出现。 */
export function ProfileBand() {
  const { profile, record } = useProfile();
  const { policy, published, curriculum, assigned, modules, precision } = useAcademicCatalog();
  const { competitions, today } = useData();
  const { courses } = useBingyan();
  const { target } = useSettings();
  if (!profile) return null;

  const college = COLLEGES.find((item) => item.id === profile.college)?.name ?? profile.college;
  const interests = profile.interests.length ? profile.interests.join('、') : '未选兴趣';
  const open = competitions.filter((competition) => {
    const status = competitionStatus(competition, today);
    return status === 'open' || status === 'closing';
  }).length;
  const inProgress = courses.filter((course) => course.status === 'in_progress').length;
  const weighted = weightedScore(policyRecords(matchCurriculum(courses, curriculum, assigned, modules), published, record?.enrollmentYear), policy).weighted;
  const gap = weighted === null ? null : target - weighted;

  const rows = [
    { label: '比赛', value: `${open} 场可报名`, color: 'var(--competition)' },
    { label: '课程', value: `${inProgress} 门在修`, color: 'var(--course)' },
    {
      label: '学业',
      value: gap === null ? `目标 ${target}` : `目标 ${target} · ${gap > 0 ? '差' : gap < 0 ? '超出' : '达标'}${gap ? ` ${Math.abs(gap).toFixed(precision)}` : ''}`,
      color: 'var(--academic)',
    },
  ];

  return (
    <section className="border-y border-line bg-card">
      <div className="mx-auto flex w-full max-w-[1480px] flex-wrap items-center justify-between gap-x-10 gap-y-5 px-4 py-6 lg:px-6">
        <div className="min-w-0 space-y-2">
          <div className="meta-zh">画像 · 比赛、课程、学业共用一份</div>
          <p className="max-w-[34em] text-[20px] leading-[28px] font-normal">
            {college} · {profile.grade} · {interests}
          </p>
          <Link to="/app/account" className="meta-zh inline-block underline decoration-line-strong underline-offset-4 hover:text-ink">
            修改画像
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <OrbitDiagram />
          <ul className="space-y-2">
            {rows.map((row) => (
              <li key={row.label} className="flex items-center gap-2.5">
                <span aria-hidden className="size-2" style={{ backgroundColor: row.color }} />
                <span className="w-8 text-[12px] leading-[18px] text-ink-2">{row.label}</span>
                <span className="text-[14px] leading-[24px] font-medium tabular">{row.value}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
