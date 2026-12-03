import { useReviewState, useReviewScope } from "../hooks/useReviewSession";
import { useEffect, useId, useRef } from "react";
import { TimeField } from "./ScheduleTimeField";
import { scheduleMinutesToParts as toParts, schedulePartsToMinutes as fromParts } from "../utils/scheduleTimeParts";

const DAY_OPTIONS = [
  ["Monday", "Mon"],
  ["Tuesday", "Tue"],
  ["Wednesday", "Wed"],
  ["Thursday", "Thu"],
  ["Friday", "Fri"],
  ["Saturday", "Sat"],
  ["Sunday", "Sun"],
];

export default function TimeRangeDialog({ start, end, days, onClose, onApply, editing = false, onRemove, repeat = true }) {
  useReviewScope("TimeRangeDialog");
  const titleId = useId();
  const startHourRef = useRef(null);
  const initialStart = toParts(start);
  const initialEnd = toParts(end);
  const [startHour, setStartHour] = useReviewState("TimeRangeDialog:startHour", initialStart.hour);
  const [startMinute, setStartMinute] = useReviewState("TimeRangeDialog:startMinute", initialStart.minute);
  const [startPeriod, setStartPeriod] = useReviewState("TimeRangeDialog:startPeriod", initialStart.period);
  const [endHour, setEndHour] = useReviewState("TimeRangeDialog:endHour", initialEnd.hour);
  const [endMinute, setEndMinute] = useReviewState("TimeRangeDialog:endMinute", initialEnd.minute);
  const [endPeriod, setEndPeriod] = useReviewState("TimeRangeDialog:endPeriod", initialEnd.period);
  const [selected, setSelected] = useReviewState("TimeRangeDialog:selected", days);

  useEffect(() => {
    if (!editing) return;
    const input = startHourRef.current;
    input?.focus({ preventScroll: true });
    input?.setSelectionRange(input.value.length, input.value.length);
  }, [editing]);

  const nextStart = fromParts(startHour, startMinute, startPeriod);
  const rawEnd = fromParts(endHour, endMinute, endPeriod);
  const hasTimes = nextStart !== null && rawEnd !== null;
  const overnight = hasTimes && rawEnd !== 0 && rawEnd < nextStart;
  const nextEnd = rawEnd === 0 ? 1440 : overnight ? rawEnd + 1440 : rawEnd;
  const hasDays = Object.values(selected).some(Boolean);
  const valid = hasTimes && nextEnd > nextStart && hasDays;
  const message = !hasTimes ? "Enter a valid start and end time."
    : nextEnd <= nextStart ? "Start and end times must be different."
    : !hasDays ? "Select at least one day." : "";

  return (
    <div className="range-dialog" role="presentation">
      <button type="button" className="range-dialog__backdrop" aria-label="Close" onClick={onClose} />
      <section className="range-dialog__panel" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="range-dialog__header">
          <h2 id={titleId}>{editing ? "Edit time range" : "New time range"}</h2>
          <button type="button" className="range-dialog__close" aria-label="Close" onClick={onClose}>
            <img src="/assets/alarm-rules/schedule/range/close.svg" alt="" />
          </button>
        </header>
        <div className="range-dialog__body">
          <div className="range-dialog__time-group">
            <div className="range-dialog__times">
              <TimeField
                label="Start time"
                hourRef={startHourRef}
                openHourOnMount={!editing}
                hour={startHour}
                minute={startMinute}
                period={startPeriod}
                onHour={setStartHour}
                onMinute={setStartMinute}
                onPeriod={setStartPeriod}
              />
              <img className="range-dialog__arrow" src="/assets/alarm-rules/schedule/range/arrow.svg" alt="" />
              <TimeField
                label="End time"
                hour={endHour}
                minute={endMinute}
                period={endPeriod}
                onHour={setEndHour}
                onMinute={setEndMinute}
                onPeriod={setEndPeriod}
              />
            </div>
            {overnight ? (
              <div className="range-dialog__info" role="status">
                <img src="/assets/alarm-rules/schedule/range/info.svg" alt="" />
                <p>The {Math.floor(rawEnd / 60)}:{String(rawEnd % 60).padStart(2, "0")} hs after midnight will be added to the following day.</p>
              </div>
            ) : null}
          </div>
          {repeat ? <div className="range-dialog__repeat">
            <p>Repeat range on...</p>
            <div className="range-dialog__days">
              {DAY_OPTIONS.map(([id, label]) => (
                <button
                  type="button"
                  key={id}
                  className={selected[id] ? "is-selected" : ""}
                  aria-pressed={selected[id]}
                  onClick={() => setSelected((current) => ({ ...current, [id]: !current[id] }))}
                >
                  <img
                    src={
                      selected[id]
                        ? "/assets/alarm-rules/schedule/range/check-on.svg"
                        : "/assets/alarm-rules/schedule/range/check-off.svg"
                    }
                    alt=""
                  />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div> : null}
          {message ? <p className="range-dialog__validation" role="status">{message}</p> : null}
        </div>
        <footer className="range-dialog__footer">
          <button type="button" className={`range-dialog__cancel${editing ? " is-remove" : ""}`} disabled={editing && !hasDays} onClick={editing ? () => onRemove(selected) : onClose}>
            {editing ? "Remove" : "Cancel"}
          </button>
          <button
            type="button"
            className="range-dialog__add"
            disabled={!valid}
            onClick={() =>
              onApply({
                start: nextStart,
                end: nextEnd,
                days: selected,
              })
            }
          >
            {editing ? "Save" : overnight ? "Add new time range" : "Add time range"}
          </button>
        </footer>
      </section>
    </div>
  );
}
