import { mergeTimeRange } from './merge-time-range.js';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MIDNIGHT = 1440;

export function applyWeeklyTimeRange(week, targets, { start, end }, original = null) {
  const next = { ...week };
  // Remove edited originals before adding spillover from any selected day.
  if (original) {
    for (const day of targets) {
      next[day] = (next[day] ?? []).filter(range => range.start !== original.start || range.end !== original.end);
    }
  }
  for (const day of targets) {
    next[day] = mergeTimeRange(next[day], { start, end: Math.min(end, MIDNIGHT) });
    if (end > MIDNIGHT) {
      const following = DAYS[(DAYS.indexOf(day) + 1) % DAYS.length];
      next[following] = mergeTimeRange(next[following], { start: 0, end: end - MIDNIGHT });
    }
  }
  return next;
}
