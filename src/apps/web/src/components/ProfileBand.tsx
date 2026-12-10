import { BookOpen, GraduationCap, Trophy } from 'lucide-react';
import { Link } from 'react-router';
import { COLLEGES } from '@hustorbit/data';
import { competitionStatus, curriculumProgress, weightedScore } from '@hustorbit/rules';
import { curriculumRecords, matchCurriculum, policyRecords, useAcademicCatalog } from '@/app/academic-data';
import { useBingyan, useData, useProfile, useSettings } from '@/app/store';

/** 首页与学业页共用课程匹配、培养方案及加权口径。 */
export function ProfileBand() {
  const { profile, record } = useProfile();
  const { policy, published, curriculum, assigned, modules, precision, details, policies } = useAcademicCatalog();
  const { competitions, today, loading: competitionsLoading, error: competitionsError } = useData();
  const { courses, grades, draftCourses, feed } = useBingyan();
  const { target } = useSettings();
  if (!profile) return null;

  const college = COLLEGES.find((item) => item.id === profile.college)?.name ?? profile.college;
  const open = competitions.filter((competition) => ['open', 'closing'].includes(competitionStatus(competition, today))).length;
  const current = courses.filter((course) => course.status === 'in_progress').length;
  const matched = matchCurriculum(courses, curriculum, assigned, modules);
  const weighted = weightedScore(policyRecords(matched, published, record?.enrollmentYear), policy).weighted;
  const progress = curriculumProgress(curriculum, curriculumRecords(matched, curriculum));
  const pending = grades.loading || draftCourses.loading || feed.loading || details.loading || policies.loading;
  const failed = Boolean(grades.error || draftCourses.error || feed.error || details.error || policies.error);
  const gap = weighted === null ? null : target - weighted;

  return <div className="orbit-overview">
    <section className="orbit-welcome" aria-labelledby="orbit-welcome-title">
      <div className="orbit-welcome-copy">
        <p className="orbit-eyebrow">YOUR ACADEMIC ORBIT</p>
        <h1 id="orbit-welcome-title">让每一步，都靠近目标。</h1>
        <p className="orbit-welcome-description">比赛、课程与学业规划，在同一条轨道上。</p>
        <div className="orbit-identity"><span>{college} · {profile.grade}</span></div>
      </div>
      <div className="orbit-emblem" aria-hidden="true"><span className="orbit-emblem-ring" /><span className="orbit-emblem-core" /><span className="orbit-emblem-dot orbit-emblem-dot-one" /><span className="orbit-emblem-dot orbit-emblem-dot-two" /></div>
    </section>
    <div className="orbit-metrics" aria-label="个人学业概览" aria-busy={pending}>
      <Link to="/app/academic" className="orbit-metric">
        <div className="orbit-metric-label"><span>当前加权</span><GraduationCap size={17} aria-hidden="true" /></div>
        <div className="orbit-metric-value">{pending ? '…' : failed || weighted === null ? '—' : weighted.toFixed(precision)}</div>
        <p>{pending ? '正在核对课程与口径' : failed ? '数据读取异常，请前往学业页重试' : gap === null ? '录入成绩后查看加权' : gap > 0 ? `距目标 ${target} 还差 ${gap.toFixed(precision)} 分` : `已${gap === 0 ? '达到' : '超过'}目标 ${target}`}</p>
      </Link>
      <Link to="/app/academic" className="orbit-metric">
        <div className="orbit-metric-label"><span>培养方案进度</span><BookOpen size={17} aria-hidden="true" /></div>
        <div className="orbit-metric-value">{pending ? '…' : !details.data || failed ? '—' : progress.earned}<small>{!pending && !failed && details.data ? ` / ${progress.required} 学分` : '学分'}</small></div>
        <p>{pending ? '正在匹配培养方案' : failed ? '数据读取异常，请前往学业页重试' : details.data ? `在修 ${progress.inProgress} 学分 · 完成 ${progress.percent.toFixed(1)}%` : '选择适用方案后查看进度'}</p>
      </Link>
      <Link to="/app/competitions" className="orbit-metric">
        <div className="orbit-metric-label"><span>可报名比赛</span><Trophy size={17} aria-hidden="true" /></div>
        <div className="orbit-metric-value">{competitionsLoading ? '…' : competitionsError ? '—' : open}<small>场</small></div>
        <p>{competitionsError ? '比赛目录读取异常，点击重试' : `${current} 门课程在修 · 合理安排备赛时间`}</p>
      </Link>
    </div>
  </div>;
}
