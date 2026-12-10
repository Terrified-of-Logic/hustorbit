import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useNavigate } from 'react-router';
import { describeError } from '@/app/api';
import { useApp, useProfile } from '@/app/store';
import { BrandPanel } from '@/components/BrandPanel';
import { Logo } from '@/components/Logo';
import { ProfileFields, profileDraft, profileDraftComplete, toProfile } from '@/components/ProfileFields';
import { Button } from '@/components/ui/button';

export function OnboardingPage() {
  const { record, busy, saveProfile } = useProfile();
  const { logout, consent } = useApp();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [draft, setDraft] = useState(() => profileDraft(record));
  const [error, setError] = useState<string | null>(null);

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="grid min-h-screen bg-paper lg:grid-cols-[1fr_1.1fr]"
    >
      <BrandPanel />
      <div className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-20">
        <div className="mx-auto w-full max-w-lg">
          <div className="mb-10 lg:hidden">
            <Logo />
          </div>
          <div className="border-t border-line-strong pt-6">
            <div className="meta-zh">填写画像</div>
            <h1 className="h2 mt-2">先填写画像</h1>
            <p className="body-text mt-2 text-ink-2">带 * 的必填。比赛、课程、学业都读这份画像，之后可在账号页修改</p>
            {consent?.extractProfile && consent.autoApplyProfile ? (
              <p className="mt-2 text-sm text-muted-foreground">星伴会在后台整理对话里明确表达的学业偏好。可在个人设置里关闭，也可恢复偏好的上一版本。</p>
            ) : null}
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
            {error ? <p role="alert" className="mt-4 text-sm text-destructive-ink">{error}</p> : null}
            <Button type="submit" disabled={busy || !profileDraftComplete(draft)} className="mt-8 h-11 w-full">
              {busy ? '保存中…' : '进入工作区'}
            </Button>
            {/* 之前这一页没有退路：不想填只能手动关页。 */}
            <Button type="button" variant="ghost" className="mt-2 w-full" onClick={() => { logout(); navigate('/auth', { replace: true }); }}>
              换个账号
            </Button>
          </form>
        </div>
      </div>
    </motion.div>
  );
}
