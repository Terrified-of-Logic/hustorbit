interface TermDates { startDate?: string; endDate?: string; weeks: number }

// Calendar-day arithmetic avoids UTC parsing shifts and daylight-saving hour differences.
function calendarDay(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.getTime() / 86400000;
}

export function teachingWeek(term: TermDates, now: Date) {
  const start = calendarDay(term.startDate ?? '');
  if (start === null || !Number.isInteger(term.weeks) || term.weeks < 1 || !Number.isFinite(now.getTime())) return null;
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
  const startWeekday = new Date(start * 86400000).getUTCDay();
  const monday = start - (startWeekday + 6) % 7;
  const end = calendarDay(term.endDate ?? '') ?? monday + term.weeks * 7 - 1;
  if (end < start) return null;
  const rawWeek = Math.floor((today - monday) / 7) + 1;
  return {
    week: Math.max(1, Math.min(term.weeks, rawWeek)),
    phase: today < start ? 'before' as const : today > end || rawWeek > term.weeks ? 'after' as const : 'active' as const,
  };
}
