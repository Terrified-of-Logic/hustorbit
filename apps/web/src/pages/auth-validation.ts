import { z } from 'zod';

export type AuthMode = 'login' | 'register';
export type CredentialField = 'nickname' | 'password';
export type FieldErrors = Partial<Record<CredentialField, string>>;

function credentialsSchema(mode: AuthMode) {
  return z.object({
    nickname: z.string().superRefine((value, ctx) => {
      const trimmed = value.trim();
      if (!trimmed) {
        ctx.addIssue({ code: 'custom', message: '请输入昵称' });
        return;
      }
      if (mode === 'register' && ([...trimmed].length < 2 || [...trimmed].length > 20)) {
        ctx.addIssue({ code: 'custom', message: '昵称须为 2–20 个字符' });
      }
    }),
    password: z.string().superRefine((value, ctx) => {
      if (!value) {
        ctx.addIssue({ code: 'custom', message: '请输入密码' });
        return;
      }
      if (mode !== 'register') return;
      if ([...value].length < 6) {
        ctx.addIssue({ code: 'custom', message: '密码至少需要 6 个字符' });
      } else if (new TextEncoder().encode(value).length > 72) {
        ctx.addIssue({ code: 'custom', message: '密码不能超过 72 字节，请缩短后重试' });
      }
    }),
  });
}

export function credentialErrors(mode: AuthMode, nickname: string, password: string): FieldErrors {
  const result = credentialsSchema(mode).safeParse({ nickname, password });
  if (result.success) return {};
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if ((field === 'nickname' || field === 'password') && !errors[field]) errors[field] = issue.message;
  }
  return errors;
}
