import { useState, type FormEvent } from 'react';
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
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <BrandPanel />
      <div className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-20">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-10 lg:hidden">
            <Logo />
          </div>
          <div className="border-t-2 border-ink pt-6">
            <div className="kicker text-muted-foreground">{mode === 'login' ? '登录' : '注册'}</div>
            <h1 className="mt-2 text-3xl font-light tracking-tight">{mode === 'login' ? '欢迎回来' : '创建账号'}</h1>
            <p className="mt-2 text-sm text-muted-foreground">只需昵称和密码，冰岩账号在登录后单独连接</p>
          </div>

          <Tabs
            value={mode}
            onValueChange={(value) => {
              setMode(value as Mode);
              setError(null);
            }}
            className="mt-6"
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

          <form className="mt-6 space-y-4" onSubmit={submit}>
            <div className="space-y-1.5">
              <Label htmlFor="nickname">昵称</Label>
              <Input id="nickname" className="h-10" value={nickname} autoComplete="username" onChange={(event) => setNickname(event.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">密码</Label>
              <Input
                id="password"
                className="h-10"
                type="password"
                value={password}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            <Button type="submit" className="h-10 w-full" disabled={busy}>
              {busy ? '正在连接…' : mode === 'login' ? '登录' : '注册并进入'}
            </Button>
          </form>

          <Link to="/" className="mt-6 flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-ink">
            <ArrowLeft className="size-3.5" />
            回到主页介绍
          </Link>
        </div>
      </div>
    </div>
  );
}
