import { useEffect, useId, useRef, useState } from 'react';
import {useReviewScope,useReviewState,useReviewScroll} from '../hooks/useReviewSession';
import {WORKSPACE_ZONE,exceptionDates,exceptionHours,exceptionRecurrence,exceptionClock} from '../data/alarm-workspace';
import NewExceptionSheet from './NewExceptionSheet';
import WorkspaceNameField, {WorkspaceSectionMark} from './WorkspaceNameField';
import UnsavedChangesDialog from './UnsavedChangesDialog';
import RuleGuard from './RuleGuard';
import {RuleAssignmentPicker,RuleCounts,ExpandableSummarySection} from './AlarmWorkspaceParts';

const initialRuleIds=(initial,rules)=>initial?rules.filter(rule=>rule.exceptions?.some(item=>item.id===initial.id)).map(rule=>rule.id):[];
const signature=(draft,ids)=>JSON.stringify({...draft,name:draft.name.trim(),assignedIds:[...ids].sort()});
export default function WorkspaceExceptionEditor({initial,rules,onSave,onClose,onDelete,onGoToRules,reviewStep}) {
  useReviewScope('WorkspaceExceptionEditor');
  const [draft,setDraft]=useReviewState('WorkspaceExceptionEditor:draft',()=>initial??{name:'',type:'hours',dates:[],ranges:[],repeatYearly:false,zone:WORKSPACE_ZONE});
  const [ids,setIds]=useReviewState('WorkspaceExceptionEditor:ids',()=>initialRuleIds(initial,rules));
  const [base]=useState(()=>signature(initial??{name:'',type:'hours',dates:[],ranges:[],repeatYearly:false,zone:WORKSPACE_ZONE},initialRuleIds(initial,rules)));
  const [goingToRules,setGoingToRules]=useState(false);
  const [summaryRevision,setSummaryRevision]=useState(0);
  const [editor,setEditor]=useState(reviewStep??null),[section,setSection]=useState('name'),[leaving,setLeaving]=useState(false),[attempted,setAttempted]=useState(false),[error,setError]=useState(''),[hot,setHot]=useState(null),[cursor,setCursor]=useState(null);
  const [menu,setMenu]=useState(false),[deleting,setDeleting]=useState(false);
  const body=useRef(null),name=useRef(null);
  const nameErrorId=useId();
  const nameError=error||(attempted&&!draft.name.trim()?'Enter a name for this exception.':'');
  useReviewScroll('WorkspaceExceptionEditor',body);
  const dirty=signature(draft,ids)!==base;
  const incomplete=!draft.name.trim()||!draft.dates.length||!draft.ranges.length||Boolean(error);
  const selected=rules.filter(rule=>ids.includes(rule.id));
  const askClose=()=>{if(dirty)setLeaving(true);else onClose();};
  useEffect(()=>{if(goingToRules){const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();setGoingToRules(false);}};document.addEventListener('keydown',key,true);return()=>document.removeEventListener('keydown',key,true);}if(editor||leaving||deleting)return;const key=e=>{if(e.key==='Escape'&&!e.defaultPrevented)askClose();};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key);},[editor,leaving,deleting,goingToRules,dirty]);
  useEffect(()=>{if(!dirty)return;const unload=e=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',unload);return()=>window.removeEventListener('beforeunload',unload);},[dirty]);
  const goTo=id=>{setSection(id);document.getElementById(`exception-summary-${id}`)?.scrollIntoView({block:'center',behavior:'smooth'});if(id==='name')name.current?.focus({preventScroll:true});};
  const save=(destination)=>{
    setAttempted(true);setLeaving(false);
    if(!draft.name.trim()){goTo('name');return;}
    if(!draft.dates.length||!draft.ranges.length){goTo('hours');return;}
    const result=onSave({...draft,name:draft.name.trim()},ids,{destination:destination==='rules'?'rules':'exceptions'});
    if(result?.ok===false){setError(result.message);goTo('name');}
  };
  const goToRules=()=>{
    if(!draft.name.trim()&&!draft.dates.length&&!draft.ranges.length){onGoToRules();return;}
    setAttempted(true);
    if(!draft.name.trim()){goTo('name');return;}
    if(!draft.dates.length||!draft.ranges.length){goTo('hours');return;}
    setGoingToRules(true);
  };
  return <main className={`alarm-rule alarm-rule--workspace is-actions workspace-exception-editor ${initial?'is-editing':'is-creating'}`}>
    <div className="alarm-rule__plane" inert={editor||leaving||deleting||goingToRules?true:undefined}>
      <button type="button" className="alarm-rule__close" aria-label="Close" onClick={askClose}><img src="/assets/alarm-rules/workspace/close.svg" alt=""/></button>
      <div className="alarm-rule__body" ref={body}>
        <section className="alarm-rule__card">
          <header className="alarm-rule__header"><div className="alarm-rule__heading"><h1><span>{initial?'Edit exception':'New exception'}</span>{initial&&draft.name.trim()?<><span className="workspace-breadcrumb">\</span><strong>{draft.name}</strong></>:null}</h1><p>Add exceptions to your Rules. Select specific dates and their specific time ranges to display alarms.</p></div>{initial?<div className="alarm-rule__kebab"><button type="button" aria-label="Exception actions" aria-expanded={menu} onClick={()=>setMenu(value=>!value)}><img src="/assets/alarm-rules/kebab.svg" alt=""/></button>{menu?<div className="alarm-rule__menu" role="menu"><button type="button" role="menuitem" className="is-danger" onClick={()=>{setMenu(false);setDeleting(true);}}>Delete exception</button></div>:null}</div>:null}</header>
          <div className="alarm-rule__review">{initial?<nav className="alarm-rule__nav" aria-label="Exception sections">{[['name','Name'],['hours','Dates & hours'],['rules','Affected rules']].map(([id,label])=><button key={id} type="button" className={section===id?'is-active':undefined} aria-current={section===id?'location':undefined} onClick={()=>goTo(id)}>{label}</button>)}</nav>:null}
          <div className="alarm-rule__review-main">
            <div id="exception-summary-name" className={initial&&section==='name'?'is-current':undefined}><WorkspaceNameField ref={name} label="Exception name" placeholder="Type an exception name" value={draft.name} invalid={Boolean(nameError)} describedBy={nameError?nameErrorId:undefined} onChange={e=>{setError('');setDraft(current=>({...current,name:e.target.value}));}}/>{nameError?<p id={nameErrorId} className="alarm-rule__field-error" role="alert">{nameError}</p>:null}</div>
            {draft.dates.length||draft.ranges.length?<ExpandableSummarySection icon="exceptions" id="exception-summary-hours" className={initial&&section==='hours'?'is-current':''} title="Dates & hours" summary={exceptionDates(draft)} countLabel={`${new Set(draft.dates).size} date${new Set(draft.dates).size===1?'':'s'} · ${draft.ranges.length} time range${draft.ranges.length===1?'':'s'}`} editTooltip="Edit dates & hours" label="Edit date-specific hours" onEdit={()=>setEditor('hours')} defaultExpanded={Boolean(initial)} collapseOnChange={!initial} resetKey={summaryRevision+JSON.stringify([draft.dates,draft.ranges,draft.repeatYearly])} bodyClassName="workspace-summary-body">
              <div className="workspace-exception-details"><div className="workspace-exception-details__head"><span>Time ranges</span><span>Dates</span><span>Time zone</span></div><div className="workspace-exception-details__row"><div>{exceptionHours(draft).map((line,index)=><button key={index} type="button" className={hot===index?'is-hot':undefined} onMouseEnter={()=>setHot(index)} onMouseLeave={()=>setHot(null)} onFocus={()=>setHot(index)} onBlur={()=>setHot(null)} onClick={()=>setEditor('hours')}>{line}</button>)}</div><div><span>{exceptionDates(draft)}</span><span>{exceptionRecurrence(draft)}</span></div><div>{draft.zone??WORKSPACE_ZONE}</div></div></div>
              <div className="workspace-exception-timeline" onMouseLeave={()=>{setCursor(null);setHot(null);}}><div className="workspace-exception-timeline__axis" aria-hidden="true">{Array.from({length:12},(_,index)=><span key={index} style={{left:`${index/12*100}%`}}>{index*2%12||12} {index<6?'AM':'PM'}</span>)}</div><button type="button" className="workspace-exception-timeline__track" aria-label="Edit exception time ranges" onClick={()=>setEditor('hours')} onMouseMove={e=>{const rect=e.currentTarget.getBoundingClientRect();const minute=Math.max(0,Math.min(1439,Math.round((e.clientX-rect.left)/rect.width*1440)));setCursor(minute);setHot(draft.ranges.findIndex(range=>minute>=range.start&&minute<Math.min(1440,range.end)));}}><span className="workspace-exception-timeline__bar">{draft.ranges.map((range,index)=><i key={index} className={hot===index?'is-hot':undefined} style={{left:`${range.start/1440*100}%`,width:`${(Math.min(1440,range.end)-range.start)/1440*100}%`}}/>)}</span>{cursor!==null?<span className="workspace-exception-timeline__cursor" style={{left:`${cursor/1440*100}%`}}><span>{exceptionClock(cursor)}</span></span>:null}</button></div>
            </ExpandableSummarySection>:<section id="exception-summary-hours" className={`alarm-rule__section is-empty${initial&&section==='hours'?' is-current':''}`}><div className="alarm-rule__add-shell"><button type="button" className="alarm-rule__add" onClick={()=>setEditor('hours')}><WorkspaceSectionMark kind="schedules"/><span className="workspace-add-icon" aria-hidden="true"/><span className="alarm-rule__add-label">Add dates & hours</span><span className="alarm-rule__pipe">|</span><span className="alarm-rule__hint">Set dates and time ranges for the alarms to be displayed when the exception is applied</span></button></div></section>}
            {attempted&&(!draft.dates.length||!draft.ranges.length)?<p className="alarm-rule__field-error" role="alert">Choose dates and add at least one time range.</p>:null}
            {!rules.length?<section id="exception-summary-rules" className={`alarm-rule__section is-empty workspace-no-rules-shell${initial&&section==='rules'?' is-current':''}`}><div className="workspace-no-rules"><span className="workspace-no-rules__mark"><WorkspaceSectionMark kind="rules-empty"/></span><span className="workspace-no-rules__title"><span aria-hidden="true">−</span>No alarm rules available</span><div className="workspace-no-rules__action"><p>To create an alarm rule to use in this exception</p><button type="button" onClick={goToRules}>go to Alarm Rules</button></div></div></section>:selected.length?<ExpandableSummarySection id="exception-summary-rules" className={initial&&section==='rules'?'is-current':''} title="Affected rules" countLabel={`${selected.length} rule${selected.length===1?'':'s'}`} summary={selected.map(rule=>rule.name).join(' · ')} label="Edit affected rules" onEdit={()=>setEditor('rules')} defaultExpanded={Boolean(initial)} collapseOnChange={!initial} resetKey={summaryRevision+JSON.stringify(ids)} bodyClassName="workspace-summary-body"><div className="workspace-affected-rules">{selected.map(rule=><div key={rule.id} className="workspace-affected-rule"><span><strong>{rule.name}</strong><small>{rule.on?'On':'Off'}</small></span><RuleCounts rule={rule}/></div>)}</div></ExpandableSummarySection>:<section id="exception-summary-rules" className={`alarm-rule__section is-empty${initial&&section==='rules'?' is-current':''}`}><div className="alarm-rule__add-shell"><button type="button" className="alarm-rule__add" onClick={()=>setEditor('rules')}><WorkspaceSectionMark kind="rules-empty"/><span className="workspace-add-icon" aria-hidden="true"/><span className="alarm-rule__add-label">Assign rules</span><span className="alarm-rule__pipe">|</span><span className="alarm-rule__hint">Select the alarm rules that use this exception</span><span className="workspace-optional">Optional</span></button></div></section>}
          </div></div>
        </section>
      </div>
      <footer className="alarm-rule__footer">{initial?<span className="workspace-save-scope">{ids.length?`Changes will apply to ${ids.length} rule${ids.length===1?'':'s'}.`:'This exception is not assigned to any rules.'}</span>:null}<button type="button" className="alarm-rule__back" onClick={askClose}>Cancel</button><button type="button" className={`alarm-rule__create${incomplete?' is-incomplete':''}`} onClick={save}>{initial?'Save changes':'Create Exception'}</button></footer>
    </div>
    {editor==='hours'?<NewExceptionSheet datesHoursOnly initial={draft} zone={draft.zone??WORKSPACE_ZONE} onBack={()=>setEditor(null)} onClose={()=>setEditor(null)} onSave={value=>{setSummaryRevision(revision=>revision+1);setDraft(value);setEditor(null);setSection('hours');}}/>:null}
    {editor==='rules'?<RuleAssignmentPicker rules={rules} ids={ids} onClose={()=>setEditor(null)} onSave={value=>{setSummaryRevision(revision=>revision+1);setIds(value);setEditor(null);setSection('rules');}}/>:null}
    {goingToRules?<RuleGuard title="Save exception before leaving?" confirmLabel="Save & go to Alarm Rules" cancelLabel="Stay here" onCancel={()=>setGoingToRules(false)} onConfirm={()=>{setGoingToRules(false);save('rules');}}><p>We’ll save this exception without assigning it, so you can use it when creating an alarm rule.</p></RuleGuard>:null}
    {deleting?<RuleGuard title="Delete exception?" confirmLabel="Delete" destructive cancelLabel="Keep it" onCancel={()=>setDeleting(false)} onConfirm={onDelete}><p>Are you sure you want to delete <strong>“{draft.name}”</strong>?</p><p>{ids.length?`This exception will be removed from ${ids.length} assigned rule${ids.length===1?'':'s'}.`:null}</p></RuleGuard>:null}
    {leaving?<UnsavedChangesDialog subject="exception" canSave={Boolean(draft.name.trim()&&draft.dates.length&&draft.ranges.length&&!error)} missingFields={[(!draft.name.trim()||error)&&'Name',!draft.dates.length&&'Dates',!draft.ranges.length&&'Time ranges'].filter(Boolean)} onComplete={()=>{setLeaving(false);setAttempted(true);requestAnimationFrame(()=>goTo(!draft.name.trim()||error?'name':'hours'));}} onKeep={()=>setLeaving(false)} onDiscard={onClose} onSave={save}/>:null}
  </main>;
}
