import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { ApiError, describeError } from '@/app/api';
import type { components } from '@/app/api-schema';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export type Schema = components['schemas'];
export const kinds = { competitions: '比赛管理', curricula: '培养方案', policies: '推免口径' };
export type Kind = keyof typeof kinds;
export const sections = { overview: '数据概览', users: '用户管理', ...kinds, leads: '学生线索', audit: '操作日志' };
export type Section = keyof typeof sections;
export const roles = { student: '学生', operator: '运营人员', admin: '管理员' };
export const levels: Record<string, string> = { campus: '校级', provincial: '省级', national: '国家级', international: '国际级' };
export const states: Record<string, string> = {
  draft: '草稿', pending_review: '待审核', approved: '待发布', published: '已发布', cancelled: '已取消', expired: '已下线', withdrawn: '已下线', unverified: '未核实',
};
export const actions: Record<string, string> = {
  draft: '保存草稿', submit: '提交审核', approve: '通过审核', reopen: '退回草稿', publish: '发布内容', expire: '下线内容',
  rollback: '回滚版本', review: '处理线索', disable: '停用账号', enable: '启用账号',
  role_student: '设为学生', role_operator: '设为运营人员', role_admin: '设为管理员',
};

export function adminError(cause: unknown) {
  if (cause instanceof ApiError) return Object.values(cause.fields).find(Boolean) ?? cause.message;
  return describeError(cause);
}

export function ResourceState({ resource }: { resource: { loading: boolean; error?: string; reload: () => void } }) {
  if (resource.error) return <div role="alert" className="admin-empty">{resource.error} <Button size="sm" variant="outline" onClick={resource.reload}>重试</Button></div>;
  return resource.loading ? <p role="status" className="admin-empty">正在加载…</p> : null;
}

export function SearchBox({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return <div className="admin-search"><Search aria-hidden size={17} />
    <Input type="search" aria-label={label} placeholder={label} maxLength={100} value={value} onChange={event => onChange(event.target.value)} />
  </div>;
}

export function Options({ values }: { values: Record<string, string> }) {
  return Object.entries(values).map(([value, label]) => <option key={value} value={value}>{label}</option>);
}

export function Pager({ page, size, total, onChange }: { page: number; size: number; total: number; onChange: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / size));
  return <div className="admin-pager">
    <span>共 {total.toLocaleString()} 条</span>
    <Button variant="outline" size="icon-sm" aria-label="上一页" disabled={page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft /></Button>
    <span>{page} / {pages}</span>
    <Button variant="outline" size="icon-sm" aria-label="下一页" disabled={page >= pages} onClick={() => onChange(page + 1)}><ChevronRight /></Button>
  </div>;
}
