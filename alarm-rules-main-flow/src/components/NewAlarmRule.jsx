import { activeRuleSection } from "../../../shared/utils/active-rule-section";
import { useReviewState, useReviewScope, useReviewScroll } from "../hooks/useReviewSession";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CAMERAS, CAMERA_GROUPS } from "../data/alarm-cameras";
import { ExpandableSummarySection } from "./AlarmWorkspaceParts";
import EventTypesSheet, { EVENT_TYPES, ICONS } from "./EventTypesSheet";
import AppliedCameras from "./AppliedCameras";
import CameraSupportNotice from "./CameraSupportNotice";
import {cameraSupport} from "../utils/cameraSupport";
import CameraSheet from "./CameraSheet";
import SummaryExceptions from "./SummaryExceptions";
import ExceptionSheet from "./ExceptionSheet";
import RuleGuard from "./RuleGuard";
import UnsavedChangesDialog from "./UnsavedChangesDialog";
import WorkspaceNameField, { WorkspaceSectionMark } from "./WorkspaceNameField";
import { WORKSPACE_ZONE } from "../data/alarm-workspace";
import ScheduleSheet from "./ScheduleSheet";
import { PEOPLE } from "./PeoplePickerSheet";

const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const HOURS = ["12 AM", "2 AM", "4 AM", "6 AM", "8 AM", "10 AM", "12 PM", "2 PM", "4 PM", "6 PM", "8 PM", "10 PM"];
const DAY_MINUTES = 1440;

function clockPoint(minutes) {
  const total = Math.min(DAY_MINUTES, Math.max(0, Math.round(minutes)));
  const hour24 = Math.floor(total / 60) % 24;
  return `${hour24 % 12 || 12}:${String(total % 60).padStart(2, "0")} ${hour24 < 12 ? "AM" : "PM"}`;
}

function placeSpan(start, end, day) {
  const left = Math.max(0, (start / day) * 100);
  const right = Math.min(100, (end / day) * 100);
  return { left: `${left}%`, width: `${Math.max(0, right - left)}%` };
}

function barPieces(ranges) {
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  const items = [];
  let cursor = 0;
  sorted.forEach((range) => {
    if (range.start > cursor) items.push({ kind: "gap", start: cursor, end: range.start });
    items.push({ kind: "range", start: range.start, end: range.end });
    cursor = range.end;
  });
  if (cursor < DAY_MINUTES) items.push({ kind: "gap", start: cursor, end: DAY_MINUTES });
  return items;
}

function summaryDays(schedule) {
  if (schedule.repeat === "daily") {
    const ranges = schedule.ranges.Everyday ?? [];
    return WEEK_DAYS.map((day) => ({ day, ranges }));
  }
  return WEEK_DAYS.map((day) => ({ day, ranges: schedule.ranges[day] ?? [] }));
}

const ADD_ROWS = [
  {
    id: "events",
    label: "Event types",
    action: "Add event types",
    hint: "Select the event types that will trigger alarms for this rule.",
  },
  {
    id: "schedules",
    label: "Schedules",
    action: "Add schedule",
    hint: "Set when alarms appear. Without a schedule, alarms appear at all times",
  },
  {
    id: "exceptions",
    label: "Exceptions",
    action: "Add exceptions",
    hint: "Set different alarm display hours for holidays or other special dates.",
  },
  {
    id: "cameras",
    label: "Affected cameras",
    action: "Add cameras",
    hint: "Select the cameras or camera groups where this alarm rule will apply.",
  },
];

function useSheet(open) {
  const [held, setHeld] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (open) {
      setHeld(true);
      setLeaving(false);
      return undefined;
    }
    if (!held) return undefined;
    setLeaving(true);
    const timeout = setTimeout(() => {
      setHeld(false);
      setLeaving(false);
    }, 340);
    return () => clearTimeout(timeout);
  }, [open, held]);

  return { open: open || held, leaving: !open && leaving };
}

function draftKey(draft) {
  return JSON.stringify({
    name: draft.name ?? "",
    eventTypeIds: draft.eventTypeIds ?? [],
    peopleIds: draft.peopleIds ?? [],
    schedule: draft.schedule ?? null,
    exceptions: draft.exceptions ?? [],
    cameraIds: draft.cameraIds ?? [],
  });
}

