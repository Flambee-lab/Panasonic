const DAY = 1440;

export function snapScheduleMinute(value, step = 5) {
  return Math.max(0, Math.min(DAY, Math.round(value / step) * step));
}

export function snapScheduleRange(anchor, current, step = 1) {
  const snap = value => snapScheduleMinute(value, step);
  let start = Math.min(snap(anchor), snap(current));
  let end = Math.max(snap(anchor), snap(current));
  // Short gestures retain one interval, including at midnight.
  if (start === end) {
    start = Math.max(0, Math.min(DAY - step, start - (current < anchor ? step : 0)));
    end = start + step;
  }
  return { start, end, head: current < anchor ? start : end };
}
