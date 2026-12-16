import { Plus, Trash2 } from 'lucide-react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { levels, Options } from './shared';

// Validate only the fields the form reads. Preserve extra data (awards, recognition clauses,
// etc.) when switching between the visual editor and JSON; the server checks publication rules.
const optionalText = z.string().optional();
const sourceSchema = z.looseObject({
  id: z.string(), title: z.string(), publisher: z.string(), url: z.string(), published_on: optionalText,
});
const windowSchema = z.looseObject({
  id: z.string(), stage: z.string(), scope: z.string(), entry: z.boolean(), verification: z.string(), source_id: z.string(),
  opens_at: optionalText, closes_at: optionalText, registration_url: optionalText, registration_note: optionalText,
  deadline_note: optionalText, track_id: optionalText, kind: optionalText,
});
export const editionSchema = z.looseObject({
  competition_id: z.string(), edition_id: z.string(), name: z.string(), edition: z.string(), level: z.string(), team_mode: z.string(),
  verified_on: z.string(), publication_status: z.string(), category: optionalText, description: optionalText, eligibility: optionalText,
  event_start: optionalText, event_end: optionalText, organizers: z.array(z.string()).nullish(), topics: z.array(z.string()).nullish(),
  aliases: z.array(z.string()).nullish(), tracks: z.array(z.looseObject({ id: z.string(), name: z.string() })).nullish(),
  sources: z.array(sourceSchema).min(1), windows: z.array(windowSchema).nullish(),
});
type Source = z.infer<typeof sourceSchema>;
type Window = z.infer<typeof windowSchema>;
export type Edition = z.infer<typeof editionSchema>;
const modes = { individual: '个人', team: '组队', either: '个人或组队', unknown: '待确认' };
const source = (id: string): Source => ({ id, title: '', publisher: '', url: '' });
const slug = '[a-z0-9]+(-[a-z0-9]+)*';
const slugHint = '使用小写英文字母、数字和连字符';

export function newEdition(): Edition {
  return {
    schema_version: 1, competition_id: '', edition_id: '', name: '', edition: '', level: 'national', team_mode: 'unknown',
    publication_status: 'published', verified_on: '', description: '', eligibility: '', organizers: [], topics: [], aliases: [],
    tracks: [], sources: [source('official')], windows: [],
  };
}

function nextID(items: { id: string }[], prefix: string) {
  let n = items.length + 1;
  while (items.some(item => item.id === `${prefix}-${n}`)) n++;
  return `${prefix}-${n}`;
}

