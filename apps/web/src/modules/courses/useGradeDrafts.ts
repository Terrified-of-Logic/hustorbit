import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { describeError } from '@/app/api';
import { useApp } from '@/app/store';
import { SCORE_ERROR, scoreOf, snapshot, type GradeDraft, type GradeRow } from './gradeRows';

// BrowserRouter may unmount the page without unloading the window. Keep edits
// in this tab only, never in the shared course data or another account's view.
const pending = new Map<string, Map<string, GradeDraft>>();

export function useGradeDrafts(accountId: string, rows: GradeRow[], ready: boolean) {
  const { saveGrade } = useApp();
  const [drafts, setDrafts] = useState(() => pending.get(accountId) ?? new Map<string, GradeDraft>());
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [retryId, setRetryId] = useState<string>();
  useEffect(() => {
    if (ready && retryId && !saving) {
      document.getElementById(`grade-${retryId}`)?.focus();
      setRetryId(undefined);
    }
  }, [ready, retryId, saving]);
  const active = useRef(false);
  const byId = useMemo(() => new Map(rows.map((row) => [row.course.id, row])), [rows]);
  const latest = useRef(byId);
  useLayoutEffect(() => {
    active.current = true;
    latest.current = byId;
    return () => { active.current = false; };
  }, [byId]);

  useEffect(() => {
    if (!drafts.size) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [drafts.size]);

  const changes = new Map<string, number>();
  const errors = new Map<string, string>();
  for (const [id, draft] of drafts) {
    const row = byId.get(id);
    const score = scoreOf(draft.text);
    if (!row || row.blocked || snapshot(row) !== draft.base) {
      if (ready) errors.set(id, '课程记录已变更，请撤销后重新核对');
    } else if (score === null) errors.set(id, SCORE_ERROR);
    else if (score !== row.course.score) changes.set(id, score);
  }

  function commit(next: Map<string, GradeDraft>) {
    if (next.size) pending.set(accountId, next);
    else pending.delete(accountId);
    setDrafts(next);
    setMessage('');
  }

  function stage(items: { row: GradeRow; value: string }[]) {
    const next = new Map(drafts);
    for (const { row, value } of items) {
      const { id, name, score } = row.course;
      if (row.blocked) continue;
      if (value === (score == null ? '' : String(score))) next.delete(id);
      else next.set(id, { text: value, name, base: next.get(id)?.base ?? snapshot(row) });
    }
    commit(next);
  }

  function discard(id?: string) {
    const next = id ? new Map(drafts) : new Map<string, GradeDraft>();
    if (id) next.delete(id);
    commit(next);
  }

  async function save() {
    if (!ready || saving || !drafts.size) return;
    if (errors.size) {
      setMessage('请先修正有误的草稿');
      document.getElementById(`grade-${errors.keys().next().value}`)?.focus();
      return;
    }
    setSaving(true);
    setMessage('');
    const remaining = new Map(drafts);
    for (const id of remaining.keys()) if (!changes.has(id)) remaining.delete(id);
    let saved = 0;
    for (const [id, score] of changes) {
      if (!active.current) return;
      const row = latest.current.get(id);
      const draft = drafts.get(id)!;
      if (!row || row.blocked || snapshot(row) !== draft.base) continue;
      try {
        await saveGrade({ ...row.input, score }, row.course.gradeId);
        remaining.delete(id);
        saved++;
      } catch (cause) {
        remaining.set(id, { ...draft, error: describeError(cause) });
      }
      // Preserve partial progress if the route or account changes mid-batch.
      if (!active.current) {
        if (pending.get(accountId) === drafts) pending.set(accountId, remaining);
        return;
      }
    }
    commit(remaining);
    setRetryId(remaining.keys().next().value);
    setSaving(false);
    setMessage(`${saved ? `已保存 ${saved} 门成绩` : changes.size ? '保存失败' : '成绩没有变化'}${remaining.size ? ` · ${remaining.size} 门未保存，已保留草稿` : ''}`);
  }

  return { drafts, errors, changes, saving, message, stage, discard, save };
}
