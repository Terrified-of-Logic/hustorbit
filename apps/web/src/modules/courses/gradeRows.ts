import type { CourseRecord } from '@hustorbit/rules';
import type { ManualCourseInput } from '@/app/store';

export interface GradeRow {
  course: CourseRecord;
  input: ManualCourseInput;
  blocked: string;
}

export function normalize(value = '') {
  return value.normalize('NFKC').trim().toLowerCase();
}

export function scoreOf(text: string) {
  const value = text.trim();
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)) return null;
  const score = Number(value);
  return score <= 100 ? score : null;
}

function unsupported(course: CourseRecord, original: CourseRecord) {
  if (course.assumed) return '培养方案推断，请先在编辑器核对学期';
  if (course.gradeLabel) return '等级成绩请在编辑器修改';
  if (!course.gradeId && (course.score != null || (course.status === 'completed' && course.source === 'manual'))) return '缺少成绩记录标识';
  if (!course.gradeId && !course.syncedId && !course.id.startsWith('manual-')) return '缺少课程标识';
  if (!course.term) return '请先在编辑器核对学期';
  if (!(course.credits > 0) || course.creditStatus === 'candidate' || course.creditStatus === 'missing') return '请先确认学分';
  if (original.categoryKnown === false || !original.category) return '请先在编辑器确认类别';
  return '';
}

// Curriculum matching enriches the display and policy calculation, but must not
// rewrite an existing grade's metadata (or a manual course's own code/credits).
export function gradeRows(matched: CourseRecord[], originals: CourseRecord[]): GradeRow[] {
  const raw = new Map(originals.map((course) => [course.id, course]));
  const identities = new Set<string>();
  const collisions = new Set<string>();
  function identity(course: CourseRecord) {
    return course.syncedId && !course.gradeId ? JSON.stringify([course.syncedId, course.term]) : course.id;
  }
  for (const course of matched) {
    const key = identity(course);
    if (identities.has(key)) collisions.add(key);
    identities.add(key);
  }
  return matched.map((course) => {
    const original = course.source === 'manual' ? raw.get(course.id) ?? course : course;
    const input: ManualCourseInput = {
      courseId: course.syncedId || (!course.gradeId && course.id.startsWith('manual-') ? course.id : undefined),
      name: original.name, term: original.term, courseCode: original.code, credits: original.credits,
      category: original.category, instructor: original.instructor, gradedOn: original.gradedOn,
      retake: original.retake, gradeLabel: '', score: original.score,
    };
    return { course, input, blocked: collisions.has(identity(course)) ? '同学期课程标识重复' : unsupported(course, original) };
  });
}

export interface GradeDraft {
  text: string;
  base: string;
  name: string;
  error?: string;
}

export function snapshot(row: GradeRow) {
  return JSON.stringify([row.course.gradeId, row.course.status, row.input]);
}

export const SCORE_ERROR = '请填写 0–100 的百分制成绩';

export function previewPaste(text: string, rows: GradeRow[], drafts: Map<string, GradeDraft>) {
  const byKey = new Map<string, GradeRow[]>();
  for (const row of rows) {
    for (const key of new Set([row.course.name, row.course.code, row.input.courseCode || ''].map(normalize))) {
      if (!key) continue;
      const matches = byKey.get(key);
      if (matches) matches.push(row);
      else byKey.set(key, [row]);
    }
  }
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  const lines = text.split(/\r\n?|\n/).flatMap((line, index) => {
    if (!line.trim() && !line.includes('\t')) return [];
    const fields = line.split('\t');
    const key = fields[0].trim();
    const value = fields[1]?.trim() ?? '';
    const matches = byKey.get(normalize(key));
    const row = matches?.length === 1 ? matches[0] : undefined;
    if (row) {
      if (seen.has(row.course.id)) duplicates.add(row.course.id);
      seen.add(row.course.id);
    }
    const score = scoreOf(value);
    const reason = fields.length !== 2 ? '需要两列，用制表符分隔'
      : !key ? '缺少课程名或代码' : !matches ? '未找到课程' : !row ? '匹配多门课程，请用唯一名称或代码'
      : row.blocked || (drafts.has(row.course.id) ? '已有未保存的修改，请先处理草稿'
        : score === null ? SCORE_ERROR : row.course.score === score ? '与原成绩相同' : '');
    return [{ line: index + 1, key, value, row, reason }];
  });
  for (const line of lines) {
    if (line.row && duplicates.has(line.row.course.id)) line.reason = '同一课程重复出现，请只保留一行';
  }
  return lines;
}
