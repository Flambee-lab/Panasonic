import { useEffect, useId, useRef, useState } from 'react';
import {WorkspaceSectionMark} from './WorkspaceNameField';
import WorkspaceTooltip from './WorkspaceTooltip';

export function RuleCounts({rule}) {
  const events=rule.eventTypeIds?.length??0,cameras=rule.cameraIds?.length??0;
  return <><span>{events} event type{events===1?'':'s'}</span><span>{cameras} Camera{cameras===1?'':'s'}</span></>;
}
export function WorkspaceIconButton({icon,label,onClick,disabled=false}) {
  return <button type="button" className="workspace-icon-button" title={label} aria-label={label} disabled={disabled} onClick={onClick}><img src={`/assets/alarm-rules/workspace/${icon}.svg`} alt=""/></button>;
}
export function SummarySection({icon='alarm-rules',title,label,onEdit,children,id}) {
  return <section className="alarm-rule__section" id={id}><button type="button" className="alarm-rule__section-head" aria-label={label} onClick={onEdit}><WorkspaceSectionMark summary kind={icon}/><span>{title}</span><span className="alarm-rule__section-edit-label" aria-hidden="true">Edit</span><span className="alarm-rule__section-edit" aria-hidden="true"><img src="/assets/alarm-rules/edit.svg" alt=""/></span></button><div className="alarm-rule__section-body workspace-summary-body">{children}</div></section>;
}
export function ExpandableSummarySection({icon='alarm-rules',title,summary,headerNote,countLabel,label,editTooltip=label,onEdit,children,id,className='',bodyClassName='',defaultExpanded=false,resetKey,collapseOnChange=false,error}) {
  const contentId=useId();
  const toggleTipId=useId(),editTipId=useId();
  const toggleAnchor=useRef(null),editAnchor=useRef(null);
  const [hovered,setHovered]=useState(null),[focused,setFocused]=useState(null);
  const activeTip=hovered??focused;
  const tipEvents=kind=>({
    onPointerEnter:()=>setHovered(kind),onPointerLeave:()=>setHovered(null),
    onFocus:event=>setFocused(event.currentTarget.matches(':focus-visible')?kind:null),onBlur:()=>setFocused(null),
    onKeyDown:event=>{if(event.key==='Escape'&&activeTip){event.preventDefault();event.stopPropagation();setHovered(null);setFocused(null);}},
  });
  const [expanded,setExpanded]=useState(defaultExpanded);
  useEffect(()=>{if(collapseOnChange)setExpanded(false);},[resetKey,collapseOnChange]);
  return <section id={id} className={`alarm-rule__section workspace-disclosure${expanded?' is-expanded':''} ${className}`}>
    <div className="workspace-disclosure__header">
      <button type="button" className="workspace-disclosure__toggle" aria-expanded={expanded} aria-controls={contentId} aria-describedby={activeTip==='toggle'?toggleTipId:undefined} aria-label={`${expanded?'Collapse':'Expand'} ${title}`} {...tipEvents('toggle')} onClick={()=>setExpanded(value=>!value)}>
        <WorkspaceSectionMark summary kind={icon}/><strong>{title}</strong><span className="workspace-disclosure__summary" title={summary}>{summary}</span>
        {headerNote ? <span className="camera-support__header-note">{headerNote}</span> : null}<span ref={toggleAnchor} className="workspace-disclosure__badge"><span className="workspace-disclosure__count">{countLabel}</span><span className="workspace-disclosure__chevron" aria-hidden="true"><img src="/assets/alarm-rules/workspace/disclosure.svg" alt=""/></span></span>
      </button>
      <button type="button" className="workspace-disclosure__edit-target" aria-label={label} aria-describedby={activeTip==='edit'?editTipId:undefined} {...tipEvents('edit')} onClick={()=>{setHovered(null);setFocused(null);onEdit();}}><span ref={editAnchor} className="alarm-rule__section-edit workspace-disclosure__edit" aria-hidden="true"><img src="/assets/alarm-rules/edit.svg" alt=""/></span></button>
    </div>
    <div id={contentId} hidden={!expanded} className={`alarm-rule__section-body ${bodyClassName}`}>{children}</div>
    {error}
    {activeTip?<WorkspaceTooltip id={activeTip==='toggle'?toggleTipId:editTipId} anchor={activeTip==='toggle'?toggleAnchor:editAnchor}>{activeTip==='toggle'?(expanded?'Collapse details':'Expand details'):editTooltip}</WorkspaceTooltip>:null}
  </section>;
}
export function RuleAssignmentPicker({rules,ids,onSave,onClose}) {
  const [selected,setSelected]=useState(ids),[query,setQuery]=useState('');
  const checkboxPrefix=useId();
  const panel=useRef(null);
  useEffect(()=>{const previous=document.activeElement;panel.current?.querySelector('input')?.focus({preventScroll:true});const key=e=>{if(e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();onClose();}if(e.key==='Tab'){const nodes=[...panel.current.querySelectorAll('button:not(:disabled),input:not(:disabled)')];const i=nodes.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();nodes.at(-1)?.focus();}else if(!e.shiftKey&&i===nodes.length-1){e.preventDefault();nodes[0]?.focus();}}};document.addEventListener('keydown',key,true);return()=>{document.removeEventListener('keydown',key,true);if(previous?.isConnected)previous.focus();};},[onClose]);
  const shown=rules.filter(rule=>rule.name.toLowerCase().includes(query.toLowerCase()));
  const selectable=shown.filter(rule=>!rule.locked);
  const allSelected=selectable.length>0&&selectable.every(rule=>selected.includes(rule.id));
  return <div className="exception-sheet workspace-picker workspace-rule-picker" role="presentation">
    <button type="button" className="exception-sheet__backdrop" aria-label="Close" onClick={onClose}/>
    <section ref={panel} className="exception-sheet__panel workspace-picker__panel" role="dialog" aria-modal="true" aria-labelledby="assignment-title">
      <header className="event-sheet__header">
        <h2 id="assignment-title">Select affected rules</h2>
        <button type="button" className="event-sheet__close" aria-label="Close" onClick={onClose}><img src="/assets/alarm-rules/events/close.svg" alt=""/></button>
      </header>
      <div className="exception-sheet__body workspace-picker__body">
        <div className="workspace-picker__search"><img src="/assets/alarm-rules/cameras/search-selection.svg" alt=""/><input type="search" aria-label="Search alarm rules" placeholder="Search alarm rules" value={query} onChange={e=>setQuery(e.target.value)}/></div>
        <p>Choose which rules use this exception. Rules that are off keep their assignment.</p>
        <div className="workspace-rule-picker__table">
          <div className="exception-library__head">
            <input type="checkbox" aria-label="Select all rules" checked={allSelected} disabled={!selectable.length} ref={node=>{if(node)node.indeterminate=!allSelected&&selectable.some(rule=>selected.includes(rule.id));}} onChange={event=>setSelected(current=>event.target.checked?[...new Set([...current,...selectable.map(rule=>rule.id)])]:current.filter(id=>!selectable.some(rule=>rule.id===id)))}/>
            <span>Name</span><span>Status</span><span>Event types</span><span>Cameras</span>
          </div>
          <div className="exception-library__rows">
            {shown.map(rule=><label key={rule.id} htmlFor={`${checkboxPrefix}-${rule.id}`} className={`exception-library__row${selected.includes(rule.id)?' is-selected':''}${rule.locked?' is-locked':''}`}>
              <input id={`${checkboxPrefix}-${rule.id}`} aria-label={rule.name} type="checkbox" checked={selected.includes(rule.id)} disabled={Boolean(rule.locked)} onChange={()=>setSelected(current=>current.includes(rule.id)?current.filter(id=>id!==rule.id):[...current,rule.id])}/>
              <strong>{rule.name}</strong><span>{rule.locked||(rule.on?'On':'Off')}</span><RuleCounts rule={rule}/>
            </label>)}
          </div>
          {!shown.length?<p>No rules match your search.</p>:null}
        </div>
      </div>
      <footer className="event-sheet__actions"><button type="button" className="event-sheet__cancel" onClick={onClose}>Cancel</button><button type="button" className="event-sheet__save" onClick={()=>onSave(selected)}>Assign ({selected.length})</button></footer>
    </section>
  </div>;
}
