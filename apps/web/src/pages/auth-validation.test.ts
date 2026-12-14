import { describe, expect, it } from 'vitest';
import { credentialErrors } from './auth-validation';

describe('credentialErrors', () => {
  it('登录只要求填写非空，注册才检查账号密码约束', () => {
    expect(credentialErrors('login', '', '')).toEqual({ nickname: '请输入昵称', password: '请输入密码' });
    expect(credentialErrors('login', 'a', '1')).toEqual({});
    expect(credentialErrors('register', 'a', '1')).toEqual({
      nickname: '昵称须为 2–20 个字符',
      password: '密码至少需要 6 个字符',
    });
  });

  it('保留原提示文案和字节长度限制', () => {
    expect(credentialErrors('register', '林同学', '123456')).toEqual({});
    expect(credentialErrors('register', ' 林同学 ', '123456')).toEqual({});
    expect(credentialErrors('register', '林同学', '12345')).toEqual({ password: '密码至少需要 6 个字符' });
    expect(credentialErrors('register', '林同学', 'a'.repeat(73))).toEqual({ password: '密码不能超过 72 字节，请缩短后重试' });
    expect(credentialErrors('register', '林'.repeat(21), '123456')).toEqual({ nickname: '昵称须为 2–20 个字符' });
  });
});
