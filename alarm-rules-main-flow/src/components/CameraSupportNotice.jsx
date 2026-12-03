import {useEffect,useId,useRef} from 'react';
import {CAMERAS} from '../data/alarm-cameras';
import {cameraSupport} from '../utils/cameraSupport';
import AppliedCameras from './AppliedCameras';

export default function CameraSupportNotice({ids,eventTypeIds,onClose}) {
  const panel=useRef(null),heading=useId(),body=useId(),close=useRef(onClose);close.current=onClose;
  const count=CAMERAS.filter(camera=>ids.includes(camera.id)&&cameraSupport(camera,eventTypeIds).limited).length;
  useEffect(()=>{
    panel.current?.querySelector('.camera-support-notice__got-it')?.focus();
    const key=event=>{
      if(event.key==='Escape'&&document.querySelector('.camera-support__tooltip'))return;
      if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close.current();}
      if(event.key==='Tab'){
        const controls=[...panel.current.querySelectorAll('button:not(:disabled)')],i=controls.indexOf(document.activeElement);
        if(event.shiftKey&&i<=0){event.preventDefault();controls.at(-1)?.focus();}
        else if(!event.shiftKey&&(i<0||i===controls.length-1)){event.preventDefault();controls[0]?.focus();}
      }
    };
    document.addEventListener('keydown',key,true);
    return()=>document.removeEventListener('keydown',key,true);
  },[]);
  return <div className="rule-guard camera-support-notice" role="presentation">
    <button className="rule-guard__backdrop" type="button" aria-label="Close event support notice" onClick={onClose}/>
    <section ref={panel} className="camera-support-notice__panel" role="dialog" aria-modal="true" aria-labelledby={heading} aria-describedby={body}>
      <header><h2 id={heading}><img src="/assets/alarm-rules/cameras/limited-support-notice.svg" alt=""/>Some cameras will have limited Event Type support</h2>
        <button type="button" className="event-sheet__close" aria-label="Close event support notice" onClick={onClose}><img src="/assets/alarm-rules/events/close.svg" alt=""/></button>
        <p id={body}><strong>{count} of {ids.length} cameras</strong> have limited support. This is only informational; all {ids.length} will stay assigned.</p>
      </header>
      <div className="camera-support-notice__body"><AppliedCameras ids={ids} eventTypeIds={eventTypeIds} limitedOnly/></div>
      <footer><button type="button" className="event-sheet__save camera-support-notice__got-it" onClick={onClose}>Got it</button></footer>
    </section>
  </div>;
}
