import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useProfile } from '@/app/store';
import { BrandPanel } from '@/components/BrandPanel';
import { Logo } from '@/components/Logo';
import { ProfileFields, toProfile, type ProfileDraft } from '@/components/ProfileFields';
import { Button } from '@/components/ui/button';

export function OnboardingPage() {
  const { profile, saveProfile } = useProfile();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<ProfileDraft>({
    college: profile?.college ?? 'cs',
    // 示例默认给大二：这样已修课程和在修课程都有，QA 能看到学业块的完整状态。
    grade: profile?.grade ?? '大二',
    interests: profile?.interests ?? [],
  });

  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <BrandPanel />
      <div className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-20">
        <div className="mx-auto w-full max-w-lg">
          <div className="mb-10 lg:hidden">
            <Logo />
          </div>
          <div className="border-t-2 border-ink pt-6">
            <div className="kicker text-muted-foreground">第 1 步 · 填写画像</div>
            <h1 className="mt-2 text-3xl font-light tracking-tight">先填写画像</h1>
            <p className="mt-2 text-sm text-muted-foreground">比赛、课程、学业都读这份画像，之后可在账号页修改</p>
          </div>
          <div className="mt-8">
            <ProfileFields value={draft} onChange={setDraft} />
          </div>
          <Button
            className="mt-8 h-10 w-full"
            onClick={() => {
              saveProfile(toProfile(draft));
              navigate('/app');
            }}
          >
            进入工作区
          </Button>
        </div>
      </div>
    </div>
  );
}
