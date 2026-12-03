import { useEffect, useRef } from 'react';

export default function CameraCapabilityMenu({label,kind,options,selected,open,onToggle,onClose,onChange}) {
  const trigger=useRef(null),menu=useRef(null),keyboardOpen=useRef(false);
  useEffect(()=>{if(open&&keyboardOpen.current){menu.current?.querySelector('[role="option"]')?.focus();keyboardOpen.current=false;}},[open]);
  return <div className="camera-sheet__filter camera-capability" onKeyDown={event=>{
    if(event.key==='Escape'&&open){event.preventDefault();event.stopPropagation();onClose();trigger.current?.focus();}
    else if(event.key==='ArrowDown'&&event.target===trigger.current){event.preventDefault();if(!open){keyboardOpen.current=true;onToggle();}else menu.current?.querySelector('[role="option"]')?.focus();}
    else if(open&&['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
      event.preventDefault();const items=[...menu.current.querySelectorAll('[role="option"]')],index=items.indexOf(document.activeElement);
      const next=event.key==='Home'?0:event.key==='End'?items.length-1:(index+(event.key==='ArrowDown'?1:-1)+items.length)%items.length;items[next]?.focus();
    }
  }}>
    <button type="button" ref={trigger} className={open?'is-open':selected.length?'is-on':''} aria-label={`Filter cameras by ${label}`} aria-haspopup="listbox" aria-expanded={open} onClick={onToggle}>
      <i className={kind==='objects'?'is-people':'is-events'}/><span>{label}</span><b className={selected.length?"camera-sheet__filter-count":undefined} aria-hidden="true">{selected.length||<img src="/assets/alarm-rules/cameras/capability-add.svg" alt=""/>}</b>
    </button>
    {open?<div ref={menu} className="camera-capability__menu" role="listbox" aria-label={label} aria-multiselectable="true">
      {options.map(option=><button key={option.id} type="button" role="option" aria-selected={selected.includes(option.id)} onClick={()=>onChange(selected.includes(option.id)?selected.filter(id=>id!==option.id):[...selected,option.id])}>
        <span className="camera-capability__icon" aria-hidden="true"><img src={option.icon} alt="" style={option.scale!==1?{transform:`scale(${option.scale})`}:undefined}/></span><span>{option.label}</span>
        {selected.includes(option.id)?<span className="camera-capability__checked" aria-hidden="true">✓</span>:null}
      </button>)}
    </div>:null}
  </div>;
}