export default function NewAlarmRule({ initial = null, rules = [], exceptionCatalog = [], onClose, onCreate, onDelete, reviewCase = null }) {
  useReviewScope("NewAlarmRule");
  const nameRef = useRef(null);
  const bodyRef = useRef(null);
  const anchorPositionRef = useRef(null);
  const [returnSection, setReturnSection] = useState(null);
  const [scrolled, setScrolled] = useState(false);
  const [name, setName] = useReviewState("NewAlarmRule:name", initial?.name ?? "");
  const [eventsOpen, setEventsOpen] = useReviewState("NewAlarmRule:eventsOpen", reviewCase?.openEvents ?? false);
  const [scheduleOpen, setScheduleOpen] = useReviewState("NewAlarmRule:scheduleOpen", false);
  const [camerasOpen, setCamerasOpen] = useReviewState("NewAlarmRule:camerasOpen", false);
  const events = useSheet(eventsOpen);
  const schedule = useSheet(scheduleOpen);
  const cameras = useSheet(camerasOpen);
  const [summaryRevision, setSummaryRevision] = useState(0);
  const [supportNotice, setSupportNotice] = useState(false);
  const [savedCameraIds, setSavedCameraIds] = useReviewState("NewAlarmRule:savedCameraIds", initial?.cameraIds ?? []);
  const [exceptionsOpen, setExceptionsOpen] = useReviewState("NewAlarmRule:exceptionsOpen", reviewCase?.openExceptions ?? false);
  const exceptions = useSheet(exceptionsOpen);
  const [exceptionDraft, setExceptionDraft] = useReviewState("NewAlarmRule:exceptionDraft", reviewCase?.newException ? {} : null);
  const [exceptionLibrary, setExceptionLibrary] = useReviewState("NewAlarmRule:exceptionLibrary", reviewCase?.existingLibrary ?? false);
  const [savedExceptions, setSavedExceptions] = useReviewState("NewAlarmRule:savedExceptions", initial?.exceptions ?? []);
  const [selectedEventTypeIds, setEventTypeIds] = useReviewState("NewAlarmRule:eventTypeIds", initial?.eventTypeIds ?? []);
  const eventTypeIds = useMemo(() => selectedEventTypeIds.filter((id) => EVENT_TYPES.some(type => type.id === id)), [selectedEventTypeIds]);
  const [savedPeopleIds, setSavedPeopleIds] = useReviewState("NewAlarmRule:savedPeopleIds", initial?.peopleIds ?? []);
  const [peopleExpanded, setPeopleExpanded] = useReviewState("NewAlarmRule:peopleExpanded", false);
  const [savedSchedule, setSavedSchedule] = useReviewState("NewAlarmRule:savedSchedule", initial?.schedule ?? null);
  const [attemptedSave, setAttemptedSave] = useReviewState("NewAlarmRule:attemptedSave", false);
  const [guard, setGuard] = useReviewState("NewAlarmRule:guard", reviewCase?.deleteConfirmation ? {kind:"delete"} : null);
  useEffect(() => {
    if (guard && !["leave", "delete", "error"].includes(guard.kind)) setGuard(null);
  }, [guard]);
  const [baseKey] = useState(() =>
    draftKey({
      name: (initial?.name ?? "").trim(),
      eventTypeIds: initial?.eventTypeIds ?? [],
      peopleIds: initial?.peopleIds ?? [],
      schedule: initial?.schedule ?? null,
      exceptions: initial?.exceptions ?? [],
      cameraIds: initial?.cameraIds ?? [],
    }),
  );
  const [scheduleCursor, setScheduleCursor] = useReviewState("NewAlarmRule:scheduleCursor", null);
  const eventsApplied = eventTypeIds.length > 0;
  const schedulesApplied = savedSchedule
    ? Object.values(savedSchedule.ranges).some((list) => list?.length)
    : false;
  const limitedCameras = CAMERAS.filter(camera => savedCameraIds.includes(camera.id) && cameraSupport(camera, eventTypeIds).limited);
  const savedTypes = EVENT_TYPES.filter((type) => eventTypeIds.includes(type.id));
  const savedPeople = savedPeopleIds
    .map((id) => PEOPLE.find((person) => person.id === id))
    .filter(Boolean);
  const fieldErrors = {};
  if (!name.trim()) fieldErrors.name = "Enter a name for this rule.";
  else if (rules.some((rule) => rule.id !== initial?.id && rule.name.trim().toLowerCase() === name.trim().toLowerCase())) {
    fieldErrors.name = "Another alarm rule already uses this name. Choose a different name.";
  }
  if (!eventTypeIds.length) fieldErrors.events = "Select at least one event type.";

  if (!savedCameraIds.length) fieldErrors.cameras = "Select at least one camera or camera group where this alarm rule will apply";
  const invalidExceptions = savedExceptions.filter((item) => item.type === "day" && !(savedSchedule?.ranges?.[item.likeDay] ?? []).length);
  if (invalidExceptions.length) fieldErrors.exceptions = invalidExceptions.map((item) => `${item.likeDay} has no hours. Add hours for that day or edit “${item.name}” to use another day.`).join(" ");
  const errorOrder = ["name", "events", "cameras", "schedules", "exceptions"];
  const errorLabels = {name:"Name",events:"Event types",cameras:"Affected cameras",schedules:"Schedules",exceptions:"Exceptions"};
  const visibleErrors = attemptedSave ? fieldErrors : {};
  const fieldError = (id) => visibleErrors[id] ? (
    <p className="alarm-rule__field-error" id={`alarm-error-${id}`} role="alert">{visibleErrors[id]}</p>
  ) : null;

  const currentKey = draftKey({
    name: name.trim(),
    eventTypeIds,
    peopleIds: savedPeopleIds,
    schedule: savedSchedule,
    exceptions: savedExceptions,
    cameraIds: savedCameraIds,
  });
  const dirty = currentKey !== baseKey;
  const showActions = !initial || dirty;
  const [menuOpen, setMenuOpen] = useState(false);
  const otherRules = rules.filter((rule) => rule.id !== initial?.id);
  const namedSchedules = otherRules
    .filter((rule) => !rule.locked && Object.values(rule.schedule?.ranges ?? {}).some((list) => list?.length))
    .map((rule) => ({ id: rule.id, name: rule.name }));
  if (!namedSchedules.some((schedule) => schedule.name === "Day of grace")) {
    namedSchedules.push({ id: "day-of-grace", name: "Day of grace" });
  }
  const unavailableSchedules = otherRules
    .filter((rule) => rule.locked || !Object.values(rule.schedule?.ranges ?? {}).some((list) => list?.length))
    .map((rule) => ({
      id: rule.id,
      name: rule.name,
      reason: rule.locked || "It has no weekly hours, so it cannot be used.",
    }));

  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = (event) => {
      if (event.target.closest(".alarm-rule__kebab")) return;
      setMenuOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const askLeave = () => {
    if (!dirty) onClose();
    else setGuard({ kind: "leave" });
  };

  const commit = () => {
    const result = onCreate({
      name: name.trim(),
      eventTypeIds,
      peopleIds: savedPeople.filter((person) => person).map((person) => person.id),
      schedule: savedSchedule ?? { repeat: "weekly", zone: WORKSPACE_ZONE, ranges: {}, always: true },
      exceptions: savedExceptions,
      cameraIds: savedCameraIds,
    });
    if (result?.ok === false) setGuard({ kind: "error", message: result.message });
  };

  const focusFirstError = () => {
    const firstError = errorOrder.find(id => fieldErrors[id]);
    if (!firstError) return false;
    requestAnimationFrame(() => {
      scrollToSection(firstError);
      const section = document.getElementById(`alarm-section-${firstError}`);
      const control = firstError === "name" ? nameRef.current : section?.querySelector("button");
      control?.focus({preventScroll:true});
    });
    return true;
  };
  const completeRequiredFields = () => {
    setGuard(null);
    setAttemptedSave(true);
    focusFirstError();
  };

  const requestSave = () => {
    setAttemptedSave(true);
    if (focusFirstError()) return;
    commit();
  };
  const [sectionId, setSectionId] = useReviewState("NewAlarmRule:sectionId", "name");
  const orderedRows = [ADD_ROWS[0], ADD_ROWS[3], ADD_ROWS[1], ADD_ROWS[2]];
  const sections = [{ id: "name", label: "Name" }, ...orderedRows.map((row) => ({ id: row.id, label: row.label }))];
  useEffect(() => {
    if (!reviewCase?.section || reviewCase.openExceptions) return;
    const frame = requestAnimationFrame(() => document.getElementById(`alarm-section-${reviewCase.section}`)?.scrollIntoView({block: "center"}));
    return () => cancelAnimationFrame(frame);
  }, [reviewCase]);

  const syncScroll = (event) => {
    const body = bodyRef.current;
    if (!body) return;
    const overflows = body.scrollHeight > body.clientHeight + 8;
    const header = body.querySelector(".alarm-rule__header");
    const past = Boolean(overflows && header && header.getBoundingClientRect().bottom <= body.getBoundingClientRect().top + 4);
    setScrolled((value) => (value === past ? value : past));
    if (!event || returnSection || events.open || schedule.open || cameras.open || exceptions.open) return;
    if (anchorPositionRef.current && Math.abs(body.scrollTop - anchorPositionRef.current.top) < 1) return;
    anchorPositionRef.current = null;
    const viewport = body.getBoundingClientRect();
    const current = activeRuleSection(sections.flatMap((item) => {
      const node = document.getElementById(`alarm-section-${item.id}`);
      return node ? [{ id: item.id, top: node.getBoundingClientRect().top }] : [];
    }), {
      scrollTop: body.scrollTop,
      scrollHeight: body.scrollHeight,
      clientHeight: body.clientHeight,
      viewportTop: viewport.top,
      viewportBottom: viewport.bottom,
      bottomInset: parseFloat(getComputedStyle(body).paddingBottom) || 16,
    });
    setSectionId((value) => (value === current ? value : current));
  };

  const scrollToSection = (id) => {
    const body = bodyRef.current;
    const node = document.getElementById(`alarm-section-${id}`);
    if (!body || !node) return;
    const viewport = body.getBoundingClientRect();
    const bounds = node.getBoundingClientRect();
    const bottomInset = parseFloat(getComputedStyle(body).paddingBottom) || 16;
    const visibleBottom = viewport.bottom - bottomInset;
    const fullyVisible = bounds.top >= viewport.top + 58 && bounds.bottom <= visibleBottom;
    if (!fullyVisible) {
      // Scroll only far enough to reveal the section, within the real content bounds.
      const availableHeight = viewport.height - 58 - bottomInset;
      const above = bounds.top < viewport.top + 58;
      const offset = above || bounds.height > availableHeight
        ? bounds.top - viewport.top - 58
        : bounds.bottom - visibleBottom;
      const top = id === "name" ? 0 : body.scrollTop + offset;
      body.scrollTo({ top: Math.max(0, top), behavior: "auto" });
    }
    anchorPositionRef.current = { top: body.scrollTop };
    setSectionId(id);
  };

  useReviewScroll("NewAlarmRule", bodyRef);

  useLayoutEffect(() => {
    if (bodyRef.current) anchorPositionRef.current = { top: bodyRef.current.scrollTop };
  }, []);

  useLayoutEffect(() => {
    if (returnSection && !events.open && !schedule.open && !cameras.open && !exceptions.open) {
      scrollToSection(returnSection);
      setReturnSection(null);
    } else {
      syncScroll();
    }
  }, [returnSection, events.open, schedule.open, cameras.open, exceptions.open, name, eventTypeIds, savedSchedule, savedExceptions, savedCameraIds]);

  const openRow = (row) => {
    if (row.id === "events") setEventsOpen(true);
    else if (row.id === "schedules") setScheduleOpen(true);
    else if (row.id === "exceptions") {
      setExceptionDraft(null);
      setExceptionsOpen(true);
    } else if (row.id === "cameras") setCamerasOpen(true);
  };

  const sectionSummary = (id) => {
    if (id === "events") return savedTypes.map(type => `${type.title.trim()}${type.id === "people" ? ` · ${savedPeople.length} ${savedPeople.length===1?"person":"people"}` : ""}`).join(" · ");
    if (id === "cameras") {
      const groups = CAMERA_GROUPS.filter(group => savedCameraIds.some(id => CAMERAS.find(camera => camera.id === id)?.groupId === group.id));
      return groups.length ? groups.map(group => group.name).join(", ") : "Selected cameras";
    }
    if (id === "schedules") {
      if (!schedulesApplied) return "At all times";
      const days = summaryDays(savedSchedule).filter(day => day.ranges.length).length;
      return days === 7 ? "Every day" : `${days} day${days === 1 ? "" : "s"} a week`;
    }
    return savedExceptions.map(item => item.name).join(" · ");
  };
  const sectionCount = (id) => {
    if (id === "events") return `${savedTypes.length} event type${savedTypes.length===1?"":"s"}`;
    if (id === "cameras") return `${savedCameraIds.length} camera${savedCameraIds.length===1?"":"s"}`;
    if (id === "exceptions") return `${savedExceptions.length} exception${savedExceptions.length===1?"":"s"}`;
    return sectionSummary("schedules");
  };
  const showSection = (row, applied, editLabel, body) => {
    const onEdit = () => openRow(row);
    if (applied) return <ExpandableSummarySection icon={row.id} key={row.id} id={`alarm-section-${row.id}`} title={row.id === "schedules" ? "Schedule" : row.label} summary={row.id === "schedules" || row.id === "cameras" ? "" : sectionSummary(row.id)} headerNote={row.id === "cameras" && limitedCameras.length ? `${limitedCameras.length} with limited event support` : null} countLabel={sectionCount(row.id)} label={editLabel} onEdit={onEdit} defaultExpanded={Boolean(initial)} collapseOnChange={!initial} resetKey={summaryRevision + JSON.stringify(row.id === "events" ? [eventTypeIds,savedPeopleIds] : row.id === "cameras" ? savedCameraIds : row.id === "schedules" ? savedSchedule : savedExceptions)} className={[initial && sectionId === row.id ? "is-current" : "", visibleErrors[row.id] ? "has-error" : ""].filter(Boolean).join(" ")} bodyClassName={`is-${row.id}`} error={fieldError(row.id)}>{body}</ExpandableSummarySection>;
    return (
      <section className={`alarm-rule__section${applied ? "" : " is-empty"}${initial && sectionId === row.id ? " is-current" : ""}${visibleErrors[row.id] ? " has-error" : ""}`} id={`alarm-section-${row.id}`} key={row.id} aria-describedby={visibleErrors[row.id] ? `alarm-error-${row.id}` : undefined}>
        <div className={`alarm-rule__section-body is-${row.id}${applied ? "" : " is-empty"}`}>
          {applied ? body : (
            <div className="alarm-rule__add-shell">
              <button type="button" className="alarm-rule__add" aria-invalid={Boolean(visibleErrors[row.id])} aria-describedby={visibleErrors[row.id] ? `alarm-error-${row.id}` : undefined} onClick={onEdit}>
                <WorkspaceSectionMark kind={row.id}/><span className="workspace-add-icon" aria-hidden="true"/>
                <span className="alarm-rule__add-label">{row.action}</span>
                <span className="alarm-rule__pipe" aria-hidden="true">|</span>
                <span className="alarm-rule__hint" id={visibleErrors[row.id] ? `alarm-error-${row.id}` : undefined} role={visibleErrors[row.id] ? "alert" : undefined}>{visibleErrors[row.id] ?? row.hint.replace(/\.$/, "")}</span>
                {["schedules","exceptions"].includes(row.id)?<span className="workspace-optional">Optional</span>:null}
              </button>
            </div>
          )}
        </div>
      </section>
    );
  };

  const kebab = initial ? (
    <div className="alarm-rule__kebab">
      <button
        type="button"
        aria-label="Rule actions"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((open) => !open)}
      >
        <img src="/assets/alarm-rules/kebab.svg" alt="" />
      </button>
      {menuOpen ? (
        <div className="alarm-rule__menu" role="menu">
          <button
            type="button"
            role="menuitem"
            className="is-danger"
            onClick={() => {
              setMenuOpen(false);
              setGuard({ kind: "delete" });
            }}
          >
            Delete rule
          </button>
        </div>
      ) : null}
    </div>
  ) : null;

  const sheetOpen = eventsOpen || scheduleOpen || camerasOpen || exceptionsOpen;

  return (
    <main className={["alarm-rule", "alarm-rule--workspace", initial ? "is-editing" : "is-creating", sheetOpen ? "is-behind" : "", scrolled ? "is-scrolled" : "", showActions ? "is-actions" : ""].filter(Boolean).join(" ")}>
      <div className="alarm-rule__plane" inert={sheetOpen || guard ? true : undefined}>
      <button type="button" className="alarm-rule__close" aria-label="Close" onClick={askLeave}>
        <img src="/assets/alarm-rules/workspace/close.svg" alt="" />
      </button>
      <div className="alarm-rule__chrome" aria-hidden={!scrolled} inert={!scrolled ? true : undefined}>
        <span>{initial ? "Edit alarm rule" : "New alarm rule"}</span>
        {kebab}
      </div>

      <div className="alarm-rule__body" ref={bodyRef} onScroll={syncScroll}>
        <section className="alarm-rule__card">
          <header className="alarm-rule__header">
            <span className="alarm-rule__mark" aria-hidden="true">
              <span className="alarm-rule__mark-spin">
                <img src="/assets/alarm-rules/sections/alarm-rules.svg" alt="" />
              </span>
            </span>
            <div className="alarm-rule__heading">
              <h1><span>{initial ? "Edit Alarm Rule" : "New alarm rule"}</span>{initial && name.trim() ? <><span className="workspace-breadcrumb">\</span><strong>{name}</strong></> : null}</h1>
              <p>
                Choose which events and cameras trigger alarms in Live Events. Then set
                when those alarms appear using schedules and exceptions.
              </p>
            </div>
            {kebab}
          </header>

          <div className="alarm-rule__review">
              {initial ? <nav className="alarm-rule__nav" aria-label="Rule sections">
                {sections.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={sectionId === item.id ? "is-active" : undefined}
                    aria-current={sectionId === item.id ? "location" : undefined}
                    onClick={() => {
                      scrollToSection(item.id);
                      if (item.id === "name") nameRef.current?.focus({ preventScroll: true });
                    }}
                  >
                    {item.label}
                    {visibleErrors[item.id] ? <><span className="alarm-rule__nav-error" aria-hidden="true"/><span className="sr-only">Needs attention</span></> : null}
                  </button>
                ))}
              </nav> : null}
            <div className="alarm-rule__review-main">
            <div className={`alarm-rule__field-content${initial && sectionId === "name" ? " is-current" : ""}`} id="alarm-section-name">
            <WorkspaceNameField ref={nameRef} label="Rule name" ariaLabel="Name" placeholder="Type a rule name" value={name} onChange={event=>setName(event.target.value)} invalid={Boolean(visibleErrors.name)} describedBy={visibleErrors.name ? "alarm-error-name" : undefined}/>
            {fieldError("name")}
            </div>

          {orderedRows.map((row) =>
            row.id === "events" && eventsApplied ? (
              showSection(row, true, "Edit event types",
                <div className="alarm-rule__applied">
                  {savedTypes.map((type) => (
                    <div className="alarm-rule__applied-item" key={type.id}>
                      <div className="alarm-rule__applied-lead">
                        <span className="alarm-rule__applied-icon" aria-hidden="true">
                          <img
                            src={type.id === "people" ? "/assets/alarm-rules/workspace/people.svg" : ICONS[type.icon]}
                            alt=""
                          />
                        </span>
                        <span className="alarm-rule__applied-copy">
                          <strong>
                            {type.title.trim()}
                            {type.id === "people" && savedPeople.length > 0 ? (
                              <span className="alarm-rule__count"> ({savedPeople.length})</span>
                            ) : null}
                          </strong>
                        </span>
                      </div>
                      {type.id === "people" && savedPeople.length > 0 ? (
                        <div className="alarm-rule__people">
                          <div className={`alarm-rule__applied-chips${peopleExpanded && savedPeople.length > 3 ? " is-wrapped" : ""}`}>
                            {(peopleExpanded ? savedPeople : savedPeople.slice(0, 3)).map((person) => (
                              <div className="alarm-rule__person" key={person.id}>
                                <span>{person.name}</span>
                                <span className="person-card__photo people-chip__photo">
                                  <img src={person.photo} alt="" />
                                </span>
                              </div>
                            ))}
                          </div>
                          {savedPeople.length > 3 ? (
                            <button
                              type="button"
                              className="alarm-rule__more"
                              aria-expanded={peopleExpanded}
                              onClick={() => setPeopleExpanded((open) => !open)}
                            >
                              <span className="stable-label">
                                <span className="is-current">{peopleExpanded ? "See less" : "See more"}</span>
                                <span aria-hidden="true">See more</span>
                              </span>
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )
            ) : row.id === "schedules" && schedulesApplied ? (
              showSection(row, true, "Edit schedules",
                <div
                  className="alarm-rule__schedule"
                  onMouseLeave={() => setScheduleCursor(null)}
                >
                  <div className="alarm-rule__week">
                    <div className="alarm-rule__week-hours" aria-hidden="true">
                      <span />
                      <div className="alarm-rule__week-scale">
                        {HOURS.map((hour, index) => (
                          <span key={hour} style={{ left: `${(index / HOURS.length) * 100}%` }}>
                            {hour}
                          </span>
                        ))}
                      </div>
                    </div>
                    {summaryDays(savedSchedule).map(({ day, ranges }) => (
                      <div className="alarm-rule__week-row" key={day}>
                        <span>{day}</span>
                        <div
                          className="alarm-rule__week-track"
                          onMouseMove={(event) => {
                            const rect = event.currentTarget.getBoundingClientRect();
                            const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
                            const week = event.currentTarget.closest(".alarm-rule__week").getBoundingClientRect();
                            setScheduleCursor({
                              left: event.clientX - week.left,
                              label: clockPoint(ratio * DAY_MINUTES),
                            });
                          }}
                        >
                          <div className="alarm-rule__week-grid" aria-hidden="true">
                            {HOURS.map((hour, index) => (
                              <span key={hour} style={{ left: `${(index / HOURS.length) * 100}%` }}>
                                <img src="/assets/alarm-rules/schedule/gridline.svg" alt="" />
                              </span>
                            ))}
                          </div>
                          <div className="alarm-rule__week-bar">
                            {barPieces(ranges).map((piece) => (
                              <span
                                key={`${piece.kind}-${piece.start}`}
                                className={piece.kind === "range" ? "is-range" : ""}
                                style={placeSpan(piece.start, piece.end, DAY_MINUTES)}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                    {scheduleCursor ? (
                      <div className="alarm-rule__week-marker" style={{ left: scheduleCursor.left }}>
                        <span>{scheduleCursor.label}</span>
                        <img src="/assets/alarm-rules/schedule/hover-line.svg" alt="" />
                      </div>
                    ) : null}
                  </div>
                </div>
              )
            ) : row.id === "exceptions" && savedExceptions.length ? (
              showSection(row, true, "Edit exceptions",
                <SummaryExceptions
                  items={savedExceptions}
                  zone={savedSchedule?.zone}
                />
              )
            ) : row.id === "cameras" && savedCameraIds.length ? (
              showSection(row, true, "Edit cameras", <AppliedCameras ids={savedCameraIds} eventTypeIds={eventTypeIds} />)
            ) : (
              showSection(row, false, `Edit ${row.label.toLowerCase()}`, null)
            ),
          )}
            </div>
          </div>
        </section>
      </div>

      {showActions ? (
      <footer className="alarm-rule__footer">
        <button type="button" className="alarm-rule__back" onClick={askLeave}>
          Cancel
        </button>
        <button
          type="button"
          className={`alarm-rule__create${Object.keys(fieldErrors).length ? " is-incomplete" : ""}`}
          onClick={requestSave}
        >
          {initial ? "Save changes" : "Create Alarm Rule"}
        </button>
      </footer>
      ) : null}
      </div>

      {events.open ? (
        <EventTypesSheet
          leaving={events.leaving}
          inert={supportNotice}
          selectedIds={eventTypeIds}
          savedPeopleIds={savedPeopleIds}
          onClose={() => setEventsOpen(false)}
          onSave={(ids, peopleIds) => {
            setSummaryRevision((revision) => revision + 1);
            setEventTypeIds(ids);
            setSavedPeopleIds(ids.includes("people") ? peopleIds : []);
            setReturnSection("events");
            const changed = [...ids].sort().join() !== [...eventTypeIds].sort().join();
            const hasLimited = CAMERAS.some(camera => savedCameraIds.includes(camera.id) && cameraSupport(camera, ids).limited);
            if (changed && hasLimited) setSupportNotice(true);
            else setEventsOpen(false);
          }}
        />
      ) : null}

      {supportNotice ? <CameraSupportNotice ids={savedCameraIds} eventTypeIds={eventTypeIds} onClose={() => {setSupportNotice(false);setEventsOpen(false);}}/> : null}

      {cameras.open ? (
        <CameraSheet
          leaving={cameras.leaving}
          initialIds={savedCameraIds}
          eventTypeIds={eventTypeIds}
          rules={rules}
          currentRuleId={initial?.id}
          onClose={() => setCamerasOpen(false)}
          onAssign={(ids) => {
            setSummaryRevision((revision) => revision + 1);
            setSavedCameraIds(ids);
            setReturnSection("cameras");
            setCamerasOpen(false);
          }}
        />
      ) : null}

      {exceptions.open ? (
        <ExceptionSheet
          leaving={exceptions.leaving}
          items={savedExceptions}
          availableItems={exceptionCatalog}
          rules={rules}
          zone={savedSchedule?.zone}
          initialDraft={exceptionDraft}
          scheduleRanges={savedSchedule?.ranges ?? null}
          namedSchedules={namedSchedules}
          unavailableSchedules={unavailableSchedules}
          initialLibrary={exceptionLibrary}
          onItemsChange={setSavedExceptions}
          onClose={() => {
            setExceptionDraft(null);
            setExceptionLibrary(false);
            setExceptionsOpen(false);
          }}
          onSave={() => {
            setSummaryRevision((revision) => revision + 1);
            setExceptionDraft(null);
            setReturnSection("exceptions");
            setExceptionsOpen(false);
          }}
        />
      ) : null}

      {schedule.open ? (
        <ScheduleSheet
          leaving={schedule.leaving}
          initialRanges={savedSchedule?.ranges ?? {}}
          onClose={() => setScheduleOpen(false)}
          initialZone={savedSchedule?.zone}
          onSave={(schedule) => {
            setSummaryRevision((revision) => revision + 1);
            setSavedSchedule(schedule);
            setReturnSection("schedules");
            setScheduleOpen(false);
          }}
        />
      ) : null}
      {guard?.kind === "leave" ? <UnsavedChangesDialog canSave={!Object.keys(fieldErrors).length} missingFields={errorOrder.filter(id=>fieldErrors[id]).map(id=>errorLabels[id])} onComplete={completeRequiredFields} onKeep={() => setGuard(null)} onDiscard={onClose} onSave={() => { setGuard(null); requestSave(); }} /> : null}
      {guard?.kind === "delete" ? (
        <RuleGuard
          title="Delete alarm rule?"
          confirmLabel="Delete" destructive
          cancelLabel="Keep it"
          onCancel={() => setGuard(null)}
          onConfirm={onDelete}
        >
          <p>
            Are you sure you want to delete <strong>“{name.trim() || "this rule"}”</strong>?
          </p>
        </RuleGuard>
      ) : null}
      {guard?.kind === "error" ? (
        <RuleGuard title="This rule wasn't saved" confirmLabel="" cancelLabel="Keep editing" onCancel={() => setGuard(null)}>
          <p>{guard.message}</p>
        </RuleGuard>
      ) : null}

    </main>
  );
}
