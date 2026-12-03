// Preserve every covered hour; only combine ranges that actually overlap.
export function mergeTimeRange(list, range) {
  const sorted = [...(list ?? []), range].map(({ start, end }) => ({ start, end })).sort((a, b) => a.start - b.start);
  const result = [];
  for (const item of sorted) {
    const previous = result.at(-1);
    if (previous && item.start < previous.end) previous.end = Math.max(previous.end, item.end);
    else result.push(item);
  }
  return result;
}
