import CameraSortMenu from "../../../shared/components/CameraSortMenu";
import { sortCameras } from "../../../shared/utils/camera-sort";
import CameraCapabilityMenu from "../../../shared/components/CameraCapabilityMenu";
import { CAMERA_OBJECT_FILTERS, CAMERA_EVENT_FILTERS, cameraMatchesCapabilities } from "../../../shared/utils/camera-capability-filters";
import { useReviewState, useReviewScope } from "../hooks/useReviewSession";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, Fragment } from "react";
import { CAMERA_GROUPS, CAMERAS } from "../data/alarm-cameras";
import RuleGuard from "./RuleGuard";
import WorkspaceTooltip from "./WorkspaceTooltip";
import CameraSupportCount from "./CameraSupportCount";
import {cameraSupport} from "../utils/cameraSupport";

const MODELS = [...new Set(CAMERAS.map((camera) => camera.model))];
const SERVERS = CAMERA_GROUPS.filter((group) => group.kind === "Server");
const GROUPS = CAMERA_GROUPS.filter((group) => group.kind === "Camera group");
function gapsFor(camera, eventTypeIds) {
  return cameraSupport(camera, eventTypeIds).unsupported;
}

const CAMERAS_BY_ID = new Map(CAMERAS.map((camera) => [camera.id, camera]));

function selectedValues(value) {
  return Array.isArray(value) ? value : value && value !== "all" ? [value] : [];
}

function byId(id) {
  return CAMERAS_BY_ID.get(id);
}

