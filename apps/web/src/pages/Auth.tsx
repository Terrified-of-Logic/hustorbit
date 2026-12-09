import { useState, type FormEvent } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router';
import { describeError } from '@/app/api';
import { useApp } from '@/app/store';
import { BrandPanel } from '@/components/BrandPanel';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

type Mode = 'login' | 'register';

export function AuthPage() {
  const { account, authenticate } = useApp();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<Mode>('login');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (account) return <Navigate to="/app" replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await authenticate(mode, nickname.trim(), password);
      navigate('/app', { replace: true });
    } catch (cause) {
      setError(describeError(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="grid min-h-screen bg-paper lg:grid-cols-[1fr_1.1fr]"
    >
      <BrandPanel />
      <div className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-20">
        <div className="mx-auto w-full max-w-sm">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="mb-10 lg:hidden"
          >
            <Logo />
          </motion.div>
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            className="border-t border-line-strong pt-6"
          >
            <div className="meta-zh">{mode === 'login' ? '登录' : '注册'}</div>
            <h1 className="h2 mt-2">{mode === 'login' ? '欢迎回来' : '创建账号'}</h1>
            <p className="body-text mt-2 text-ink-2">只需昵称和密码，冰岩账号在登录后单独连接</p>
          </motion.div>

          <motion.div
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="mt-8"
          >
            <Tabs
              value={mode}
              onValueChange={(value) => {
                setMode(value as Mode);
                setError(null);
              }}
            >
              <TabsList className="w-full bg-paper-2">
                <TabsTrigger value="login" className="data-[state=active]:bg-ink data-[state=active]:text-paper">
                  登录
                </TabsTrigger>
                <TabsTrigger value="register" className="data-[state=active]:bg-ink data-[state=active]:text-paper">
                  注册
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </motion.div>

          <motion.form
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="mt-6 space-y-5"
            onSubmit={submit}
          >
            <div className="space-y-1.5">
              <Label htmlFor="nickname">昵称</Label>
              <Input id="nickname" className="h-11" value={nickname} autoComplete="username" onChange={(event) => setNickname(event.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">密码</Label>
              <Input
                id="password"
                className="h-11"
                type="password"
                value={password}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            {error ? <p role="alert" className="text-sm text-destructive-ink">{error}</p> : null}
            <Button type="submit" className="h-11 w-full" disabled={busy}>
              {busy ? '正在连接…' : mode === 'login' ? '登录' : '注册并进入'}
            </Button>
          </motion.form>

          <motion.div
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.18, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="mt-6"
          >
            <Link to="/" className="flex items-center gap-1.5 text-[14px] leading-[24px] text-ink-2 transition-colors hover:text-ink">
              <ArrowLeft className="size-3.5" />
              回到主页介绍
            </Link>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