export function CompetitionFields({ value, locked, onChange }: { value: Edition; locked: boolean; onChange: (value: Edition) => void }) {
  const set = (change: Partial<Edition>) => onChange({ ...value, ...change });
  const sources = value.sources ?? [];
  const windows = value.windows ?? [];
  const updateSource = (i: number, patch: Partial<Source>) => set({ sources: sources.map((item, index) => index === i ? { ...item, ...patch } : item) });
  const updateWindow = (i: number, patch: Partial<Window>) => set({ windows: windows.map((item, index) => index === i ? { ...item, ...patch } : item) });
  const removeSource = (id: string) => set({
    sources: sources.filter(item => item.id !== id),
    windows: windows.map(item => item.source_id === id ? { ...item, source_id: '' } : item),
  });
  const addWindow = () => set({ windows: [...windows, {
    id: nextID(windows, 'entry'), stage: '报名', scope: value.level, entry: true, verification: 'unconfirmed', source_id: sources[0]?.id ?? '',
  }] });
  return <div className="admin-fields">
    <h3>基本信息</h3>
    <div className="admin-field-grid">
      <Label>比赛名称 *<Input required value={value.name} onChange={e => set({ name: e.target.value })} /></Label>
      <Label>届次 *<Input required placeholder="例：2026 年第 12 届" value={value.edition} onChange={e => set({ edition: e.target.value })} /></Label>
      <Label>比赛 ID *<Input required pattern={slug} title={slugHint} readOnly={locked} placeholder="例：math-modeling" value={value.competition_id} onChange={e => set({ competition_id: e.target.value })} /></Label>
      <Label>届次 ID *<Input required pattern={slug} title={slugHint} readOnly={locked} placeholder="例：math-modeling-2026" value={value.edition_id} onChange={e => set({ edition_id: e.target.value })} /></Label>
      <Label>比赛级别<select value={value.level} onChange={e => set({ level: e.target.value })}><Options values={levels} /></select></Label>
      <Label>参赛方式<select value={value.team_mode} onChange={e => set({ team_mode: e.target.value })}><Options values={modes} /></select></Label>
      <Label>核实日期 *<Input required type="date" value={value.verified_on} onChange={e => set({ verified_on: e.target.value })} /></Label>
      <Label>发布后状态<select value={value.publication_status === 'cancelled' ? 'cancelled' : 'published'} onChange={e => set({ publication_status: e.target.value })}>
        <option value="published">正常举办</option><option value="cancelled">比赛已取消</option>
      </select></Label>
      <Label>比赛类别<Input value={value.category ?? ''} onChange={e => set({ category: e.target.value })} /></Label>
      <Label>主办单位<Input placeholder="多个单位用顿号分隔" value={(value.organizers ?? []).join('、')} onChange={e => set({ organizers: e.target.value ? e.target.value.split('、') : [] })} /></Label>
      <Label>比赛别名<Input placeholder="多个别名用顿号分隔" value={(value.aliases ?? []).join('、')} onChange={e => set({ aliases: e.target.value ? e.target.value.split('、') : [] })} /></Label>
      <Label>主题标签<Input placeholder="多个标签用顿号分隔" value={(value.topics ?? []).join('、')} onChange={e => set({ topics: e.target.value ? e.target.value.split('、') : [] })} /></Label>
      <Label>比赛开始<Input type="date" value={value.event_start ?? ''} onChange={e => set({ event_start: e.target.value })} /></Label>
      <Label>比赛结束<Input type="date" min={value.event_start} value={value.event_end ?? ''} onChange={e => set({ event_end: e.target.value })} /></Label>
      <Label>比赛介绍<Textarea rows={3} value={value.description ?? ''} onChange={e => set({ description: e.target.value })} /></Label>
      <Label>报名条件<Textarea rows={3} value={value.eligibility ?? ''} onChange={e => set({ eligibility: e.target.value })} /></Label>
    </div>
    <h3>官方来源<Button type="button" size="sm" variant="outline" onClick={() => set({ sources: [...sources, source(nextID(sources, 'source'))] })}><Plus />添加来源</Button></h3>
    {sources.map((item, i) => <div key={item.id} className="admin-field-grid">
      <Label>公告标题 *<Input required value={item.title} onChange={e => updateSource(i, { title: e.target.value })} /></Label>
      <Label>发布单位 *<Input required value={item.publisher} onChange={e => updateSource(i, { publisher: e.target.value })} /></Label>
      <Label>来源网址 *<Input required type="url" placeholder="https://" value={item.url} onChange={e => updateSource(i, { url: e.target.value })} /></Label>
      <Label>发布日期<Input type="date" max={value.verified_on} value={item.published_on ?? ''} onChange={e => updateSource(i, { published_on: e.target.value })} /></Label>
      {sources.length > 1 && <Button className="justify-self-start" type="button" size="sm" variant="ghost" onClick={() => removeSource(item.id)}><Trash2 />移除来源 {item.id}</Button>}
    </div>)}
    <h3>报名与赛程<Button type="button" size="sm" variant="outline" onClick={addWindow}><Plus />添加节点</Button></h3>
    {!windows.length && <p>暂无节点。报名时间尚未公布时可留空。</p>}
    {windows.map((item, i) => <div key={item.id} className="admin-field-grid">
      <Label>节点名称 *<Input required value={item.stage} onChange={e => updateWindow(i, { stage: e.target.value })} /></Label>
      <Label>覆盖范围<select value={item.scope} onChange={e => updateWindow(i, { scope: e.target.value })}><Options values={{ ...levels, regional: '区域' }} /></select></Label>
      <Label>节点类型<select value={item.kind ?? ''} onChange={e => updateWindow(i, { kind: e.target.value })}>
        <option value="">未指定</option><Options values={{ internal_registration: '校内报名', team_deadline: '组队截止', submission: '作品提交', event: '比赛日程' }} />
      </select></Label>
      <Label>适用赛道<select value={item.track_id ?? ''} onChange={e => updateWindow(i, { track_id: e.target.value })}>
        <option value="">不限赛道</option>{value.tracks?.map(track => <option key={track.id} value={track.id}>{track.name}</option>)}
      </select></Label>
      <Label>开始时间<Input placeholder="YYYY-MM-DD 或带时区的时间" value={item.opens_at ?? ''} onChange={e => updateWindow(i, { opens_at: e.target.value })} /></Label>
      <Label>截止时间<Input placeholder="例：2026-12-30T17:00:00+08:00" value={item.closes_at ?? ''} onChange={e => updateWindow(i, { closes_at: e.target.value })} /></Label>
      <Label>报名网址<Input type="url" value={item.registration_url ?? ''} onChange={e => updateWindow(i, { registration_url: e.target.value })} /></Label>
      <Label>截止说明<Input value={item.deadline_note ?? ''} onChange={e => updateWindow(i, { deadline_note: e.target.value })} /></Label>
      <Label>引用来源 *<select required value={item.source_id} onChange={e => updateWindow(i, { source_id: e.target.value })}>
        <option value="">请选择来源</option>{sources.map(s => <option key={s.id} value={s.id}>{s.title || s.id}</option>)}
      </select></Label>
      <Label>核实状态<select value={item.verification} onChange={e => updateWindow(i, { verification: e.target.value })}>
        <Options values={{ verified: '已核实', unconfirmed: '待核实', conflict: '存在冲突' }} />
      </select></Label>
      <Label>报名说明<Textarea rows={2} value={item.registration_note ?? ''} onChange={e => updateWindow(i, { registration_note: e.target.value })} /></Label>
      <Label className="flex items-center gap-2"><input type="checkbox" checked={item.entry} onChange={e => updateWindow(i, { entry: e.target.checked })} />作为报名入口</Label>
      <Button type="button" className="justify-self-end" variant="ghost" size="sm" onClick={() => set({ windows: windows.filter((_, n) => n !== i) })}><Trash2 />移除节点</Button>
    </div>)}
  </div>;
}
