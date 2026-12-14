import { useState, type CSSProperties } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router';
import { ApiError, describeError } from '@/app/api';
import { useApp } from '@/app/store';
import { useReturnPath } from '@/app/return-path';
import { BrandPanel } from '@/components/BrandPanel';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { credentialErrors, type AuthMode } from './auth-validation';

type Credentials = { mode: AuthMode; nickname: string; password: string };

const credentialsResolver: Resolver<Credentials> = (values) => {
  const errors = credentialErrors(values.mode, values.nickname.trim(), values.password);
  if (!errors.nickname && !errors.password) return { values, errors: {} };
  return {
    values: {},
    errors: {
      ...(errors.nickname ? { nickname: { type: 'custom', message: errors.nickname } } : {}),
      ...(errors.password ? { password: { type: 'custom', message: errors.password } } : {}),
    },
  };
};

export function AuthPage() {
  const { account, authenticate } = useApp();
  const navigate = useNavigate();
  const returnTo = useReturnPath();
  const [mode, setMode] = useState<AuthMode>('login');
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const { register, handleSubmit, setValue, setFocus, setError: setFieldError, clearErrors, formState: { errors } } = useForm<Credentials>({
    defaultValues: { mode: 'login', nickname: '', password: '' },
    resolver: credentialsResolver,
  });

  if (account) return <Navigate to={returnTo} replace />;

  const submit = handleSubmit(async (values) => {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      await authenticate(values.mode, values.nickname.trim(), values.password);
      navigate(returnTo, { replace: true });
    } catch (cause) {
      if (cause instanceof ApiError) {
        const serverErrors = {
          nickname: cause.code === 'NICKNAME_TAKEN' ? cause.message : cause.fields.nickname,
          password: cause.fields.password,
        };
        if (serverErrors.nickname || serverErrors.password) {
          let focus: 'nickname' | 'password' | null = null;
          if (serverErrors.nickname) {
            setFieldError('nickname', { type: 'server', message: serverErrors.nickname });
            focus = 'nickname';
          }
          if (serverErrors.password) {
            setFieldError('password', { type: 'server', message: serverErrors.password });
            focus ??= 'password';
          }
          if (focus) setFocus(focus);
          return;
        }
        if (cause.fields.body) {
          setError(cause.fields.body);
          return;
        }
      }
      setError(describeError(cause));
    } finally {
      setBusy(false);
    }
  });

  return (
    <div className="fade-rise canvas-grain grid min-h-dvh bg-paper lg:grid-cols-[1fr_1.1fr]" style={{ '--fade-rise': '6px' } as CSSProperties}>
      <BrandPanel
        logoTo="/"
        magnetic
        heading={(
          <>
            华中科技大学
            <br />
            学业规划平台
          </>
        )}
      />
      <div className="site-canvas surface-warm flex flex-col justify-center overflow-hidden px-6 py-4 sm:px-12 sm:py-10 lg:px-20">
        <div aria-hidden="true" className="auth-art" />
        <div className="relative z-10 mx-auto w-full max-w-sm">
          <div className="fade-rise mb-5 sm:mb-10 lg:hidden" style={{ '--fade-rise': '6px' } as CSSProperties}>
            <Link to="/" aria-label="回到首页" className="inline-flex">
              <Logo />
            </Link>
          </div>
          <div className="fade-rise border-t border-line-strong pt-4 sm:pt-6" style={{ '--fade-delay': '60ms' } as CSSProperties}>
            <h1 className="h2">{mode === 'login' ? '欢迎回来' : '创建账号'}</h1>
          </div>

          <div className="fade-rise mt-5 sm:mt-8" style={{ '--fade-delay': '120ms' } as CSSProperties}>
            <Tabs
              value={mode}
              onValueChange={(value) => {
                const next = value as AuthMode;
                setMode(next);
                setValue('mode', next);
                setShowPassword(false);
                clearErrors();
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
          </div>

          <form
            className="fade-rise mt-4 space-y-4 sm:mt-6 sm:space-y-5"
            style={{ '--fade-delay': '180ms' } as CSSProperties}
            onSubmit={submit}
          >
            <div className="space-y-1.5">
              <Label htmlFor="nickname">昵称</Label>
              <Input id="nickname" className="h-11" autoComplete="username"
                aria-invalid={Boolean(errors.nickname)}
                aria-describedby={errors.nickname ? 'nickname-error' : mode === 'register' ? 'nickname-hint' : undefined}
                {...register('nickname', { onChange: () => { clearErrors('nickname'); setError(null); } })} />
              {errors.nickname ? <p id="nickname-error" role="alert" className="text-sm text-destructive">{errors.nickname.message}</p>
                : mode === 'register' ? <p id="nickname-hint" className="text-xs text-muted-foreground">2–20 个字符</p> : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">密码</Label>
              <div className="relative">
                <Input
                  id="password"
                  className="h-11 pr-12"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? 'password-error' : mode === 'register' ? 'password-hint' : undefined}
                  {...register('password', { onChange: () => { clearErrors('password'); setError(null); } })}
                />
                <Button type="button" size="icon-lg" variant="ghost" className="absolute top-0 right-0"
                  aria-label={showPassword ? '隐藏密码' : '显示密码'} onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? <EyeOff /> : <Eye />}
                </Button>
              </div>
              {errors.password ? <p id="password-error" role="alert" className="text-sm text-destructive">{errors.password.message}</p>
                : mode === 'register' ? <p id="password-hint" className="text-xs text-muted-foreground">至少 6 个字符，最多 72 字节</p> : null}
            </div>
            {error ? <p role="alert" className="text-sm text-destructive-ink">{error}</p> : null}
            <Button type="submit" className="h-11 w-full" disabled={busy}>
              {busy ? '正在连接…' : mode === 'login' ? '登录' : '注册'}
            </Button>
          </form>

          <div className="fade-rise mt-2 sm:mt-6" style={{ '--fade-delay': '240ms', '--fade-rise': '0px' } as CSSProperties}>
            <Link to="/" className="inline-flex min-h-11 items-center gap-1.5 text-[14px] leading-[24px] text-ink-2 transition-colors hover:text-ink">
              <ArrowLeft className="size-3.5" />
              回到首页
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
