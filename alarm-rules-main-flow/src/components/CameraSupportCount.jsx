import {useEffect, useId, useRef, useState} from 'react';
import WorkspaceTooltip from './WorkspaceTooltip';
import {cameraSupport, EVENT_LABELS} from '../utils/cameraSupport';

export default function CameraSupportCount({camera, eventTypeIds}) {
  const support = cameraSupport(camera, eventTypeIds);
  const anchor = useRef(null), id = useId();
  const [hovered, setHovered] = useState(false), [focused, setFocused] = useState(false);
  const open = hovered || focused;
  useEffect(() => {
    if (!open) return;
    const dismiss = event => {
      if (event.key === 'Escape') {
        event.preventDefault(); event.stopImmediatePropagation();
        setHovered(false); setFocused(false);
      }
    };
    document.addEventListener('keydown', dismiss, true);
    return () => document.removeEventListener('keydown', dismiss, true);
  }, [open]);
  if (!support.limited) return null;
  return <>
    <button ref={anchor} type="button" className="camera-support__count"
      aria-label={`Event support for ${camera.name}: ${support.supported.length} of ${support.total}`}
      aria-describedby={open ? id : undefined}
      onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      onClick={event => {event.stopPropagation(); setFocused(true);}}>
      {support.supported.length} of {support.total}
    </button>
    {open ? <WorkspaceTooltip anchor={anchor} id={id}>
      <span className="camera-support__tooltip">
        <strong>{camera.name}</strong>
        {support.supported.length ? <><b>Supported event types</b>{support.supported.map(event => <span key={event}>{EVENT_LABELS[event] ?? event}</span>)}</> : null}
        <b>Not supported</b>
        {support.unsupported.map(event => <span key={event}>{EVENT_LABELS[event] ?? event}</span>)}
        {!support.supported.length ? <em>Does not support any selected event types.</em> : null}
      </span>
    </WorkspaceTooltip> : null}
  </>;
}
