import {useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';

export default function WorkspaceTooltip({anchor,id,children}) {
  const tooltip=useRef(null);
  const [position,setPosition]=useState(null);
  useLayoutEffect(()=>{
    const place=()=>{
      const target=anchor.current,node=tooltip.current;
      if(!target||!node)return;
      const rect=target.getBoundingClientRect(),box=node.getBoundingClientRect();
      // Stop showing a tooltip once its trigger scrolls out of its panel.
      for(let parent=target.parentElement;parent;parent=parent.parentElement){
        const style=getComputedStyle(parent),bounds=parent.getBoundingClientRect();
        if((/(auto|scroll|hidden|clip)/.test(style.overflowY)&&(rect.bottom<=bounds.top||rect.top>=bounds.bottom))||(/(auto|scroll|hidden|clip)/.test(style.overflowX)&&(rect.right<=bounds.left||rect.left>=bounds.right))){setPosition(null);return;}
      }
      const margin=8,gap=6;
      const left=Math.max(margin,Math.min(rect.right-box.width,innerWidth-box.width-margin));
      const top=rect.bottom+gap+box.height<=innerHeight-margin?rect.bottom+gap:Math.max(margin,rect.top-gap-box.height);
      setPosition({left,top});
    };
    place();
    window.addEventListener('resize',place);
    window.addEventListener('scroll',place,true);
    return()=>{window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true);};
  },[anchor,children]);
  return createPortal(<span ref={tooltip} id={id} role="tooltip" className="workspace-disclosure__tooltip" style={{...position,visibility:position?'visible':'hidden'}}>{children}</span>,document.body);
}
