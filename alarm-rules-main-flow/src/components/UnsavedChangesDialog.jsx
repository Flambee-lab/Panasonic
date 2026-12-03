import { useEffect, useRef } from 'react';

export default function UnsavedChangesDialog({onDiscard,onKeep,onSave,onComplete,canSave=true,missingFields=[],subject='alarm rule'}) {
  const title=canSave?'Unsaved changes':'Leave without saving?';
  const message=canSave?`You have unsaved edits to this ${subject}. Do you want to save them before leaving?`:`Your changes won't be saved. To save this ${subject==='alarm rule'?'rule':subject}, complete the missing required fields:`;
  const panel=useRef(null);
  useEffect(()=>{
    const previous=document.activeElement;
    panel.current?.querySelector('[data-primary]')?.focus({preventScroll:true});
    const key=e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();onKeep();}
      if(e.key==='Tab'){
        const controls=[...panel.current.querySelectorAll('button:not(:disabled)')];
        const index=controls.indexOf(document.activeElement);
        if(e.shiftKey&&index<=0){e.preventDefault();controls.at(-1)?.focus();}
        else if(!e.shiftKey&&(index===controls.length-1||index<0)){e.preventDefault();controls[0]?.focus();}
      }
    };
    document.addEventListener('keydown',key,true);
    return()=>{document.removeEventListener('keydown',key,true);if(previous?.isConnected)previous.focus();};
  },[onKeep]);
  return <div className="workspace-guard workspace-unsaved" role="presentation">
    <button type="button" className="workspace-guard__backdrop" aria-label="Keep editing" onClick={onKeep}/>
    <section className="workspace-guard__panel" ref={panel} role="dialog" aria-modal="true" aria-labelledby="workspace-guard-title" aria-describedby="workspace-guard-message">
      <button className="workspace-guard__close" type="button" aria-label="Close" onClick={onKeep}><img src="/assets/alarm-rules/workspace/guard-close.svg" alt=""/></button>
      <div className="workspace-guard__copy"><h2 id="workspace-guard-title">{title}</h2><p id="workspace-guard-message">{message}{!canSave&&missingFields.length?<><br/><strong>{missingFields.join(", ")}.</strong></>:null}</p></div>
      <div className="workspace-guard__actions"><button className="is-danger" type="button" onClick={onDiscard}>{canSave?'Discard changes':'Discard and leave'}</button><button type="button" className="is-primary" data-primary onClick={canSave?onSave:(onComplete??onKeep)}>{canSave?'Save and leave':'Complete required fields'}</button></div>
    </section>
  </div>;
}
