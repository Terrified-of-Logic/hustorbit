import { Link } from 'react-router';

/** A quiet companion panel leaves the form as the main task. */
export function BrandPanel() {
  return <aside className="auth-help">
    <h2>一份画像，连接你的大学生活</h2>
    <Link to="/competitions" className="panel-link mt-4">无需登录，先浏览公开比赛 →</Link>
  </aside>;
}
