import { InstallApp } from '@/components/InstallApp';
import { CurriculumMemberships } from '@/modules/academic/CurriculumChecks';
import { useEffect, useRef, useState } from 'react';
import { LogOut, Settings } from 'lucide-react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { useMobile } from '@/app/use-mobile';
import { describeError, type ProfileInput } from '@/app/api';
import { useBingyan } from '@/app/course-data';
import { useApp, useProfile, useSettings } from '@/app/store';
import { DisclosureSummary, PageHeader, SectionCard } from '@/components/common';
import { FieldSelect } from '@/components/FieldSelect';
import { ProfileAISummary, ProfileExtractionSettings } from '@/components/ProfileExtractionSettings';
import { ProfileFields } from '@/components/ProfileFields';
import { applyProfileServerErrors, focusFirstProfileError, gradeOf, profileDraft, toProfile, useProfileForm } from '@/components/profile-form';
import { BingyanStatus } from '@/components/BingyanStatus';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ScoreControl } from '@/components/ScoreControl';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PersonalData } from './PersonalData';
import { MobileSettingsHeader, MobileSettingsOverview, settingsTitles, type SettingsSection } from './MobileSettings';
import './account-mobile.css';

const REVERT_FIELDS = {
  interests: '兴趣',
  weeklyHours: '每周投入',
  teamPreference: '组队偏好',
  improveCourses: '想提升的课程',
  recommendationIntent: '推免意向',
  target: '目标加权',
} as const;

type Tab = 'profile' | 'connect' | 'courses' | 'ai' | 'data';

const SECTION_BY_HASH: Partial<Record<string, SettingsSection>> = {
  '#edit-profile': 'profile',
  '#ai-profile': 'preferences',
  '#course-memberships': 'courses',
};

function desktopTab(section: SettingsSection | undefined): Tab {
  return section === 'preferences' ? 'ai' : section ?? 'profile';
}