export default function CameraSheet({ initialIds = [], eventTypeIds = [], rules = [], currentRuleId = null, onClose, onAssign, leaving = false }) {
  useReviewScope("CameraSheet");
  const titleId = useId();
  const expandTipId = useId();
  const assignmentErrorId = useId();
  const countTipId = useId();
  const countRef = useRef(null);
  const [countTipOpen, setCountTipOpen] = useState(false);
  const [assignedDraft, setAssigned] = useReviewState("CameraSheet:assigned", initialIds);
  const assigned = useMemo(() => assignedDraft.filter(id => {
    const camera = byId(id);
    return Boolean(camera);
  }), [assignedDraft, eventTypeIds]);
  const [query, setQuery] = useReviewState("CameraSheet:query", "");
  const [collapsed, setCollapsed] = useReviewState("CameraSheet:assignedCollapsed", false);
  const [pendingAdd, setPendingAdd] = useState([]);
  const [pendingRemove, setPendingRemove] = useState([]);
  const [supportFilter, setSupportFilter] = useState("all");
  const [sort, setSort] = useState({ field: "name", direction: "asc" });
  const [announcement, setAnnouncement] = useState("");
  const panelRef = useRef(null);
  const assignedPaneRef = useRef(null);
  const [assignmentError, setAssignmentError] = useState(false);
  const [serverSelection, setServerIds] = useReviewState("CameraSheet:serverId", []);
  const [modelSelection, setModels] = useReviewState("CameraSheet:model", []);
  const [groupSelection, setGroupIds] = useReviewState("CameraSheet:groupId", []);
  const [ruleSelection, setRuleFilters] = useReviewState("CameraSheet:alarmRuleFilter", []);
  const serverIds = useMemo(() => selectedValues(serverSelection), [serverSelection]);
  const models = useMemo(() => selectedValues(modelSelection), [modelSelection]);
  const groupIds = useMemo(() => selectedValues(groupSelection), [groupSelection]);
  const ruleOptions = useMemo(() => rules.filter(rule => rule.id !== currentRuleId), [rules, currentRuleId]);
  const ruleFilters = useMemo(() => selectedValues(ruleSelection).filter(id => ruleOptions.some(rule => rule.id === id)), [ruleSelection, ruleOptions]);
  const matchingRuleCameraIds = useMemo(() => new Set(ruleOptions
    .filter(rule => ruleFilters.includes(rule.id))
    .flatMap(rule => rule.cameraIds ?? [])), [ruleOptions, ruleFilters]);
  const [openFilter, setOpenFilter] = useState(null);
  const [objectCapabilities, setObjectCapabilities] = useReviewState("CameraSheet:objectCapabilities", []);
  const [capabilities, setCapabilities] = useReviewState("CameraSheet:eventCapabilities", []);
  const [revived, setRevived] = useReviewState("CameraSheet:revived", () => new Set());
  const [report, setReport] = useState(null);
  const [unavailableOpen, setUnavailableOpen] = useReviewState("CameraSheet:unavailableOpen", false);

  useEffect(() => {
    const dismiss = (event) => {
      if (!event.target.closest(".camera-sheet__filter, .camera-transfer__sort-wrap, .camera-transfer__sort-menu")) setOpenFilter(null);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") {
        if (openFilter) setOpenFilter(null);
        else onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, openFilter]);

  useEffect(() => {
    if (serverIds.length) setUnavailableOpen(true);
  }, [serverIds]);

  const shown = useMemo(() => {
    const text = query.trim().toLowerCase();
    // Keep the North Campus demo sample stable while searching or filtering it.
    let selectableCount = 0;
    let unavailableCount = 0;
    const northIds = new Set(CAMERAS.filter((camera) => {
      if (camera.groupId !== "north") return false;
      const unavailable = camera.offline && !revived.has(camera.id);
      if (unavailable) return unavailableCount++ < 8;
      return selectableCount++ < 20;
    }).map((camera) => camera.id));
    const pool = serverIds.includes("north")
      ? CAMERAS.filter((camera) => camera.groupId !== "north" || northIds.has(camera.id))
      : CAMERAS;
    const results = pool.filter((camera) => {
      const group = CAMERA_GROUPS.find(group => group.id === camera.groupId);
      if (text && !`${camera.name} ${group?.name ?? ""}`.toLowerCase().includes(text)) return false;
      if (!cameraMatchesCapabilities(camera, objectCapabilities, capabilities)) return false;
      if (serverIds.length && !serverIds.includes(camera.groupId)) return false;
      if (groupIds.length && !groupIds.includes(camera.groupId)) return false;
      if (models.length && !models.includes(camera.model)) return false;
      if (assigned.includes(camera.id)) return false;
      if (ruleFilters.length && !matchingRuleCameraIds.has(camera.id)) return false;
      return true;
    });
    return sortCameras(results, sort);
  }, [assigned, capabilities, objectCapabilities, eventTypeIds, groupIds, models, query, revived, ruleFilters, matchingRuleCameraIds, serverIds, sort]);

  const withGaps = useMemo(
    () => shown.map((camera) => ({ camera, gaps: gapsFor(camera, eventTypeIds) })),
    [eventTypeIds, shown],
  );
  const availableShown = withGaps.filter(
    (entry) => !(entry.camera.offline && !revived.has(entry.camera.id)),
  );
  const blockedShown = withGaps.filter(
    (entry) => entry.camera.offline && !revived.has(entry.camera.id),
  );
  const selectableIds = availableShown.map(entry => entry.camera.id);
  const selectedAddIds = selectableIds.filter(id => pendingAdd.includes(id));
  const selectedRemoveIds = assigned.filter(id => pendingRemove.includes(id));
  const assignedEntries = sortCameras(assigned.map(id => byId(id) ?? {id, name: "Camera no longer available", missing: true}), sort).map(camera => {
    return {camera, gaps: gapsFor(camera, eventTypeIds)};
  });
  const fullEntries = assignedEntries.filter(entry => !entry.gaps.length);
  const limitedEntries = assignedEntries.filter(entry => entry.gaps.length);
  const filteredEntries = supportFilter === 'full' ? fullEntries : supportFilter === 'limited' ? limitedEntries : assignedEntries;
  const visibleRemoveIds = filteredEntries.map(entry => entry.camera.id);
  const toggleRemoveGroup = ids => setPendingRemove(current => ids.every(id => current.includes(id)) ? current.filter(id => !ids.includes(id)) : [...new Set([...current,...ids])]);
  const removeAllControl = (ids, label='Select all') => <button type="button" className="camera-sheet__all" aria-pressed={ids.length>0&&ids.every(id=>pendingRemove.includes(id))} onClick={()=>toggleRemoveGroup(ids)}>
    <Check on={ids.length>0&&ids.every(id=>pendingRemove.includes(id))} mixed={ids.some(id=>pendingRemove.includes(id))&&!ids.every(id=>pendingRemove.includes(id))}/>
    <span className="camera-sheet__all-label">{label==='Select all'&&ids.length>0&&ids.every(id=>pendingRemove.includes(id))?'Deselect all':label}</span><span className="camera-sheet__all-count">({ids.length})</span>
  </button>;
  // Hidden search results are never transferred by a later Add selected action.
  useEffect(() => {
    const visible = new Set(availableShown.map(entry => entry.camera.id));
    setPendingAdd(current => {
      const next = current.filter(id => visible.has(id));
      return next.length === current.length ? current : next;
    });
  }, [shown, eventTypeIds, revived]);

  const transfer = (direction, all = false) => {
    if (direction === "add") {
      const ids = all ? selectableIds : selectedAddIds;
      if (!ids.length) return;
      setAssigned(current => [...new Set([...current, ...ids])].filter(id => byId(id)));
      setAssignmentError(false);
      setPendingAdd([]);
      setAnnouncement(`${ids.length} camera${ids.length === 1 ? "" : "s"} added to Assigned.`);
    } else {
      const ids = new Set(all ? assigned : selectedRemoveIds);
      if (!ids.size) return;
      setAssigned(current => current.filter(id => !ids.has(id)));
      setPendingRemove(current => current.filter(id => !ids.has(id)));
      setAnnouncement(`${ids.size} camera${ids.size === 1 ? "" : "s"} removed from Assigned.`);
    }
  };

  const commitAssignment = (ids) => {
    const knownIds = ids.filter(id => byId(id));
    if (!knownIds.length) {
      setReport(null);
      setCollapsed(false);
      setAssignmentError(true);
      assignedPaneRef.current?.focus();
      return;
    }
    onAssign(knownIds);
  };

  useLayoutEffect(() => {
    if (assignmentError) assignedPaneRef.current?.focus();
  }, [assignmentError, collapsed]);

  const requestAssign = () => {
    if (!assigned.length) {
      commitAssignment([]);
      return;
    }
    const failed = assigned.map(byId).filter((camera) => camera?.offline && !revived.has(camera.id));
    const kept = assigned.filter((id) => {
      const camera = byId(id);
      return camera && !(camera.offline && !revived.has(camera.id));
    });
    if (failed.length) {
      setReport({ kept, failed });
      return;
    }
    commitAssignment(kept);
  };

  const renderCameraRow = ({camera}, side = "unassigned") => {
    const right = side === "assigned";
    const on = (right ? pendingRemove : pendingAdd).includes(camera.id);
    const unreachable = camera.offline && !revived.has(camera.id);
    const unavailable = unreachable || camera.missing;
    const reason = camera.missing ? "Camera no longer available."
      : unreachable ? "Camera offline. Cannot connect." : null;
    return (
      <div role="button" tabIndex={!right && unavailable ? -1 : 0} key={camera.id}
        className={["camera-sheet__row", on ? "is-on" : "", unreachable ? "is-offline" : ""].filter(Boolean).join(" ")}
        data-camera-id={camera.id} aria-pressed={on}
        aria-disabled={!right && unavailable ? true : undefined}
        onKeyDown={event => {if(event.target===event.currentTarget && (event.key==='Enter'||event.key===' ')){event.preventDefault();event.currentTarget.click();}}}
        onClick={() => {
          if (!right && unavailable) return;
          const update = right ? setPendingRemove : setPendingAdd;
          update(current => current.includes(camera.id) ? current.filter(id => id !== camera.id) : [...current, camera.id]);
        }}>
        {!right && unavailable ? <span className="camera-sheet__check is-placeholder" aria-hidden="true" /> : <Check on={on} />}
        <span className="camera-sheet__row-copy">
          <span className="camera-sheet__row-name" title={camera.name}>{camera.name}</span>
          {reason ? <span className="camera-sheet__row-note" title={reason}>{reason}</span> : null}
        </span>
        {right ? <CameraSupportCount camera={camera} eventTypeIds={eventTypeIds}/> : null}
      </div>
    );
  };

  const sheetClass = ["exception-sheet", "camera-sheet", "camera-transfer", leaving ? "is-leaving" : ""].filter(Boolean).join(" ");

  return (
    <div className={sheetClass} role="presentation">
      <button type="button" className="exception-sheet__backdrop" aria-label="Close" onClick={onClose} />
      <section
        className="exception-sheet__panel"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="event-sheet__header">
          <h2 id={titleId}>Assign cameras to your Alarm Rule</h2>
          <button type="button" className="event-sheet__close" aria-label="Close" onClick={onClose}>
            <img src="/assets/alarm-rules/events/close.svg" alt="" />
          </button>
        </header>
        <div className="camera-sheet__body">
          <div className="camera-sheet__card">
            <div className="camera-sheet__search-header">
              <div className="camera-sheet__search">
                <label>
                  <img src="/assets/alarm-rules/cameras/search-selection.svg" alt="" />
                  <img src="/assets/alarm-rules/cameras/divider.svg" alt="" />
                  <input
                    value={query}
                    placeholder="Search or select below"
                    aria-label="Search cameras"
                    onChange={(event) => {
                      const text = event.target.value;

                      setQuery(text);
                    }}
                  />
                </label>
                {(query || serverIds.length || models.length || groupIds.length || ruleFilters.length || capabilities.length || objectCapabilities.length) ? (
                  <button type="button" className="camera-sheet__clear-filters" onClick={() => {
                    setQuery("");
                    setServerIds([]);
                    setModels([]);
                    setGroupIds([]);
                    setRuleFilters([]);
                    setCapabilities([]);
                    setObjectCapabilities([]);
                    setOpenFilter(null);
                  }}>Clear filters</button>
                ) : null}
                <div className="camera-sheet__filters">
                  {[
                    {
                      id: "server", label: "Servers", allLabel: "All servers", values: serverIds, set: setServerIds,
                      options: SERVERS.map((group) => ({ id: group.id, label: group.name })),
                    },
                    {
                      id: "model", label: "Models", allLabel: "All models", values: models, set: setModels,
                      options: MODELS.map((name) => ({ id: name, label: name })),
                    },
                    {
                      id: "group", label: "Groups", allLabel: "All groups", values: groupIds, set: setGroupIds,
                      options: GROUPS.map((group) => ({ id: group.id, label: group.name })),
                    },
                    {
                      id: "alarm-rules", label: "Alarm rules", allLabel: "All alarm rules", values: ruleFilters, set: setRuleFilters,
                      options: ruleOptions.map(rule => ({ id: rule.id, label: rule.name })),
                    },
                  ].map((filter) => {
                    const label = filter.values.length ? filter.label : filter.allLabel;
                    const options = [{ id: "all", label: filter.allLabel }, ...filter.options];
                    return (
                      <div className="camera-sheet__filter" key={filter.id}>
                        <button
                          type="button"
                          className={filter.values.length ? "is-on" : undefined}
                          aria-expanded={openFilter === filter.id}
                          aria-haspopup="listbox"
                          aria-label={filter.values.length ? `${filter.label}: ${filter.values.length} selected` : filter.allLabel}
                          onClick={() => setOpenFilter((open) => (open === filter.id ? null : filter.id))}
                        >
                          <span>{label}</span>
                          {filter.values.length ? <span className="camera-sheet__filter-count">{filter.values.length}</span> : null}
                          <img src="/assets/alarm-rules/cameras/chevron.svg" alt="" />
                        </button>
                        {openFilter === filter.id ? (
                          <div className="camera-sheet__filter-menu" role="listbox" aria-label={filter.label} aria-multiselectable="true">
                            {options.map((option) => {
                              const selected = option.id === "all" ? filter.values.length === 0 : filter.values.includes(option.id);
                              return (
                                <button
                                  key={option.id}
                                  type="button"
                                  role="option"
                                  aria-selected={selected}
                                  onClick={() => {
                                    const next = option.id === "all" ? [] : selected
                                      ? filter.values.filter((value) => value !== option.id)
                                      : [...filter.values, option.id];
                                    filter.set(next);
                                  }}
                                >
                                  <Check on={selected} />
                                  <span>{option.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
                <div className="camera-sheet__capabilities">
                  <CameraCapabilityMenu label="Objects" kind="objects" options={CAMERA_OBJECT_FILTERS} selected={objectCapabilities} open={openFilter === "objects"} onToggle={() => setOpenFilter(current => current === "objects" ? null : "objects")} onClose={() => setOpenFilter(null)} onChange={setObjectCapabilities}/>
                  <CameraCapabilityMenu label="Events" kind="events" options={CAMERA_EVENT_FILTERS} selected={capabilities} open={openFilter === "events"} onToggle={() => setOpenFilter(current => current === "events" ? null : "events")} onClose={() => setOpenFilter(null)} onChange={setCapabilities}/>
                </div>
              </div>
            </div>
            <div className={`camera-transfer__workspace${collapsed ? " is-collapsed" : ""}`}>
              <section className="camera-transfer__pane camera-transfer__unassigned" aria-label="Unassigned cameras">
                <header className="camera-transfer__pane-header">
                  <img src="/assets/alarm-rules/cameras/transfer/unassigned.svg" alt="" />
                  <span>Unassigned</span>
                </header>
                <div className="camera-transfer__list">
                  {shown.length === 0 ? <p className="camera-sheet__empty">{query || serverIds.length || models.length || groupIds.length || ruleFilters.length || capabilities.length || objectCapabilities.length ? "No unassigned cameras match these filters." : "All cameras are assigned."}</p> : null}
                  <CameraTransferGrid maxColumns={collapsed ? 5 : 3}>
                    {selectableIds.length ? <button type="button" className="camera-sheet__all"
                      aria-pressed={selectedAddIds.length === selectableIds.length}
                      onClick={() => setPendingAdd(selectedAddIds.length === selectableIds.length ? [] : [...selectableIds])}>
                      <Check on={selectedAddIds.length === selectableIds.length} mixed={selectedAddIds.length > 0 && selectedAddIds.length < selectableIds.length} />
                      <span className="camera-sheet__all-label">{selectedAddIds.length === selectableIds.length ? "Deselect all" : "Select all"}</span>
                      <span className="camera-sheet__all-count">({selectableIds.length})</span>
                    </button> : null}
                    {CAMERA_GROUPS.map(group => {
                      const entries=availableShown.filter(entry=>entry.camera.groupId===group.id);
                      return entries.length ? <Fragment key={group.id}><div className="camera-transfer__group-title"><img src={`/assets/alarm-rules/cameras/${group.kind==='Server'?'server':'group'}.svg`} alt=""/><span>{group.name} <small>· {group.kind}</small></span></div>{entries.map(entry=>renderCameraRow(entry))}</Fragment> : null;
                    })}
                  </CameraTransferGrid>
                  {blockedShown.length ? <>
                    <button type="button" className={unavailableOpen ? "camera-sheet__fold is-open" : "camera-sheet__fold"}
                      aria-expanded={unavailableOpen} onClick={() => setUnavailableOpen(open => !open)}>
                      <img src="/assets/alarm-rules/cameras/chevron.svg" alt="" />Unavailable ({blockedShown.length})
                    </button>
                    {unavailableOpen ? <CameraTransferGrid maxColumns={collapsed ? 5 : 3}>{blockedShown.map(entry => renderCameraRow(entry))}</CameraTransferGrid> : null}
                  </> : null}
                </div>
              </section>
              <div className="camera-transfer__tools">
                <CameraSortMenu value={sort} open={openFilter === "sort"}
                  onToggle={() => setOpenFilter(current => current === "sort" ? null : "sort")}
                  onClose={() => setOpenFilter(null)} onChange={setSort} />
                <div className="camera-transfer__moves">
                  <TransferAction label="Add all shown cameras" icon="add-all" disabled={!selectableIds.length} onClick={() => transfer("add", true)} />
                  <TransferAction label="Add selected" icon="add" disabled={!selectedAddIds.length} onClick={() => transfer("add")} />
                  <TransferAction label="Remove selected" icon="remove" disabled={!selectedRemoveIds.length} onClick={() => transfer("remove")} />
                  <TransferAction label="Remove all assigned cameras" icon="remove-all" disabled={!assigned.length} onClick={() => transfer("remove", true)} />
                </div>
              </div>
              <section ref={assignedPaneRef} tabIndex={-1}
                className={`camera-transfer__pane camera-transfer__assigned${assignmentError ? " has-error" : ""}`}
                aria-label="Assigned cameras" aria-describedby={assignmentError ? assignmentErrorId : undefined}>
                {collapsed ? <header className="camera-transfer__pane-header">
                  <span className="camera-transfer__expand-icon" aria-hidden="true">
                    <img src="/assets/alarm-rules/cameras/transfer/expand.svg" alt="" />
                  </span>
                </header> : <div className="camera-transfer__pane-header camera-transfer__support-header">
                  <img src="/assets/alarm-rules/cameras/transfer/assigned.svg" alt=""/><span>Assigned</span>
                  {eventTypeIds.length ? <div className="camera-transfer__support-tabs" role="group" aria-label="Filter assigned cameras by event support">
                    {[['all','All',assigned.length],['full','Full support',fullEntries.length],['limited','Limited support',limitedEntries.length]].map(([id,label,count])=><button key={id} type="button" aria-pressed={supportFilter===id} onClick={()=>{setSupportFilter(id);setPendingRemove([]);}}>{label} {count}</button>)}
                  </div> : null}
                  <button type="button" className="camera-transfer__collapse-button" aria-label="Collapse Assigned" title="Collapse Assigned" onClick={()=>setCollapsed(true)}><img src="/assets/alarm-rules/cameras/transfer/collapse.svg" alt=""/></button>
                </div>}
                <div className={`camera-transfer__list${collapsed ? " is-collapsed" : !assigned.length ? " is-empty" : ""}`}>
                  {!collapsed && !eventTypeIds.length ? <p className="camera-transfer__support-hint">Select event types to see camera support.</p> : null}
                  {assignmentError && assigned.length > 0 ? <p id={assignmentErrorId} className="camera-transfer__validation" role="alert">
                    Select cameras in Unassigned, then use the right arrow to assign them to this rule.
                  </p> : null}
                  {!collapsed && !assigned.length ? <div className={`camera-transfer__empty${assignmentError ? " has-error" : ""}`}>
                    <span className="camera-transfer__assigned-count">(0)</span>
                    <p id={assignmentError ? assignmentErrorId : undefined} role={assignmentError ? "alert" : undefined}>
                      Select cameras in Unassigned, then use the right arrow to assign them to this rule.
                    </p>
                  </div> : null}
                  {collapsed ? <>
                    <button ref={countRef} type="button" className="camera-transfer__assigned-count camera-transfer__count-trigger"
                      aria-label={`${assigned.length} camera${assigned.length === 1 ? "" : "s"} assigned`}
                      aria-describedby={countTipOpen ? countTipId : undefined}
                      onPointerEnter={() => setCountTipOpen(true)} onPointerLeave={() => setCountTipOpen(false)}
                      onFocus={() => setCountTipOpen(true)} onBlur={() => setCountTipOpen(false)}
                      onClick={() => { setCountTipOpen(false); setCollapsed(false); }}>
                      ({assigned.length})
                    </button>
                    {countTipOpen ? <WorkspaceTooltip anchor={countRef} id={countTipId}>
                      {assigned.length} camera{assigned.length === 1 ? "" : "s"} assigned
                    </WorkspaceTooltip> : null}
                  </> : null}
                  {!collapsed && assigned.length ? <>
                    <CameraTransferGrid maxColumns={3}>
                      {removeAllControl(visibleRemoveIds)}
                      {(supportFilter==='limited'?limitedEntries:fullEntries).map(entry=>renderCameraRow(entry,'assigned'))}
                    </CameraTransferGrid>
                    {supportFilter==='all'&&limitedEntries.length ? <div className="camera-transfer__limited-group"><CameraTransferGrid maxColumns={3}>
                      {removeAllControl(limitedEntries.map(entry=>entry.camera.id),'Limited support')}
                      {limitedEntries.map(entry=>renderCameraRow(entry,'assigned'))}
                    </CameraTransferGrid></div> : null}
                    {!filteredEntries.length ? <p className="camera-sheet__empty">No cameras in this support category.</p> : null}
                  </> : null}
                </div>
                {collapsed ? <>
                  <button type="button" className="camera-transfer__expand-target" aria-label="Expand Assigned"
                    aria-expanded="false" aria-describedby={expandTipId} onClick={() => setCollapsed(false)} />
                  <span className="camera-transfer__expand-tooltip" id={expandTipId} role="tooltip">Expand Assigned</span>
                </> : null}
              </section>
            </div>
            <span className="camera-transfer__announcement" role="status" aria-live="polite">{announcement}</span>
          </div>
        </div>
        <div className="event-sheet__actions camera-sheet__actions">
          <button type="button" className="event-sheet__cancel" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={`event-sheet__save${!assigned.length?' is-incomplete':''}`} onClick={requestAssign}>
            Assign ({assigned.length})
          </button>
        </div>
      </section>
      {report ? (
        <RuleGuard
          title={`${report.failed.length} camera${report.failed.length === 1 ? "" : "s"} couldn't be reached`}
          confirmLabel="Assign the rest"
          onCancel={() => setReport(null)}
          onConfirm={() => commitAssignment(report.kept)}
        >
          <p>{`${report.kept.length} can be assigned. ${report.failed.length} did not answer, so they stay off this rule unless you retry them.`}</p>
          {report.failed.slice(0, 3).map((camera) => (
            <p key={camera.id}>{camera.name}</p>
          ))}
          {
            <button
              type="button"
              className="rule-guard__retry"
              onClick={() => {
                const next = new Set(revived);
                report.failed.forEach((camera) => next.add(camera.id));
                setRevived(next);
                commitAssignment([...report.kept, ...report.failed.map((camera) => camera.id)]);
              }}
            >
              Retry unreachable
            </button>
          }
        </RuleGuard>
      ) : null}
    </div>
  );
}

function Check({ on, mixed = false }) {
  return (
    <span className={["camera-sheet__check", on ? "is-on" : "", mixed ? "is-mixed" : ""].filter(Boolean).join(" ")}>
      {on ? <img src="/assets/alarm-rules/cameras/selection-check.svg" alt="" /> : mixed ? <i /> : null}
    </span>
  );
}

function TransferAction({label, icon, disabled, onClick}) {
  return <span className="camera-transfer__action" data-tooltip={label}>
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick}>
      <img src={`/assets/alarm-rules/cameras/transfer/${icon}.svg`} alt="" />
    </button>
  </span>;
}

function CameraTransferGrid({children, maxColumns}) {
  const ref = useRef(null);
  const [columns, setColumns] = useState(1);
  useLayoutEffect(() => {
    const grid = ref.current;
    if (!grid) return;
    const resize = new ResizeObserver(([entry]) => {
      setColumns(Math.max(1, Math.min(maxColumns, Math.floor((entry.contentRect.width + 16) / 190))));
    });
    resize.observe(grid);
    return () => resize.disconnect();
  }, [maxColumns]);
  return <div ref={ref} className="camera-transfer__grid" style={{gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`}}>
    {children}
  </div>;
}
