import { useLayoutEffect, useRef } from "react";

export default function ScheduleEmptyOutline() {
  const svgRef = useRef(null);
  const rectRef = useRef(null);

  useLayoutEffect(() => {
    const svg = svgRef.current;
    const rect = rectRef.current;
    const fitDashes = (width, height) => {
      rect.setAttribute("width", Math.max(0, width - 1));
      rect.setAttribute("height", Math.max(0, height - 1));
      const perimeter = rect.getTotalLength();
      if (!perimeter) return;
      // Fit whole dash/gap pairs around the closed path, keeping both near 8px.
      const pairs = Math.max(1, Math.round(perimeter / 16));
      const dash = perimeter / (pairs * 2);
      rect.style.strokeDasharray = `${dash} ${dash}`;
      rect.style.strokeDashoffset = `${dash / 2}`;
    };
    fitDashes(svg.clientWidth, svg.clientHeight);
    const observer = new ResizeObserver(([entry]) => {
      fitDashes(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);

  return (
    <svg ref={svgRef} className="schedule-sheet__empty-outline" aria-hidden="true" focusable="false">
      <rect ref={rectRef} x="0.5" y="0.5" rx="3.5" />
    </svg>
  );
}
