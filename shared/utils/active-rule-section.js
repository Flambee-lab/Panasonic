// Near the real scroll limit, lower the reading line so short final sections
// can become active without adding blank space or consuming extra wheel input.
export function activeRuleSection(sections, { scrollTop, scrollHeight, clientHeight, viewportTop, viewportBottom, bottomInset = 16 }) {
  if (!sections.length) return null;
  const maxScroll = Math.max(0, scrollHeight - clientHeight);
  const remaining = Math.max(0, maxScroll - scrollTop);
  if (maxScroll > 8 && remaining <= 2) return sections.at(-1).id;

  const topLine = viewportTop + 60;
  const endZone = Math.min(clientHeight / 3, maxScroll);
  const progress = endZone > 0 ? Math.max(0, 1 - remaining / endZone) : 0;
  const bottomLine = Math.max(topLine, viewportBottom - bottomInset);
  const readingLine = topLine + (bottomLine - topLine) * progress * progress;
  let current = sections[0].id;
  for (const section of sections) {
    if (section.top <= readingLine) current = section.id;
  }
  return current;
}
