import { Link } from 'react-router';
import { COLLEGES } from '@hustorbit/data';
import { competitionStatus, weightedScore } from '@hustorbit/rules';
import { matchCurriculum, policyRecords, useAcademicCatalog } from '@/app/academic-data';
import { useBingyan, useData, useProfile, useSettings } from '@/app/store';

/**
 * 首页顶带：身份一行 + 三个数字一行。
 * 之前是 182px 高的身份块加 132px 轨道图，每页都付这笔开销，数字还和下面的卡片重复；
 * 现在只在首页出现，压成一条，轨道图留给落地页。
 */
export function ProfileBand() {
  const { profile, record } = useProfile();
  const { policy, published, curriculum, assigned, modules, precision } = useAcademicCatalog();
  const { competitions, today } = useData();
  const { courses } = useBingyan();
  const { target } = useSettings();
  if (!profile) return null;

  const college = COLLEGES.find((item) => item.id === profile.college)?.name ?? profile.college;
  const open = competitions.filter((competition) => {
    const status = competitionStatus(competition, today);
    return status === 'open' || status === 'closing';
  }).length;
  const inProgress = courses.filter((course) => course.status === 'in_progress').length;
  const weighted = weightedScore(policyRecords(matchCurriculum(courses, curriculum, assigned, modules), published, record?.enrollmentYear), policy).weighted;
  const gap = weighted === null ? null : target - weighted;

  const stats = [
    { to: '/app/competitions', label: '比赛', value: `${open} 场可报名`, color: 'var(--competition)' },
    { to: '/app/courses', label: '课程', value: `${inProgress} 门在修`, color: 'var(--course)' },
    {
      to: '/app/academic',
      label: '学业',
      value: gap === null ? `目标 ${target}` : `目标 ${target} · ${gap > 0 ? '差' : gap < 0 ? '超出' : '达标'}${gap ? ` ${Math.abs(gap).toFixed(precision)}` : ''}`,
      color: 'var(--academic)',
    },
  ];

  return (
    <section className="border-b border-line bg-card">
      <div className="mx-auto flex w-full max-w-[1480px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 lg:px-6">
        <p className="min-w-0 text-[14px] leading-[24px]">
          {college} · {profile.grade} · {profile.interests.length ? profile.interests.join('、') : '未选兴趣'}
        </p>
        <ul className="flex flex-wrap items-center gap-x-5 gap-y-1">
          {stats.map((stat) => (
            <li key={stat.label}>
              <Link to={stat.to} className="flex items-center gap-2 text-[14px] leading-[24px] hover:underline">
                <span aria-hidden className="size-2" style={{ backgroundColor: stat.color }} />
                <span className="text-ink-2">{stat.label}</span>
                <span className="font-medium tabular">{stat.value}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link to="/app/account" className="meta-zh ml-auto underline decoration-line-strong underline-offset-4 hover:text-ink">
          修改画像
        </Link>
      </div>
    </section>
  );
}
