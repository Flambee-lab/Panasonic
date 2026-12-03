export const TIMELINE_INSET = 12;

export function scheduleTimelineBounds(element) {
  const rect = element.getBoundingClientRect();
  return {
    left: rect.left + TIMELINE_INSET,
    right: rect.right - TIMELINE_INSET,
    width: Math.max(1, rect.width - TIMELINE_INSET * 2),
  };
}
