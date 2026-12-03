export function timeRangeDuration(start, end) {
  const duration = end - start;
  const hours = Math.floor(duration / 60);
  const minutes = duration % 60;
  return [hours ? `${hours} h` : '', minutes || !hours ? `${minutes} min` : ''].filter(Boolean).join(' ');
}
