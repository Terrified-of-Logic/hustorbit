import { Link } from 'react-router';
import { weightedScore } from '@hustorbit/rules';
import { matchCurriculum, policyRecords, useAcademicCatalog } from '@/app/academic-data';
import { useApp, useBingyan, useData, useProfile, useSettings } from '@/app/store';
import './personal-orbit.css';

export function PersonalOrbit({ openChat }: { openChat: () => void }) {
  const { account } = useApp();
  const { record } = useProfile();
  const { competitions } = useData();
  const { courses } = useBingyan();
  const { policy, published, curriculum, assigned, modules, precision } = useAcademicCatalog();
  const { target } = useSettings();
  const score = weightedScore(policyRecords(matchCurriculum(courses, curriculum, assigned, modules), published, record?.enrollmentYear), policy).weighted;
  const nodes = [
    { id: 'competition', label: '比赛', to: '/app/competitions', value: `${competitions.filter((item) => item.status === 'open').length} 场可报名` },
    { id: 'course', label: '课程', to: '/app/courses', value: `${courses.filter((item) => item.status === 'in_progress').length} 门在修` },
    { id: 'academic', label: '学业', to: '/app/academic', value: score === null ? `目标 ${target} 分` : `加权 ${score.toFixed(precision)} 分` },
  ];
  return <section className="personal-orbit" aria-label="个人星籍">
    <div className="personal-orbit__identity">
      <h2 className="break-all text-3xl font-medium leading-tight md:text-4xl">{account?.nickname}</h2>
      <p className="text-sm text-ink-2">{[record?.college, record?.major].filter(Boolean).join(' · ')}</p>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div><dt className="text-ink-2">年级与届别</dt><dd>{record?.grade} · {record?.targetCohort} 届</dd></div>
        <div><dt className="text-ink-2">入学年份</dt><dd>{record?.enrollmentYear}</dd></div>
        <div><dt className="text-ink-2">兴趣</dt><dd>{record?.interests.join('、') || '待填写'}</dd></div>
        <div><dt className="text-ink-2">推免意向</dt><dd>{record?.recommendationIntent === undefined ? '待填写' : record.recommendationIntent ? '考虑推免' : '暂不考虑'}</dd></div>
      </dl>
      <a href="#edit-profile" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">修改画像</a>
    </div>
    <nav className="personal-orbit__map" aria-label="个人轨道">
      <div className="personal-orbit__band personal-orbit__band--up" aria-hidden="true" />
      <div className="personal-orbit__band personal-orbit__band--down" aria-hidden="true" />
      <div className="personal-orbit__ring" aria-hidden="true" />
      {nodes.map(({ id, label, to, value }) => <Link className={`personal-orbit__node personal-orbit__node--${id}`} key={id}
        to={to} aria-label={`${label}，${value}`}>
        <span className="personal-orbit__disc" aria-hidden="true" />
        <span className="personal-orbit__caption">{label}<span>{value}</span></span>
      </Link>)}
      <button type="button" className="personal-orbit__ai" onClick={openChat} aria-label="打开星伴对话">
        <span aria-hidden="true" /> 星伴
      </button>
    </nav>
  </section>;
}
