import { useEffect, useId, useRef, useState } from 'react';
import ExceptionTimeRanges from './ExceptionTimeRanges';

const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const key=d=>`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const date=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m,d);};
function dateRange(start,end) {
  const a=date(start),b=date(end),from=a<b?a:b,to=a<b?b:a,next=new Set();
  for(let day=new Date(from);day<=to;day.setDate(day.getDate()+1))next.add(key(day));
  return next;
}
function calendar(cursor){const first=new Date(cursor.getFullYear(),cursor.getMonth(),1);const count=Math.ceil((first.getDay()+new Date(cursor.getFullYear(),cursor.getMonth()+1,0).getDate())/7)*7;return Array.from({length:count},(_,i)=>new Date(cursor.getFullYear(),cursor.getMonth(),1-first.getDay()+i));}
export default function NewExceptionLayout({initial=null,zone,onSave,onBack,onClose,embedded=false,titleId:providedTitle,leaving=false,RangeDialog,scopeMessage,datesHoursOnly=false,onDirtyChange}) {
  const id=useId(),titleId=providedTitle??id;
  const [name,setName]=useState(initial?.name??''),[ranges,setRanges]=useState(initial?.ranges??[]);
  const [selected,setSelected]=useState(()=>new Set(initial?.dates??[]));
  const [cursor,setCursor]=useState(()=>{const d=initial?.dates?.length?date(initial.dates[0]):new Date();return new Date(d.getFullYear(),d.getMonth(),1);});
  const [repeat,setRepeat]=useState(initial?.repeatYearly??true),[mode,setMode]=useState('single'),[anchor,setAnchor]=useState(null);
  const [rangeHover,setRangeHover]=useState(null);
  const previewing=mode==='range'&&anchor!==null&&rangeHover!==null;
  const visibleDates=previewing?dateRange(anchor,rangeHover):selected;
  const input=useRef(null),body=useRef(null);
  const [attempted,setAttempted]=useState(false);
  const dirty=JSON.stringify([name,ranges,[...selected].sort(),repeat])!==JSON.stringify([initial?.name??'',initial?.ranges??[],[...(initial?.dates??[])].sort(),initial?.repeatYearly??true]);
  useEffect(()=>{onDirtyChange?.(dirty);},[dirty,onDirtyChange]);
  const errors={name:attempted&&!datesHoursOnly&&!name.trim(),hours:attempted&&!ranges.length,dates:attempted&&(!selected.size||Boolean(anchor))};
  const save=()=>{
    setAttempted(true);
    if((!datesHoursOnly&&!name.trim())||!selected.size||!ranges.length||anchor){
      requestAnimationFrame(()=>{const target=body.current?.querySelector('[aria-invalid="true"]');target?.focus({preventScroll:true});target?.scrollIntoView({block:'nearest'});});return;
    }
    onSave({...initial,name:datesHoursOnly?(initial?.name??''):name.trim(),dates:[...selected].sort((a,b)=>date(a)-date(b)),repeatYearly:repeat,type:'hours',ranges,zone:initial?.zone??zone});
  };
  useEffect(()=>{const target=datesHoursOnly?body.current?.querySelector('.exception-timeline__track'):input.current;target?.focus({preventScroll:true});},[datesHoursOnly]);
  useEffect(()=>{const escape=e=>{if(e.key==='Escape'&&!e.defaultPrevented)onBack();};document.addEventListener('keydown',escape);return()=>document.removeEventListener('keydown',escape);},[onBack]);
  const choose=day=>{
    const value=key(day);
    setRangeHover(null);
    if(mode==='range') {
      if(!anchor){setAnchor(value);setSelected(new Set([value]));}
      else {setSelected(dateRange(anchor,value));setAnchor(null);}
    } else setSelected(current=>{const next=new Set(current);if(next.has(value))next.delete(value);else next.add(value);return next;});
    if(day.getMonth()!==cursor.getMonth()||day.getFullYear()!==cursor.getFullYear())setCursor(new Date(day.getFullYear(),day.getMonth(),1));
  };
  const incomplete=(!datesHoursOnly&&!name.trim())||!selected.size||!ranges.length||Boolean(anchor);
  const numberedHeading=(number,label)=><><span className="exception-layout__step">{number}.</span><span>{label}</span></>;
  const content=<>
    <header className="exception-new__header">
      <button type="button" className="event-sheet__close" aria-label="Back" onClick={onBack}><img src="/assets/alarm-rules/exceptions/back.svg" alt=""/></button>
      {datesHoursOnly?<div className="exception-layout__heading"><h2 id={titleId}>Dates &amp; hours</h2><p>Choose the dates and time ranges when alarms should appear for this exception.</p></div>:<h2 id={titleId}>{initial?.id?(scopeMessage?'Edit existing exception':'Edit exception'):'New exception'}</h2>}
      <button type="button" className="event-sheet__close" aria-label="Close" onClick={onClose}><img src="/assets/alarm-rules/events/close.svg" alt=""/></button>
    </header>
    {scopeMessage?<p className="exception-shared__scope"><img src="/assets/alarm-rules/exceptions/info.svg" alt=""/>{scopeMessage}</p>:null}
    <div className="exception-layout__body" ref={body}>
      <div className="exception-layout__left">
        {!datesHoursOnly?<section className={`exception-layout__name${errors.name?' is-invalid':''}`} aria-label="Exception name">
          <div><h3 className="exception-layout__section-title">{numberedHeading(1,'Exception name')}</h3>
            <p className="exception-layout__hint">Choose a name that describes its intended use, such as a holiday or an early closing.</p>
            <div className="exception-layout__name-input"><input ref={input} data-sheet-autofocus aria-label="Exception name" aria-invalid={errors.name||undefined} aria-describedby={errors.name?`${id}-name-error`:undefined} placeholder="Type a name" value={name} onChange={e=>setName(e.target.value)}/></div>
          </div>
          {errors.name?<p className="exception-layout__error" id={`${id}-name-error`} role="alert">Add a name for the exception</p>:null}
        </section>:null}
        <section className={`exception-layout__hours${errors.hours?' is-invalid':''}`} aria-label="Exception time ranges"><div className="exception-layout__hours-content"><h3 className="exception-layout__section-title">{datesHoursOnly?'Time ranges':numberedHeading(2,'Exception time ranges')}</h3><p className="exception-layout__hint">Event alarms will appear only during the time ranges added below.</p><ExceptionTimeRanges ranges={ranges} onChange={setRanges} RangeDialog={RangeDialog} invalid={errors.hours} describedBy={errors.hours?`${id}-hours-error`:undefined}/></div>{errors.hours?<p className="exception-layout__error" id={`${id}-hours-error`} role="alert">Add at least one time range</p>:null}</section>
      </div>
      <aside className="exception-layout__right">
        <section className={`exception-layout__dates${errors.dates?' is-invalid':''}`} aria-label="Exception dates"><div className="exception-layout__dates-content">
          <div className="exception-layout__dates-heading"><h3 className="exception-layout__section-title">{datesHoursOnly?'Dates':numberedHeading(3,'Exception dates')}</h3><button type="button" disabled={!selected.size} onClick={()=>{setSelected(new Set());setAnchor(null);setRangeHover(null);}}>Clear ({selected.size})</button></div>
          <p className="exception-layout__hint">Dates the exception will be applied to.</p>
          <div className="exception-layout__tabs" role="tablist" aria-label="Date selection mode">
            <button type="button" role="tab" aria-selected={mode==='single'} onClick={()=>{setMode('single');setAnchor(null);setRangeHover(null);}}>Single dates</button>
            <button type="button" role="tab" aria-selected={mode==='range'} onClick={()=>{setMode('range');setAnchor(null);setRangeHover(null);}}>Date range</button>
          </div>
          <div className="exception-new__cal">
            <div className="exception-new__month">
              <button type="button" aria-label="Previous month" onClick={()=>setCursor(d=>new Date(d.getFullYear(),d.getMonth()-1,1))}><img src="/assets/alarm-rules/exceptions/chevron-left.svg" alt=""/></button>
              <p>{MONTHS[cursor.getMonth()]} {cursor.getFullYear()}</p>
              <button type="button" className="is-next" aria-label="Next month" onClick={()=>setCursor(d=>new Date(d.getFullYear(),d.getMonth()+1,1))}><img src="/assets/alarm-rules/exceptions/chevron-right.svg" alt=""/></button>
            </div>
            <div className="exception-new__week" aria-hidden="true">{['S','M','T','W','T','F','S'].map((d,i)=><span key={i}>{d}</span>)}</div>
            <div className="exception-new__days" role="group" tabIndex={-1} aria-label="Choose exception dates" aria-invalid={errors.dates||undefined} aria-describedby={errors.dates?`${id}-dates-error`:undefined} onPointerLeave={()=>setRangeHover(null)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setRangeHover(null);}}>{calendar(cursor).map(day=>{
              const value=key(day),pressed=selected.has(value);
              const previous=new Date(day),next=new Date(day);
              previous.setDate(day.getDate()-1);next.setDate(day.getDate()+1);
              const inRange=mode==='range'&&visibleDates.has(value);
              const classes=[day.getMonth()!==cursor.getMonth()?'is-outside':'',inRange?'is-range-day':'',inRange&&!visibleDates.has(key(previous))?'is-range-start':'',inRange&&!visibleDates.has(key(next))?'is-range-end':'',previewing&&value===rangeHover?'is-range-preview-end':''].filter(Boolean).join(' ');
              return <button key={value} type="button" className={classes||undefined} aria-pressed={pressed} aria-label={`${MONTHS[day.getMonth()]} ${day.getDate()}, ${day.getFullYear()}`} onPointerEnter={()=>{if(mode==='range'&&anchor)setRangeHover(value);}} onFocus={()=>{if(mode==='range'&&anchor)setRangeHover(value);}} onClick={()=>choose(day)}>{day.getDate()}</button>;
            })}</div>
          </div>
          <button type="button" className="exception-layout__repeat" aria-pressed={repeat} onClick={()=>setRepeat(v=>!v)}>{repeat?<img src="/assets/alarm-rules/exceptions/check.svg" alt=""/>:<span className="exception-new__check-off"/>}Repeats yearly</button>
          <span className="exception-layout__sr" role="status">{mode==='range'&&anchor?'Select the end date for this range.':`${selected.size} dates selected.`}</span>
          </div>{errors.dates?<p className="exception-layout__error" id={`${id}-dates-error`} role="alert">{anchor?'Select an end date for this range':'Add at least one date'}</p>:null}
        </section>
      </aside>
    </div>
    <div className="event-sheet__actions exception-new__actions exception-actions"><button type="button" className="event-sheet__cancel" onClick={onBack}>Cancel</button><button type="button" className={`event-sheet__save${incomplete?' is-incomplete':''}`} onClick={save}>{datesHoursOnly?'Apply dates & hours':'Save Exception'}</button></div>
  </>;
  if(embedded)return <div className={`exception-layout exception-layout--embedded${datesHoursOnly?' is-dates-hours':''}`}>{content}</div>;
  return <div className={`exception-sheet is-stacked exception-layout${datesHoursOnly?' is-dates-hours':''}${leaving?' is-leaving':''}`} role="presentation"><button type="button" className="exception-sheet__backdrop" aria-label="Close" onClick={onClose}/><section className="exception-sheet__panel" role="dialog" aria-modal="true" aria-labelledby={titleId}>{content}</section></div>;
}
