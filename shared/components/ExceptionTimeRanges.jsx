import { useEffect, useRef, useState } from 'react';
import ScheduleEmptyOutline from './ScheduleEmptyOutline';
import { scheduleTimelineBounds } from '../utils/schedule-timeline';
import { snapScheduleMinute, snapScheduleRange } from '../utils/snap-schedule-range';
import { mergeTimeRange } from '../utils/merge-time-range';
import { timeRangeDuration } from '../utils/time-range-duration';

const DAY = 1440;
const clock = n => `${Math.floor(n / 60) % 12 || 12}:${String(n % 60).padStart(2, '0')} ${Math.floor(n / 60) % 24 < 12 ? 'AM' : 'PM'}`;
const position = (start, end) => ({left: `${start / DAY * 100}%`, width: `${(Math.min(end, DAY) - start) / DAY * 100}%`});
function pieces(ranges) {
  const result = []; let start = 0;
  for (const range of [...ranges].sort((a,b) => a.start-b.start)) {
    if (range.start > start) result.push({kind:'gap', start, end:range.start});
    result.push({kind:'range', ...range}); start=Math.max(start,range.end);
  }
  if(start<DAY)result.push({kind:'gap',start,end:DAY});
  return result;
}
export default function ExceptionTimeRanges({ranges, onChange, RangeDialog, invalid=false, describedBy}) {
  const [hover,setHover]=useState(null), [preview,setPreview]=useState(null), [editor,setEditor]=useState(null), [recent,setRecent]=useState(null);
  const applyRange=(rest,range)=>{onChange(mergeTimeRange(rest,range));setRecent(range);};
  useEffect(()=>{if(!recent)return;const timer=setTimeout(()=>setRecent(null),1600);return()=>clearTimeout(timer);},[recent]);
  const drag=useRef(null), pointer=useRef(null), track=useRef(null);
  const minute=(x,shift=false)=>{const bounds=scheduleTimelineBounds(track.current);return snapScheduleMinute((x-bounds.left)/bounds.width*DAY,shift?1:5);};
  const cancel=()=>{const active=drag.current;drag.current=null;active?.cleanup();if(active&&track.current?.hasPointerCapture(active.id))track.current.releasePointerCapture(active.id);setPreview(null);};
  const open=(start,end,original=null)=>{setHover(null);setEditor({start,end,original});};
  const click=(n)=>{
    const item=pieces(ranges).find(p=>n>=p.start&&n<p.end);
    if(item?.kind==='range')open(item.start,item.end,item);
    else if(ranges.length&&item)open(item.start,item.end);
    else open(Math.min(n,DAY-5),Math.min(n,DAY-5)+60);
  };
  const finish=event=>{
    const active=drag.current;if(!active||active.id!==event.pointerId)return;
    const end=minute(event.clientX,event.shiftKey),moved=active.moved||Math.abs(event.clientX-active.x)>=8;
    const selection=snapScheduleRange(active.anchor,end,event.shiftKey?1:5);
    cancel();if(moved){setHover(null);applyRange(ranges,selection);}else click(end);
  };
  const begin=event=>{
    if(event.button!==0||editor||drag.current)return;event.preventDefault();setRecent(null);
    const bounds=scheduleTimelineBounds(track.current);
    const active={id:event.pointerId,x:event.clientX,anchor:Math.max(0,Math.min(DAY,(event.clientX-bounds.left)/bounds.width*DAY)),moved:false};
    const release=e=>finish(e),lost=e=>{if(e.pointerId===active.id)cancel();},blur=()=>cancel();
    const move=e=>{if(e.pointerId===active.id&&!(e.buttons&1))finish(e);};
    window.addEventListener('pointerup',release,true);window.addEventListener('pointermove',move,true);window.addEventListener('pointercancel',lost,true);window.addEventListener('blur',blur);
    active.cleanup=()=>{window.removeEventListener('pointerup',release,true);window.removeEventListener('pointermove',move,true);window.removeEventListener('pointercancel',lost,true);window.removeEventListener('blur',blur);};
    drag.current=active;track.current.setPointerCapture(event.pointerId);
  };
  useEffect(()=>()=>{drag.current?.cleanup();},[]);
  useEffect(()=>{
    const key=e=>{
      if(e.key==='Escape'&&(editor||drag.current)){e.preventDefault();e.stopPropagation();cancel();setEditor(null);}
      if(e.key==='Shift'&&pointer.current&&!editor){const n=minute(pointer.current.x,e.type==='keydown');setHover(n);if(drag.current?.moved){const selected=snapScheduleRange(drag.current.anchor,n,e.type==='keydown'?1:5);setPreview(selected);}}
    };
    document.addEventListener('keydown',key,true);document.addEventListener('keyup',key,true);
    return()=>{document.removeEventListener('keydown',key,true);document.removeEventListener('keyup',key,true);};
  },[editor]);
  const hot=hover===null?null:pieces(ranges).find(p=>hover>=p.start&&hover<p.end);
  return <div className="exception-timeline">
    <div className="exception-timeline__axis" aria-hidden="true"><div>{Array.from({length:12},(_,i)=><span key={i} style={{left:`${i/12*100}%`}}>{i*2%12||12} {i<6?'AM':'PM'}</span>)}</div></div>
    <div className="exception-timeline__row">
      <div className="exception-timeline__track" ref={track} role="button" tabIndex={0} aria-label="Exception time ranges: click or drag to add" aria-invalid={invalid||undefined} aria-describedby={describedBy} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click(hover??0);}}} onPointerDown={begin} onPointerUp={finish} onPointerCancel={cancel} onLostPointerCapture={()=>{if(drag.current)cancel();}} onPointerMove={e=>{
        pointer.current={x:e.clientX};const n=minute(e.clientX,e.shiftKey);setHover(n);
        if(drag.current){if(!(e.buttons&1)){finish(e);return;}drag.current.moved ||=Math.abs(e.clientX-drag.current.x)>=8;if(drag.current.moved)setPreview(snapScheduleRange(drag.current.anchor,n,e.shiftKey?1:5));}
      }} onPointerLeave={()=>{if(!drag.current){setHover(null);pointer.current=null;}}}>
        <div className="exception-timeline__guides" aria-hidden="true">{Array.from({length:13},(_,i)=><i key={i} style={{left:`${i/12*100}%`}}/>)}</div>
        <ScheduleEmptyOutline/>
        <div className="exception-timeline__scale">
          {!ranges.length?<div className={`exception-timeline__empty${hover!==null&&!preview?' is-hot':''}`}><span className="timeline-add-icon" aria-hidden="true"/><span>Click or drag</span></div>:pieces(ranges).map(p=><div key={`${p.kind}-${p.start}`} data-start={p.start} data-end={p.end} className={`exception-timeline__piece is-${p.kind}${hot?.kind===p.kind&&hot.start===p.start&&!preview?' is-hot':''}${p.kind==='range'&&recent&&p.start<=recent.start&&p.end>=recent.end?' is-recent':''}`} style={position(p.start,p.end)}>
            {p.kind==='gap'&&(p.start===0||hot?.start===p.start)?<span className={`timeline-add-icon exception-timeline__plus${p.start>0&&p.end-p.start<240?' is-centered':''}${p.start===0?' is-leading':''}`} aria-hidden="true"/>:null}
            {p.kind==='range'&&hot?.start===p.start&&!preview?<><img className="exception-timeline__pencil" src="/assets/alarm-rules/schedule/pencil.svg" alt=""/><span className="exception-timeline__tip" role="tooltip">{clock(p.start)} → {clock(p.end)}{p.end>DAY?' (next day)':''} ({timeRangeDuration(p.start,p.end)})</span></>:null}
          </div>)}
          {preview?<div className="exception-timeline__preview" style={position(preview.start,preview.end)}><span className="timeline-add-icon" aria-hidden="true"/></div>:null}
          {hover!==null&&!editor?<div className="exception-timeline__cursor" style={{left:`${hover/DAY*100}%`}}><span>{clock(hover)}</span></div>:null}
        </div>
      </div>
      <button type="button" className="schedule-sheet__tool" disabled={!ranges.length} aria-label="Remove all exception time ranges" onClick={()=>onChange([])}><img src="/assets/alarm-rules/schedule/trash.svg" alt=""/></button>
    </div>
    {editor?<RangeDialog start={editor.start} end={editor.end} editing={Boolean(editor.original)} repeat={false} days={{Monday:true}} onClose={()=>setEditor(null)} onRemove={()=>{onChange(ranges.filter(r=>r.start!==editor.original.start||r.end!==editor.original.end));setEditor(null);}} onApply={({start,end})=>{const rest=editor.original?ranges.filter(r=>r.start!==editor.original.start||r.end!==editor.original.end):ranges;applyRange(rest,{start,end});setEditor(null);}}/>:null}
  </div>;
}