export function AccountPage() {
  const { account, logout, consent, setAIConsent, revertPreference, personalization, setPersonalization } = useApp();
  const { record, busy, saveProfile } = useProfile();
  const { target } = useSettings();
  const { status, keyMasked, connect, disconnect, bindingPending } = useBingyan();
  const navigate = useNavigate();
  const { pathname, hash } = useLocation();

  const { section: sectionParam } = useParams();
  const mobile = useMobile();
  const validSection = sectionParam && Object.hasOwn(settingsTitles, sectionParam) ? sectionParam as SettingsSection : undefined;
  const section = validSection ?? SECTION_BY_HASH[hash];
  const linkedTab = desktopTab(section);
  const locationId = `${pathname}${hash}`;
  const [selection, setSelection] = useState<{ locationId: string; tab: Tab }>();
  const tab = selection?.locationId === locationId ? selection.tab : linkedTab;
  const { form, baseline, resetTo } = useProfileForm(record);
  const { handleSubmit, watch, formState: { isDirty } } = form;
  const values = watch();
  const formRef = useRef<HTMLFormElement>(null);
  const [targetDraft, setTargetDraft] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [targetError, setTargetError] = useState<string | null>(null);
  const [key, setKey] = useState('');
  const [revertField, setRevertField] = useState<string>('interests');
  const [revertMessage, setRevertMessage] = useState('');
  const [consentError, setConsentError] = useState('');
  const [consentBusy, setConsentBusy] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);

  useEffect(() => {
    if (mobile && hash) {
      window.scrollTo(0, 0);
    } else if (hash && tab === linkedTab) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
    }
  }, [mobile, hash, tab, linkedTab]);

  // 资料表单只在没有未保存修改时跟随 record（保存、取消、外部更新）；有修改时保留用户输入，
  // 基线由 React Hook Form 的 defaultValues 保持，提交时按基线算变更字段。
  useEffect(() => {
    if (isDirty) return;
    resetTo(profileDraft(record));
  }, [record, isDirty, resetTo]);

  useEffect(() => {
    if (isDirty) setSaved(false);
  }, [isDirty]);

  const submitProfile = handleSubmit(async (submitted) => {
    if (busy || !isDirty) return;
    setProfileError(null);
    setSaved(false);
    try {
      const initial = toProfile(baseline.current);
      const next = toProfile(submitted);
      const changed = Object.entries(next).filter(([key, value]) =>
        JSON.stringify(initial[key as keyof typeof initial]) !== JSON.stringify(value));
      if (changed.length) {
        const savedRecord = await saveProfile(Object.fromEntries(changed) as Partial<ProfileInput>);
        resetTo(savedRecord ? profileDraft(savedRecord) : submitted);
      } else {
        resetTo(profileDraft(record));
      }
      setSaved(true);
    } catch (cause) {
      if (applyProfileServerErrors(form, cause, formRef.current)) return;
      setProfileError(describeError(cause));
    }
  }, (errors) => {
    focusFirstProfileError(formRef.current, errors);
  });

  const cancelProfile = () => {
    resetTo(profileDraft(record));
    setProfileError(null);
    setSaved(false);
  };

  const accountGrade = isDirty ? gradeOf(values.enrollmentYear) || '—' : record?.grade;
  const accountCohort = (isDirty ? values.targetCohort : record?.targetCohort) || '—';

  const profilePanel = (<>
    {!mobile && <div className="min-w-0 space-y-4">
      <SectionCard title="账号">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            <div><dt className="meta-zh">昵称</dt><dd>{account?.nickname}</dd></div>
            <div><dt className="meta-zh">年级与届别</dt><dd>{accountGrade} {accountCohort} 届</dd></div>
          </dl>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              logout();
              navigate('/');
            }}
          >
            <LogOut className="size-3.5" />
            退出登录
          </Button>
        </div>
      </SectionCard>

      <ProfileAISummary />
    </div>}
    <div id="edit-profile" className="min-w-0 scroll-mt-20 lg:col-start-2 lg:row-span-2 lg:row-start-1"><SectionCard title="个人资料" headerClassName="max-lg:hidden">
      <form id="account-profile" ref={formRef} noValidate className="space-y-4" onSubmit={submitProfile}>
        <ProfileFields form={form} />
        <div className="settings-profile-actions flex flex-wrap items-center gap-2 border-t border-line pt-4" data-active={isDirty || saved}>
          <Button type="submit" disabled={busy || !isDirty}>{busy ? '保存中…' : mobile ? '保存修改' : '保存资料'}</Button>
          {isDirty ? <Button type="button" variant="outline" disabled={busy} onClick={cancelProfile}>取消</Button> : null}
          {profileError ? <p role="alert" className="text-sm text-destructive">{profileError}</p>
            : saved ? <p role="status" className="text-sm text-muted-foreground">已保存</p>
              : isDirty ? <p className="text-sm text-muted-foreground">有未保存的修改</p> : null}
        </div>
      </form>
      {record ? <details className="mt-4 space-y-2 border-t border-line pt-4">
        <DisclosureSummary>恢复上一个偏好值</DisclosureSummary>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <FieldSelect className="w-auto min-w-40" label="要恢复的偏好" value={revertField}
            onChange={(next) => { setRevertField(next); setRevertMessage(''); }}
            options={Object.entries(REVERT_FIELDS).map(([value, label]) => ({ value, label }))} />
          <Button size="sm" variant="outline" disabled={busy || isDirty || targetDraft !== null} onClick={async () => {
            setRevertMessage('');
            try { await revertPreference(revertField); setRevertMessage('已恢复上一个值'); }
            catch (cause) { setRevertMessage(describeError(cause)); }
          }}>恢复</Button>
          {revertMessage ? <p role="status" className="text-sm">{revertMessage}</p> : null}
        </div>
      </details> : null}
    </SectionCard></div>
    <SectionCard className="lg:col-start-1 lg:row-start-2" title="目标加权">
      <div className="space-y-3">
        <ScoreControl label="目标加权" min={60} max={100} step={0.5} value={targetDraft ?? target} onChange={setTargetDraft} />
        {targetDraft !== null ? <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => { setTargetDraft(null); setTargetError(null); }}>取消</Button>
          <Button size="sm" disabled={busy} onClick={async () => {
            setTargetError(null);
            try { await saveProfile({ target: targetDraft }); setTargetDraft(null); }
            catch (cause) { setTargetError(describeError(cause)); }
          }}>保存目标</Button>
        </div> : null}
        {targetError ? <p role="alert" className="text-sm text-destructive">{targetError}</p> : null}
      </div>
    </SectionCard>
  </>);

  const connectPanel = (
    <SectionCard title="冰岩连接">
      <div className="space-y-3">
        <BingyanStatus status={status} keyMasked={keyMasked} pending={bindingPending} onDisconnect={async () => {
          setKeyError(null);
          try { await disconnect(); } catch (cause) { setKeyError(describeError(cause)); }
        }} />
        {status !== 'connected' ? (
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-[1_1_14rem] space-y-1.5">
              <Label htmlFor="bingyan-key">冰岩 Key</Label>
              <Input
                id="bingyan-key"
                type="password"
                value={key}
                aria-describedby={keyError ? 'bingyan-key-error' : undefined}
                placeholder="在 open.bingyan.net/keys 申请"
                onChange={(event) => setKey(event.target.value)}
              />
            </div>
            <Button
              disabled={bindingPending}
              onClick={async () => {
                setKeyError(null);
                try { await connect(key); setKey(''); }
                catch (cause) { setKeyError(describeError(cause)); }
              }}
            >
              连接
            </Button>
          </div>
        ) : null}
        {keyError ? <p id="bingyan-key-error" role="alert" className="text-sm text-destructive">{keyError}</p> : null}
      </div>
    </SectionCard>
  );

  const coursesPanel = <div id="course-memberships" className="scroll-mt-20"><CurriculumMemberships /></div>;
  const aiPanel = (
    <SectionCard title="AI 上下文授权" description="选择可用于回答的个人数据">
      <ul className="divide-y divide-line-strong">
        <li className="flex items-center justify-between gap-4 py-4 first:pt-0">
          <Label htmlFor="personalization-enabled" className="text-base">个性化推荐与 AI 上下文</Label>
          <Switch id="personalization-enabled" checked={personalization} disabled={consentBusy} onCheckedChange={async (value) => {
            setConsentBusy(true);
            setConsentError('');
            try { await setPersonalization(value); }
            catch (cause) { setConsentError(describeError(cause)); }
            finally { setConsentBusy(false); }
          }} />
        </li>
        {([['shareProfile', '画像摘要'], ['shareCourses', '课程摘要'], ['shareGrades', '成绩摘要'], ['shareSchedule', '课表摘要']] as const).map(([field, label]) => (
          <li key={field} className="flex items-center justify-between gap-4 py-4">
            <Label htmlFor={field} className="text-base">{label}</Label>
            <Switch id={field} checked={consent?.[field] ?? false} disabled={!consent || consentBusy} onCheckedChange={async (value) => {
              setConsentBusy(true);
              setConsentError('');
              try { await setAIConsent({ [field]: value }); }
              catch (cause) { setConsentError(describeError(cause)); }
              finally { setConsentBusy(false); }
            }} />
          </li>
        ))}
        {consentError ? <li role="alert" className="py-3 text-sm text-destructive">{consentError}</li> : null}
      </ul>
    </SectionCard>
  );
  const preferenceSettings = <ProfileExtractionSettings hasUnsavedEdits={isDirty || targetDraft !== null} />;

  if (sectionParam && !validSection) return <Navigate to="/app/account" replace />;

  if (mobile) {
    const panels = {
      profile: profilePanel,
      connect: connectPanel,
      courses: coursesPanel,
      preferences: <><ProfileAISummary appliedOnly />{preferenceSettings}</>,
      ai: aiPanel,
      data: <PersonalData />,
    };
    return (
      <div className="mobile-settings">
        <MobileSettingsHeader section={section} />
        {section ? <div key={section} className="settings-detail">{panels[section]}</div> : <MobileSettingsOverview />}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="个人设置" actions={<InstallApp />} accent="brown" icon={<Settings />} />
      <Tabs value={tab} onValueChange={(value) => setSelection({ locationId, tab: value as Tab })}>
        <TabsList>
          <TabsTrigger value="profile">资料</TabsTrigger>
          <TabsTrigger value="connect">连接</TabsTrigger>
          <TabsTrigger value="courses">课程</TabsTrigger>
          <TabsTrigger value="ai">AI</TabsTrigger>
          <TabsTrigger value="data">数据</TabsTrigger>
        </TabsList>
        <TabsContent value="profile" className="workspace-split workspace-split-reverse lg:grid-rows-[auto_1fr]">
          {profilePanel}
        </TabsContent>
        <TabsContent value="connect" className="max-w-3xl">{connectPanel}</TabsContent>
        <TabsContent value="courses" className="max-w-4xl">{coursesPanel}</TabsContent>
        <TabsContent value="ai" className="workspace-split workspace-split-reverse">
          {aiPanel}
          {preferenceSettings}
        </TabsContent>
        <TabsContent value="data" className="max-w-3xl"><PersonalData /></TabsContent>
      </Tabs>
    </div>
  );
}
