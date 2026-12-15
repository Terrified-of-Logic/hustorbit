import { useState, type ReactNode } from 'react';
import { Bookmark, ChevronDown, ChevronRight, GraduationCap, Minus, Pencil, Plus, SlidersHorizontal, Target } from 'lucide-react';
import { Link } from 'react-router';
import type { CourseRecord, RequiredAverage, WeightedResult } from '@hustorbit/rules';
import { PageTitle } from '@/components/common';
import { SubNav } from '@/components/SubNav';
import { TermCaption } from '@/components/TermCaption';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { score } from '@/lib/format';
import './mobile.css';

export function StudySheet({ open, onClose, title, children }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode;
}) {
  return <Sheet open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
    <SheetContent side="bottom" aria-describedby={undefined} className="study-sheet">
      <SheetHeader className="p-0 pr-10"><SheetTitle className="text-lg font-semibold">{title}</SheetTitle></SheetHeader>
      {children}
    </SheetContent>
  </Sheet>;
}

export function AcademicHeader({ settings }: { settings?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <header className="titled-subnav-header">
    {settings ? <div className="flex w-full items-center justify-between">
      <div><h1 className="text-3xl font-bold">学业</h1><TermCaption /></div>
      <button type="button" aria-label="学业设置" className="study-primary size-11" onClick={() => setOpen(true)}>
        <SlidersHorizontal className="size-6" strokeWidth={1.7} />
      </button>
      <StudySheet title="学业设置" open={open} onClose={() => setOpen(false)}>{settings}</StudySheet>
    </div> : <PageTitle accent="academic" icon={<GraduationCap />}>学业</PageTitle>}
    <SubNav group="academic" />
  </header>;
}

function ScoreEditor({ title, value, onChange, onClose, goal = false }: {
  title: string; value: number; onChange: (value: number) => void; onClose: () => void; goal?: boolean;
}) {
  const [input, setInput] = useState(String(value));
  const min = goal ? 60 : 0;
  const step = goal ? 0.1 : 1;
  const number = Number(input);
  const valid = input !== '' && number >= min && number <= 100;
  const next = (delta: number) => setInput(String(Number(Math.min(100, Math.max(min, (valid ? number : value) + delta)).toFixed(2))));
  return <StudySheet open title={title} onClose={onClose}>
    <form className="grid gap-4" onSubmit={(event) => {
      event.preventDefault();
      if (valid) { onChange(number); onClose(); }
    }}>
      <div className="flex items-center justify-center gap-3">
        <button type="button" aria-label="减少" className="study-step" onClick={() => next(-step)}><Minus /></button>
        <input aria-label={title} className="study-number" type="number" inputMode="decimal" value={input} min={min} max={100}
          step={goal ? step : 'any'} required onFocus={(event) => event.target.select()} onChange={(event) => setInput(event.target.value)} />
        <button type="button" aria-label="增加" className="study-step" onClick={() => next(step)}><Plus /></button>
      </div>
      <input aria-label={title} type="range" min={min} max={100} step={step} value={valid ? number : value}
        className="h-10 w-full accent-academic" onChange={(event) => setInput(event.target.value)} />
      <button className="study-primary" type="submit" disabled={!valid}>确定</button>
    </form>
  </StudySheet>;
}

export function TargetButton({ target, onTarget, label = '目标加权' }: {
  target: number; onTarget: (value: number) => void; label?: string;
}) {
  const [editing, setEditing] = useState(false);
  return <>
    <button type="button" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-academic-ink"
      aria-label={`调整目标加权，当前 ${target.toFixed(1)}`} onClick={() => setEditing(true)}>
      {label ? `${label} ${target.toFixed(1)}` : <span className="study-value">{target.toFixed(1)}</span>} <Pencil aria-hidden className="size-3.5" />
    </button>
    {editing ? <ScoreEditor title="调整目标加权" goal value={target} onChange={onTarget} onClose={() => setEditing(false)} /> : null}
  </>;
}

function Gap({ weighted, target }: { weighted: number | null; target: number }) {
  if (weighted === null) return null;
  const diff = Number((weighted - target).toFixed(2));
  return <span className={diff < 0 ? 'text-warning-ink' : 'text-success-ink'}>
    {diff === 0 ? '已达标' : `${diff < 0 ? '还差' : '高出'} ${Math.abs(diff).toFixed(2)} 分`}
  </span>;
}

function Requirement({ required }: { required: RequiredAverage }) {
  if (required.average === null) return '加权计算规则';
  if (!required.feasible) return '本学期满分仍未达标';
  if (required.average <= 0) return '已修成绩足以达标';
  return <span>本学期加权需达到 <strong className="text-lg">{score(required.average, 2)}</strong> 分</span>;
}

type AnalysisModel = {
  weighted: WeightedResult; projected: WeightedResult; required: RequiredAverage; precision: number;
  adjustable: CourseRecord[]; expected: Record<string, number>; uncounted: CourseRecord[];
};

export function MobileAnalysis({ model, hasGrades, target, onTarget, onExpected, onSave, onSaved, onRules, count, message }: {
  model: AnalysisModel; hasGrades: boolean; target: number; onTarget: (value: number) => void;
  onExpected: (course: CourseRecord, value: number) => void;
  onSave: () => void; onSaved: () => void; onRules: () => void; count: number; message: string;
}) {
  const [editing, setEditing] = useState<string>();
  const { weighted, projected, required, precision, adjustable, expected } = model;
  const course = adjustable.find((item) => item.id === editing);
  return <section className="tabular-nums">
    <div className="study-hero">
      <svg className="study-orbit" viewBox="0 0 150 134" aria-hidden="true" fill="none">
        <circle cx="85" cy="65" r="51" stroke="currentColor" strokeWidth=".8" opacity=".24" />
        <circle cx="85" cy="65" r="34" fill="currentColor" opacity=".17" />
        <circle cx="49" cy="30" r="10" fill="var(--course)" opacity=".72" />
        <circle cx="122" cy="101" r="12.5" fill="var(--warning)" opacity=".72" />
        <g transform="rotate(-32 85 65)">
          <ellipse cx="85" cy="65" rx="82" ry="20" stroke="currentColor" opacity=".54" />
          <circle cx="20" cy="77" r="5" fill="currentColor" opacity=".85" />
        </g>
      </svg>
      {weighted.weighted === null ? <>
        <h2 className="text-ink-2">目标加权</h2>
        <TargetButton target={target} onTarget={onTarget} label="" />
        <div><Link className="inline-flex min-h-11 items-center" to={hasGrades ? '/app/courses/completed' : '/app/courses/completed?add=new'}>
          {hasGrades ? '暂无计入加权的成绩' : '录入成绩'} <ChevronRight className="size-4" />
        </Link></div>
      </> : <>
        <h2 className="text-ink-2">当前加权</h2>
        <p className="study-value">{score(weighted.weighted, precision)}</p>
        <div className="study-comparison">
          <TargetButton target={target} onTarget={onTarget} label="目标" />
          <Gap weighted={weighted.weighted} target={target} />
        </div>
      </>}
      <button type="button" className="study-requirement" onClick={onRules}>
        <Target className="size-4.5 shrink-0" /><Requirement required={required} /><ChevronRight className="ml-auto size-4 shrink-0" />
      </button>
    </div>
    <div className="brief-heading" id="scenarios">
      <h2>本学期推演</h2>
      <button type="button" onClick={onSaved}><Bookmark /> 已保存{count ? ` ${count}` : ''}<ChevronRight /></button>
    </div>
    {message ? <p role="status" className="py-1 text-sm text-academic-ink">{message}</p> : null}
    {adjustable.length ? <>
      <ul className="study-list" aria-label="课程预期分">
        {adjustable.map((item) => <li key={item.id}>
          <button type="button" className="study-row w-full text-left" onClick={() => setEditing(item.id)}
            aria-label={`${item.name} 预期分 ${expected[item.id]}`}>
            <span className="course-summary min-w-0"><span className="block font-medium">{item.name}</span>
              <span className="block text-sm text-ink-2">{item.credits} 学分</span></span>
            <span className="study-grade">{expected[item.id]} <ChevronDown className="size-4 text-ink-2" /></span>
          </button>
        </li>)}
      </ul>
      <div className="study-forecast">
        <div aria-live="polite" className="min-w-0 text-sm text-ink-2">预计累计加权
          <p className="flex flex-wrap items-baseline gap-x-2"><b className="text-2xl font-semibold text-academic-ink">{score(projected.weighted, precision)}</b>
            <Gap weighted={projected.weighted} target={target} /></p>
        </div>
        <button type="button" className="study-primary shrink-0 px-4" onClick={onSave}>保存推演</button>
      </div>
    </> : <div className="study-row text-ink-2">
      {model.uncounted.length ? '暂无可推演课程' : '暂无在修课程'}<Link to="/app/courses" className="text-academic-ink">查看课程 ›</Link>
    </div>}
    {course ? <ScoreEditor title={`${course.name} · 预期分`} value={expected[course.id]}
      onChange={(value) => onExpected(course, value)} onClose={() => setEditing(undefined)} /> : null}
  </section>;
}
