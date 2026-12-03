import { useCallback, useEffect, useRef, useState } from 'react';
import { useReviewScope, useReviewState } from '../hooks/useReviewSession';
import { alarmReviewCase } from '../utils/alarmReviewCases';
import { WORKSPACE_RULES, WORKSPACE_EXCEPTIONS, exceptionDates, exceptionHours, exceptionRecurrence, exceptionsFromRules } from '../data/alarm-workspace';
import LiveEventsScreen from './LiveEventsScreen';
import NewAlarmRule from './NewAlarmRule';
import WorkspaceExceptionEditor from './WorkspaceExceptionEditor';
import WorkspaceToast from './WorkspaceToast';
import RuleGuard from './RuleGuard';
import { WorkspaceIconButton } from './AlarmWorkspaceParts';
import '../styles/alarm-workspace.css';

const review = import.meta.env.DEV ? alarmReviewCase(new URLSearchParams(location.search).get('review'), WORKSPACE_RULES[0]) : null;
export default function AlarmRulesAccess() {
  useReviewScope('AlarmRulesAccess');
  const direct = new URLSearchParams(location.search).get('section');
  const [open,setOpen] = useReviewState('AlarmRulesAccess:rulesOpen',Boolean(direct));
  const [tab,setTab] = useReviewState('AlarmRulesAccess:workspaceTab',direct==='exceptions'?'exceptions':'rules');
  const [rules,setRules] = useReviewState('AlarmRulesAccess:workspaceRules:v3',review?.noRules?[]:review?.emptyLibrary?[{...review.rule,exceptions:[]}]:review?[review.rule,...WORKSPACE_RULES]:WORKSPACE_RULES);
  const [library,setLibrary] = useReviewState('AlarmRulesAccess:workspaceExceptions:v3',review?.emptyLibrary?[]:WORKSPACE_EXCEPTIONS);
  const [editor,setEditor] = useReviewState('AlarmRulesAccess:workspaceEditor',review?.editor??(review?{kind:'rule',id:review.rule.id}:null));
  const deletedExceptionIds=useRef(new Set()),deletedRules=useRef(new Map());
  const [deleting,setDeleting] = useState(null),[notices,setNotices] = useState([]);
  const dismissNotice=useCallback(id=>setNotices(current=>{const notice=current.find(item=>item.id===id);notice?.onExpire?.();return current.filter(item=>item.id!==id);}),[]);
  const showNotice=(message,undo,onExpire)=>setNotices(current=>[...current,{id:crypto.randomUUID(),message,undo,onExpire}]);
  const undoNotice=notice=>{notice.undo();dismissNotice(notice.id);};
  // Remove the retired demo fixture from previously saved review sessions too.
  useEffect(()=>{
    setRules(current=>current.some(rule=>rule.id==='audio'&&rule.locked)?current.filter(rule=>!(rule.id==='audio'&&rule.locked)):current);
  },[]);
  const exceptionCatalog=exceptionsFromRules(library,rules);
  const catalogRef=useRef(exceptionCatalog);catalogRef.current=exceptionCatalog;
  const effectiveRules=rules;
  const visibleExceptions=exceptionCatalog;
  const empty=tab==='rules'?!effectiveRules.length:!visibleExceptions.length;
  const assigned=item=>rules.filter(rule=>rule.exceptions?.some(e=>e.id===item.id));
  const askClose=()=>setOpen(false);
  useEffect(()=>{if(!open||editor||deleting)return;const key=e=>{if(e.key==='Escape')askClose();};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key);},[open,editor,deleting]);
  const toggle=rule=>{
    const on=!rule.on;
    setRules(current=>current.map(item=>item.id===rule.id?{...item,on}:item));
    showNotice(`“${rule.name}” turned ${on?'on':'off'}.`);
  };
  const deleteItem=(kind,id)=>{
    if(kind==='rule'){
      const index=rules.findIndex(rule=>rule.id===id),item=rules[index];
      if(!item)return;
      deletedRules.current.set(id,item);
      setLibrary(exceptionCatalog);
      setRules(current=>current.filter(rule=>rule.id!==id));
      showNotice(`“${item.name}” deleted.`,()=>{
        const snapshot=deletedRules.current.get(id)??item;
        deletedRules.current.delete(id);
        setRules(current=>{
          if(current.some(rule=>rule.id===id))return current;
          const restored=[...current];restored.splice(Math.min(index,restored.length),0,{...snapshot,exceptions:(snapshot.exceptions??[]).filter(exception=>!deletedExceptionIds.current.has(exception.id)).map(exception=>catalogRef.current.find(current=>current.id===exception.id)??exception)});return restored;
        });
      },()=>deletedRules.current.delete(id));
    }else{
      const index=exceptionCatalog.findIndex(item=>item.id===id),item=exceptionCatalog[index];
      if(!item)return;
      deletedExceptionIds.current.add(id);
      const assignments=[...rules,...deletedRules.current.values()].flatMap(rule=>{
        const index=(rule.exceptions??[]).findIndex(exception=>exception.id===id);
        return index<0?[]:[{ruleId:rule.id,index,item:rule.exceptions[index]}];
      });
      setLibrary(exceptionCatalog.filter(exception=>exception.id!==id));
      setRules(current=>current.map(rule=>({...rule,exceptions:(rule.exceptions??[]).filter(exception=>exception.id!==id)})));
      showNotice(`“${item.name}” deleted.`,()=>{
        deletedExceptionIds.current.delete(id);
        for(const [ruleId,rule] of deletedRules.current){
          const assignment=assignments.find(entry=>entry.ruleId===ruleId);
          if(assignment&&!rule.exceptions?.some(exception=>exception.id===id)){
            const exceptions=[...(rule.exceptions??[])];exceptions.splice(Math.min(assignment.index,exceptions.length),0,assignment.item);
            deletedRules.current.set(ruleId,{...rule,exceptions});
          }
        }
        setLibrary(current=>{if(current.some(exception=>exception.id===id))return current;const restored=[...current];restored.splice(Math.min(index,restored.length),0,item);return restored;});
        setRules(current=>current.map(rule=>{
          const assignment=assignments.find(entry=>entry.ruleId===rule.id);
          if(!assignment||rule.exceptions?.some(exception=>exception.id===id))return rule;
          const exceptions=[...(rule.exceptions??[])];exceptions.splice(Math.min(assignment.index,exceptions.length),0,assignment.item);return {...rule,exceptions};
        }));
      });
    }
    setDeleting(null);setEditor(null);setOpen(true);
    if(kind==='exception')setTab('exceptions');
  };
  const saveRule=draft=>{
    const id=editor.id??crypto.randomUUID();
    if(rules.some(rule=>rule.id!==id&&rule.name.trim().toLowerCase()===draft.name.trim().toLowerCase()))return {ok:false,message:'Another alarm rule already uses this name. Choose a different name.'};
    const exceptions=draft.exceptions??[];
    const definitions = new Map(exceptions.map(item=>[item.id,item]));
    setRules(current=>{
      const updated=current.map(rule=>rule.id===id?{...rule,...draft,exceptions,revision:(rule.revision??0)+1}:{...rule,exceptions:(rule.exceptions??[]).map(item=>definitions.get(item.id)??item)});
      return editor.id?updated:[...updated,{...draft,id,on:true,exceptions,revision:1}];
    });
    setLibrary([...new Map([...exceptionCatalog,...exceptions].map(item=>[item.id,item])).values()]);
    setEditor(null);setOpen(true);showNotice(editor.id?'Changes saved':'Alarm rule created');return {ok:true};
  };
  const saveException=(draft,ids,{destination='exceptions'}={})=>{
    const id=editor.id??crypto.randomUUID();
    if(exceptionCatalog.some(item=>item.id!==id&&item.name.trim().toLowerCase()===draft.name.trim().toLowerCase()))return {ok:false,message:'Another exception already uses this name. Choose a different name.'};
    const next={...draft,id};
    setLibrary(current=>[...current.filter(item=>item.id!==id),next]);
    setRules(current=>current.map(rule=>{const existing=(rule.exceptions??[]).some(item=>item.id===id);if(rule.locked)return rule;const entries=(rule.exceptions??[]).filter(item=>item.id!==id);if(ids.includes(rule.id))entries.push(next);return existing||ids.includes(rule.id)?{...rule,exceptions:entries,revision:(rule.revision??0)+1}:rule;}));
    setEditor(null);setTab(destination);setOpen(true);showNotice('Changes saved');return {ok:true};
  };
  const deleteEditedRule=()=>deleteItem('rule',editor.id);
  const deleteEditedException=()=>deleteItem('exception',editor.id);
  const editingRule=editor?.kind==='rule'?rules.find(rule=>rule.id===editor.id):null;
  const editingException=editor?.kind==='exception'?exceptionCatalog.find(item=>item.id===editor.id):null;
  return <>
    {editor?.kind==='rule'?<NewAlarmRule key={editor.id??'new-rule'} initial={editingRule} rules={effectiveRules} exceptionCatalog={visibleExceptions} reviewCase={review?.rule.id===editor.id?review:null} onClose={()=>{setEditor(null);setOpen(true);}} onCreate={saveRule} onDelete={editor.id?deleteEditedRule:undefined}/>:null}
    {editor?.kind==='exception'?<WorkspaceExceptionEditor key={editor.id??'new-exception'} initial={review?.duplicateName&&editingException?{...editingException,name:'Christmas hours'}:editingException} reviewStep={review?.exceptionStep} rules={effectiveRules} onDelete={editor.id?deleteEditedException:undefined} onSave={saveException} onGoToRules={()=>{setEditor(null);setTab('rules');setOpen(true);}} onClose={()=>{setEditor(null);setOpen(true);}}/>:null}
    <div hidden={Boolean(editor)||open}><LiveEventsScreen onOpenAlarmRules={()=>setOpen(true)}/></div>
    {open&&!editor?<main className="alarm-workspace">
      <div className="alarm-workspace__plane" inert={deleting?true:undefined}>
        <button type="button" className="alarm-workspace__back" aria-label="Back to Live Events" onClick={askClose}><img src="/assets/alarm-rules/workspace/back.svg" alt=""/></button>
        <div className="alarm-workspace__scroll"><div className="alarm-workspace__content">
          <header className="alarm-workspace__header"><span className="alarm-workspace__mark"><img src="/assets/alarm-rules/sections/alarm-rules.svg" alt=""/></span><h1>Alarm Rules</h1></header>
          <div className="alarm-workspace__tabs" role="tablist" aria-label="Alarm Rules sections">{[['rules','Rules',effectiveRules.length],['exceptions','Exceptions',visibleExceptions.length]].map(([id,label,count])=><button key={id} type="button" id={`workspace-tab-${id}`} role="tab" aria-selected={tab===id} aria-controls={`workspace-panel-${id}`} tabIndex={tab===id?0:-1} onKeyDown={event=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();const next=event.key==='Home'?'rules':event.key==='End'?'exceptions':tab==='rules'?'exceptions':'rules';setTab(next);document.getElementById(`workspace-tab-${next}`)?.focus();}}} onClick={()=>setTab(id)}>{label}{tab!==id?<span className="alarm-workspace__count">{count}</span>:null}</button>)}</div>
          <section role="tabpanel" id={`workspace-panel-${tab}`} aria-labelledby={`workspace-tab-${tab}`}>
            {!empty?<div className="alarm-workspace__intro"><p>{tab==='rules'?'Create rules that specify which events and cameras trigger alarms in Live Events and when.':'Add exceptions to your Rules. Select specific dates and their specific time ranges to display alarms.'}</p>{!empty?<button className="alarm-workspace__new" type="button" onClick={()=>setEditor({kind:tab==='rules'?'rule':'exception'})}>{tab==='rules'?'New Alarm Rule':'New exception'}</button>:null}</div>:null}
            {empty?<div className="exception-sheet__empty workspace-empty"><div className="exception-sheet__message"><h2>{tab==='rules'?'No alarm rules yet':'No exceptions yet'}</h2><p>{tab==='rules'?'Create rules that specify which events and cameras trigger alarms in Live Events and when.':'Add exceptions to your Rules. Select specific dates and their specific time ranges to display alarms.'}</p></div><div className="exception-sheet__choices"><button type="button" className="is-filled" onClick={()=>setEditor({kind:tab==='rules'?'rule':'exception'})}>{tab==='rules'?'New Alarm Rule':'New exception'}</button></div></div>:<div className="alarm-workspace__table-scroll">{tab==='rules'?<div className="alarm-workspace__rules" role="table" aria-label="Alarm rules">
              <div className="workspace-rule-head" role="row"><span role="columnheader">Status</span><span role="columnheader">Name</span><span role="columnheader">Event types</span><span role="columnheader">Cameras</span><span role="columnheader" className="sr-only">Actions</span></div>
              {effectiveRules.map(rule=><div key={rule.id} className="workspace-rule-row" role="row" data-rule-id={rule.id}><span role="cell"><button className={`workspace-switch${rule.on?' is-on':''}`} type="button" role="switch" aria-checked={Boolean(rule.on)} aria-label={rule.name} disabled={Boolean(rule.locked)} title={rule.locked||`Turn ${rule.name} ${rule.on?'off':'on'}`} onClick={()=>toggle(rule)}><span><img src={`/assets/alarm-rules/workspace/switch-${rule.on?'on':'off'}.svg`} alt=""/></span></button></span><span role="cell" className="workspace-rule-name"><strong>{rule.name}</strong><small>{rule.on?'On':'Off'}</small>{rule.locked?<small className="workspace-lock-note">{rule.locked}</small>:null}</span><span role="cell">{rule.eventTypeIds?.length??0} event type{rule.eventTypeIds?.length===1?'':'s'}</span><span role="cell">{rule.cameraIds?.length??0} Camera{rule.cameraIds?.length===1?'':'s'}</span><span role="cell" className="workspace-row-actions"><WorkspaceIconButton icon="edit" label={`Edit ${rule.name}`} disabled={Boolean(rule.locked)} onClick={()=>setEditor({kind:'rule',id:rule.id})}/><WorkspaceIconButton icon="delete" label={`Delete ${rule.name}`} disabled={Boolean(rule.locked)} onClick={()=>setDeleting({kind:'rule',id:rule.id,name:rule.name})}/></span></div>)}
            </div>:<div className="alarm-workspace__exceptions" role="table" aria-label="Exceptions">
              <div className="workspace-exception-head" role="row">{['Name','Dates & hours','Recurrence','Rules using it','Actions'].map((label,i)=><span role="columnheader" className={i===4?'sr-only':undefined} key={label}>{label}</span>)}</div>
              {visibleExceptions.map(item=><div className="workspace-exception-row" role="row" key={item.id} data-exception-id={item.id}><strong role="cell">{item.name}</strong><span role="cell" className="workspace-dates"><span>{exceptionDates(item)}</span>{exceptionHours(item).map((line,i)=><span key={i}>{line}</span>)}</span><span role="cell">{exceptionRecurrence(item)}</span><span role="cell"><button type="button" className="workspace-usage" title={assigned(item).map(rule=>rule.name).join(', ')||'No rules assigned'} aria-label={`View ${assigned(item).length} rules using ${item.name}`} onClick={()=>setEditor({kind:'exception',id:item.id,section:'rules'})}>{assigned(item).length||'Not assigned'}</button></span><span role="cell" className="workspace-row-actions"><WorkspaceIconButton icon="edit" label={`Edit ${item.name}`} onClick={()=>setEditor({kind:'exception',id:item.id})}/><WorkspaceIconButton icon="delete" label={`Delete ${item.name}`} onClick={()=>setDeleting({kind:'exception',id:item.id,name:item.name,count:assigned(item).length})}/></span></div>)}
            </div>}</div>}
          </section>
        </div></div>
      </div>
      {deleting?<RuleGuard title={deleting.kind==='rule'?'Delete alarm rule?':'Delete exception?'} cancelLabel="Keep it" confirmLabel="Delete" destructive onCancel={()=>setDeleting(null)} onConfirm={()=>deleteItem(deleting.kind,deleting.id)}><p>Are you sure you want to delete <strong>“{deleting.name}”</strong>?</p><p>{deleting.kind==='exception'?`This exception will be removed from ${deleting.count} assigned rule${deleting.count===1?'':'s'}.`:null}</p></RuleGuard>:null}
    </main>:null}
    <div className="workspace-toasts">{notices.map(notice=><WorkspaceToast key={notice.id} notice={notice} onDismiss={dismissNotice} onUndo={undoNotice}/>)}</div>
  </>;
}
