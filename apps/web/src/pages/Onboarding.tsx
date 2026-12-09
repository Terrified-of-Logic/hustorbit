import { useState } from 'react';
import { useNavigate } from 'react-router';
import { describeError } from '@/app/api';
import { useProfile } from '@/app/store';
import { BrandPanel } from '@/components/BrandPanel';
import { Logo } from '@/components/Logo';
import { ProfileFields, profileDraft, toProfile } from '@/components/ProfileFields';
import { Button } from '@/components/ui/button';

export function OnboardingPage() {
  const { record, busy, saveProfile } = useProfile();
  const navigate = useNavigate();
  const [draft, setDraft] = useState(() => profileDraft(record));
  const [error, setError] = useState<string | null>(null);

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
          <form className="mt-8" onSubmit={async (event) => {
            event.preventDefault();
            setError(null);
            try {
              await saveProfile(toProfile(draft));
              navigate('/app', { replace: true });
            } catch (cause) {
              setError(describeError(cause));
            }
          }}>
            <ProfileFields value={draft} onChange={setDraft} />
            {error ? <p role="alert" className="mt-4 text-sm text-destructive">{error}</p> : null}
            <Button type="submit" disabled={busy} className="mt-8 h-10 w-full">
              {busy ? '保存中…' : '进入工作区'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
