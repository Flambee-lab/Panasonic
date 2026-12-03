import {useEffect,useId,useRef} from 'react';

export default function RuleGuard({ title, children, confirmLabel, destructive = false, cancelLabel = "Go back", onConfirm, onCancel }) {
  const panel=useRef(null),titleId=useId(),previousFocus=useRef(document.activeElement);
  const cancel=useRef(onCancel);cancel.current=onCancel;
  useEffect(()=>{
    const previous=previousFocus.current;
    panel.current?.querySelector('.event-sheet__cancel')?.focus();
    const key=event=>{
      if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();cancel.current();}
      if(event.key==='Tab'){
        const controls=[...panel.current.querySelectorAll('button:not(:disabled)')];
        const index=controls.indexOf(document.activeElement);
        if(event.shiftKey&&index<=0){event.preventDefault();controls.at(-1)?.focus();}
        else if(!event.shiftKey&&(index<0||index===controls.length-1)){event.preventDefault();controls[0]?.focus();}
      }
    };
    document.addEventListener('keydown',key,true);
    return()=>{document.removeEventListener('keydown',key,true);requestAnimationFrame(()=>{if(previous?.isConnected)previous.focus();});};
  },[]);
  return (
    <div className="rule-guard" role="presentation">
      <button type="button" className="rule-guard__backdrop" aria-label="Close" onClick={onCancel} />
      <section ref={panel} className="rule-guard__panel" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <h2 id={titleId}>{title}</h2>
        <div className="rule-guard__body">{children}</div>
        <div className="rule-guard__actions">
          <button type="button" className="event-sheet__cancel" onClick={onCancel}>
            {cancelLabel}
          </button>
          {confirmLabel ? (
            <button type="button" className={`event-sheet__save${destructive ? " is-danger" : ""}`} onClick={onConfirm}>
              {confirmLabel}
            </button>
          ) : null}
        </div>
      </section>
    </div>
  );
}
