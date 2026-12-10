import { BookOpen, GraduationCap, Trophy } from 'lucide-react';
import { Link } from 'react-router';

/** A quiet companion panel leaves the form as the main task. */
export function BrandPanel() {
  return <aside className="auth-help">
    <h2>一份画像，连接你的大学生活</h2>
    <p>比赛、课程、学业共用一份画像，每条结论都附来源。</p>
    <ul>
      <li><Trophy aria-hidden="true" />比赛 · 找到适合自己的赛事</li>
      <li><BookOpen aria-hidden="true" />课程 · 理清课程与复习重点</li>
      <li><GraduationCap aria-hidden="true" />学业 · 看清目标与当前差距</li>
    </ul>
    <p>冰岩账号在登录后单独连接，可随时断开。</p>
    <Link to="/competitions" className="panel-link mt-4">无需登录，先浏览公开比赛 →</Link>
  </aside>;
}
