import { WorkspaceSectionMark } from "./WorkspaceNameField";
import useSheetContentTransition from "../hooks/useSheetContentTransition";
import { useReviewState, useReviewScope } from "../hooks/useReviewSession";
import { useEffect, useId, useRef, useState } from "react";
import ExceptionList from "./ExceptionList";
import NewExceptionSheet from "./NewExceptionSheet";
import RuleGuard from "./RuleGuard";
import { exceptionDates, exceptionHours, exceptionRecurrence } from "../data/alarm-workspace";

export default function ExceptionSheet({
  items: initialItems,
  availableItems = [],
  rules = [],
  onItemsChange: onApplyItems,
  initialDraft = null,
  initialLibrary = false,
  scheduleRanges = null,
  zone,
  namedSchedules = [],
  unavailableSchedules = [],
  onClose,
  onSave,
  leaving = false,
}) {
  useReviewScope("ExceptionSheet");
  const titleId = useId();
  const [items, onItemsChange] = useReviewState("ExceptionSheet:items", initialItems);
  const [baseline] = useState(() => JSON.stringify(initialItems));
  const dirty = JSON.stringify(items) !== baseline;
  const [editorDirty, setEditorDirty] = useState(false);
  const [libraryAttempted, setLibraryAttempted] = useState(false);
  const libraryErrorId = useId();
  const [exitAction, setExitAction] = useState(null);
  const askClose = () => {
    const libraryDirty = library && JSON.stringify([...libraryIds].sort()) !== JSON.stringify(items.filter(item => availableItems.some(entry => entry.id === item.id)).map(item => item.id).sort());
    if (dirty || editorDirty || libraryDirty) setExitAction(() => onClose);
    else onClose();
  };
  const applyItems = () => { onApplyItems(items); onSave(); };
  const [draft, setDraft] = useReviewState("ExceptionSheet:draft", initialDraft);
  const panelRef = useRef(null);
  const editorTitleId = useId();
  const [library, setLibrary] = useReviewState("ExceptionSheet:library", initialLibrary && availableItems.length > 0);
  const changeDraft = useSheetContentTransition(draft ?? (library ? "library" : null), (next) => {
    setLibrary(next === "library");
    setDraft(next === "library" ? null : next);
  }, panelRef, ".exception-sheet__body > *, .exception-new__col > *");
  const [libraryIds, setLibraryIds] = useState(() => items.filter(item => availableItems.some(entry => entry.id === item.id)).map(item => item.id));
  const changeLibrary = (open) => {
    setLibraryAttempted(false);
    if (open) setLibraryIds(items.filter(item => availableItems.some(entry => entry.id === item.id)).map(item => item.id));
    changeDraft(open && availableItems.length ? "library" : null);
  };
  const applyLibrary = () => {
    setLibraryAttempted(true);
    if(!libraryIds.length) return;
    const catalogIds = new Set(availableItems.map(item => item.id));
    onItemsChange([...items.filter(item => !catalogIds.has(item.id)), ...availableItems.filter(item => libraryIds.includes(item.id)).map(item => items.find(selected => selected.id === item.id) ?? item)]);
    changeLibrary(false);
  };
  const [dropShared, setDropShared] = useReviewState("ExceptionSheet:dropShared", null);

  const closeDraft = () => { setEditorDirty(false); changeDraft(null); };
  const askBack = () => { if (editorDirty) setExitAction(() => closeDraft); else closeDraft(); };

  useEffect(() => {
    if (draft || exitAction || dropShared) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape" && !event.defaultPrevented) { event.preventDefault(); if (library) changeLibrary(false); else askClose(); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [draft, library, dirty, exitAction, dropShared, onClose]);

  const sheetClass = [
    "exception-sheet exception-manager",
    leaving ? "is-leaving" : "",
  ].filter(Boolean).join(" ");

  return (
    <div className={sheetClass} role="presentation">
      <button type="button" className="exception-sheet__backdrop" aria-label="Close" onClick={askClose} />
      <section ref={panelRef} inert={exitAction||dropShared?true:undefined} className="exception-sheet__panel" role="dialog" aria-modal="true" aria-labelledby={draft ? editorTitleId : titleId}>
        {draft ? (
        <NewExceptionSheet
          embedded
          scopeMessage={availableItems.some(item=>item.id===draft.id) ? "Changes to this exception will apply to all rules using it." : undefined}
          onDirtyChange={setEditorDirty}
          titleId={editorTitleId}
          initial={draft.id ? draft : null}
          scheduleRanges={scheduleRanges}
          zone={zone}
          namedSchedules={namedSchedules}
          unavailableSchedules={unavailableSchedules}
          onBack={askBack}
          onClose={askClose}
          onSave={(next) => {
            onItemsChange(
              draft.id
                ? items.map((item) => (item.id === draft.id ? { ...next, id: draft.id } : item))
                : [...items, { ...next, id: crypto.randomUUID() }],
            );
            closeDraft();
          }}
        />
        ) : (
          <>
        <header className={library ? "exception-new__header exception-shared__header" : "event-sheet__header"}>
          {library ? (
            <button type="button" className="event-sheet__close" aria-label="Back" onClick={() => changeLibrary(false)}>
              <img src="/assets/alarm-rules/exceptions/back.svg" alt="" />
            </button>
          ) : null}
          <div className="event-sheet__intro">
            {!library ? <WorkspaceSectionMark summary kind="exceptions" tone="modal"/> : null}
            <div className="event-sheet__heading">
              <h2 id={titleId}>{library ? "Existing exceptions" : "Exceptions"}</h2>
            </div>
          </div>
          <button type="button" className="event-sheet__close" aria-label="Close" onClick={askClose}>
            <img src="/assets/alarm-rules/events/close.svg" alt="" />
          </button>
        </header>
        <div className="exception-sheet__body">
          {library ? (
            <div className="exception-shared">
              <p className="exception-shared__description">Assign an existing exception to this rule. Its dates and hours stay shared across assigned rules.</p>
              {availableItems.length ? <div className="exception-library">
                <div className="exception-library__head"><input type="checkbox" aria-label="Select all exceptions" checked={availableItems.length>0&&availableItems.every(item=>libraryIds.includes(item.id))} ref={node=>{if(node)node.indeterminate=libraryIds.length>0&&!availableItems.every(item=>libraryIds.includes(item.id));}} onChange={event=>setLibraryIds(event.target.checked?availableItems.map(item=>item.id):[])}/><span>Name</span><span>Dates</span><span>Time ranges</span><span>Recurrence</span><span>Rules using it</span></div>
                <div className="exception-library__rows">
                  {availableItems.map(item => {
                    const checked = libraryIds.includes(item.id);
                    const count = rules.filter(rule => rule.exceptions?.some(exception => exception.id === item.id)).length;
                    return <label key={item.id} className={`exception-library__row${checked ? ' is-selected' : ''}`}>
                      <input type="checkbox" aria-label={item.name} checked={checked} onChange={() => setLibraryIds(current => checked ? current.filter(id => id !== item.id) : [...current,item.id])}/>
                      <strong>{item.name}</strong>
                      <span className="workspace-dates">{exceptionDates(item).split(' · ').map(line=><span key={line}>{line}</span>)}</span>
                      <span className="workspace-dates">{exceptionHours(item).map((line,index)=><span key={index}>{line}</span>)}</span>
                      <span>{exceptionRecurrence(item)}</span>
                      <span>{count || 'Not assigned'}</span>
                    </label>;
                  })}
                </div>
              </div> : null}
              {!availableItems.length ? <p>No existing exceptions. Create a new exception for this rule.</p> : null}
            </div>
          ) : items.length ? (
            <ExceptionList
              items={items}
              zone={zone}
              onCreate={() => changeDraft({ id: null })}
              onEdit={changeDraft}
              onRemove={(id) => {
                const item = items.find((entry) => entry.id === id);
                if (item?.sharedName) {
                  setDropShared(item);
                  return;
                }
                onItemsChange(items.filter((entry) => entry.id !== id));
              }}
              onShared={availableItems.length ? () => changeLibrary(true) : undefined}
            />
          ) : (
            <div className="exception-sheet__empty">
              <div className="exception-sheet__message">
                <h3>No exceptions added</h3>
                <p>Manage special dates and holiday lists. The weekly schedule resumes after each exception.</p>
              </div>
              <div className="exception-sheet__choices">
                {availableItems.length ? <button type="button" onClick={() => changeLibrary(true)}>
                  Use shared exception list
                </button> : null}
                <button type="button" className="is-filled" onClick={() => changeDraft({ id: null })}>
                  New exception
                </button>
              </div>
            </div>
          )}
        </div>
        {library&&libraryAttempted&&!libraryIds.length?<p className="modal-validation" role="alert" id={libraryErrorId}>Select at least one exception.</p>:null}
        <div className="event-sheet__actions">
          <button type="button" className="event-sheet__cancel" onClick={library ? () => changeLibrary(false) : onClose}>
            Cancel
          </button>
          <button type="button" className={`event-sheet__save${library&&!libraryIds.length?' is-incomplete':''}`} aria-describedby={library&&libraryAttempted&&!libraryIds.length?libraryErrorId:undefined} onClick={library ? applyLibrary : applyItems}>
            {library ? `Assign exceptions (${libraryIds.length})` : "Apply exceptions"}
          </button>
        </div>
          </>
        )}
      </section>
      {exitAction?<RuleGuard title="Discard changes?" confirmLabel="Discard changes" cancelLabel="Keep editing" destructive onCancel={()=>setExitAction(null)} onConfirm={()=>{const action=exitAction;setExitAction(null);action();}}><p>Your changes to exceptions haven’t been applied. Discard them and leave?</p></RuleGuard>:null}
      {dropShared ? (
        <RuleGuard
          title={`Remove ${dropShared.name}?`}
          confirmLabel="Remove from this rule"
          onCancel={() => setDropShared(null)}
          onConfirm={() => {
            onItemsChange(items.filter((entry) => entry.id !== dropShared.id));
            setDropShared(null);
          }}
        >
          <p>
            {dropShared.sharedDetail
              ? `${dropShared.sharedDetail} Removing it here only takes it off this rule.`
              : `${dropShared.sharedName} stays in use by the other rules on that list. Removing it here only takes it off this rule.`}
          </p>
        </RuleGuard>
      ) : null}

    </div>
  );
}
