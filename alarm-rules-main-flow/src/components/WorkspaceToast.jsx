import {useEffect,useRef,useState} from 'react';

export default function WorkspaceToast({notice,onDismiss,onUndo}) {
  const [hovered,setHovered]=useState(false),[focused,setFocused]=useState(false);
  const remaining=useRef(notice.undo?8000:3200);
  const paused=hovered||focused;
  useEffect(()=>{
    if(paused)return;
    const started=performance.now();
    const timer=setTimeout(()=>onDismiss(notice.id),remaining.current);
    return()=>{clearTimeout(timer);remaining.current=Math.max(0,remaining.current-(performance.now()-started));};
  },[paused,notice.id,onDismiss]);
  return <div className="workspace-toast" onPointerEnter={()=>setHovered(true)} onPointerLeave={()=>setHovered(false)} onFocusCapture={()=>setFocused(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget))setFocused(false);}}>
    <span role="status">{notice.message}</span>
    {notice.undo?<><button type="button" onClick={()=>onUndo(notice)}>Undo</button><span className="workspace-toast__progress" aria-hidden="true"><span style={{animationPlayState:paused?'paused':'running'}}/></span></>:null}
  </div>;
}
