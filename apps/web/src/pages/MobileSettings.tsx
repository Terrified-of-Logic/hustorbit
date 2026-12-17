import { useCallback, type ReactNode } from 'react';
import {
  ArrowLeft, BookOpen, ChevronRight, Link2, LogOut, Shield, SlidersHorizontal,
  Sparkles, User, type LucideIcon,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useCandidates } from '@/app/ai-candidates';
import { useApp, useProfile } from '@/app/store';
import { InstallApp } from '@/components/InstallApp';

export const settingsTitles = {
  profile: '个人资料',
  connect: '账号连接',
  courses: '课程设置',
  preferences: '星伴偏好',
  ai: 'AI 授权',
  data: '数据与隐私',
};

export type SettingsSection = keyof typeof settingsTitles;

export interface SettingsGroupItem {
  id: SettingsSection;
  label: string;
  icon: LucideIcon;
}

/** 桌面侧栏与移动端总览共用的分组，避免两个设置入口各起一套名字。 */
export const settingsGroups: Array<{ title: string; sections: SettingsGroupItem[] }> = [
  {
    title: '账号与资料',
    sections: [
      { id: 'profile', label: settingsTitles.profile, icon: User },
      { id: 'connect', label: settingsTitles.connect, icon: Link2 },
    ],
  },
  {
    title: '使用偏好',
    sections: [
      { id: 'courses', label: settingsTitles.courses, icon: BookOpen },
      { id: 'preferences', label: settingsTitles.preferences, icon: Sparkles },
      { id: 'ai', label: settingsTitles.ai, icon: Shield },
    ],
  },
  {
    title: '应用与隐私',
    sections: [
      { id: 'data', label: settingsTitles.data, icon: SlidersHorizontal },
    ],
  },
];

export function MobileSettingsHeader({ section }: { section?: SettingsSection }) {
  const { state, key } = useLocation();
  const navigate = useNavigate();
  const focusHeading = useCallback((heading: HTMLHeadingElement | null) => {
    heading?.focus({ preventScroll: true });
  }, []);

  function goBack() {
    if (section ? state?.fromSettings === true : state?.fromWorkspace === true) {
      navigate(-1);
    } else {
      navigate(section ? '/app/account' : '/app/home', { replace: true });
    }
  }

  return (
    <header className="settings-header">
      <button type="button" className="settings-back control-focus" onClick={goBack}
        aria-label={section ? '返回设置' : '返回工作区'}>
        <ArrowLeft aria-hidden="true" />
      </button>
      <h1 key={key} ref={focusHeading} tabIndex={-1}>{section ? settingsTitles[section] : '设置'}</h1>
    </header>
  );
}

function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return <section className="settings-group">
    <h2>{title}</h2>
    <div className="settings-group-rows">{children}</div>
  </section>;
}

function SettingsLink({ to, label, icon: Icon, summary }: {
  to: string; label: string; icon: LucideIcon; summary?: string;
}) {
  return <Link to={to} state={{ fromSettings: true }} className="settings-row control-focus">
    <Icon aria-hidden="true" className="settings-row-icon" />
    <span className="settings-row-label">{label}</span>
    {summary && <span className="settings-row-summary">{summary}</span>}
    <ChevronRight aria-hidden="true" className="settings-row-arrow" />
  </Link>;
}

export function MobileSettingsOverview() {
  const { account, roles, logout } = useApp();
  const { record } = useProfile();
  const { items, clarifications } = useCandidates();
  const navigate = useNavigate();
  const pending = items?.length ?? 0;
  const missing = clarifications.length;
  let preferenceSummary: string | undefined;
  if (pending && missing) preferenceSummary = `${pending + missing} 项待处理`;
  else if (missing) preferenceSummary = `${missing} 项需补充`;
  else if (pending) preferenceSummary = `${pending} 项待确认`;

  const yearLabel = [record?.grade, record?.targetCohort && `${record.targetCohort} 届`].filter(Boolean).join(' · ');
  const summaries: Partial<Record<SettingsSection, string>> = {
    profile: '学院、专业',
    connect: '冰岩',
    preferences: preferenceSummary,
  };

  return (
    <div className="settings-overview">
      <div className="settings-identity">
        <span className="settings-avatar"><User aria-hidden="true" /></span>
        <div className="min-w-0">
          <p className="settings-nickname">{account?.nickname}</p>
          {yearLabel && <p className="settings-year">{yearLabel}</p>}
        </div>
      </div>

      {settingsGroups.map((group) => (
        <SettingsGroup key={group.title} title={group.title}>
          {group.sections.map(({ id, label, icon }) => (
            <SettingsLink key={id} to={`/app/account/${id}`} label={label} icon={icon} summary={summaries[id]} />
          ))}
          {group.title === '应用与隐私' ? <>
            <InstallApp settingsRow />
            {(roles.includes('operator') || roles.includes('admin')) && (
              <SettingsLink to="/app/admin" label="运营后台" icon={SlidersHorizontal} />
            )}
          </> : null}
        </SettingsGroup>
      ))}

      <button type="button" className="settings-row settings-logout control-focus" onClick={() => {
        logout();
        navigate('/', { replace: true });
      }}>
        <LogOut aria-hidden="true" className="settings-row-icon" />
        <span className="settings-row-label">退出登录</span>
      </button>
    </div>
  );
}
