import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export default function CameraSortMenu({ value, open, onToggle, onClose, onChange }) {
  const trigger = useRef(null);
  const menu = useRef(null);
  const keyboardOpen = useRef(false);
  const id = useId();
  const [position, setPosition] = useState({ left: 0, top: 0, maxHeight: 320 });
  const directions = value.field === "modified"
    ? [{ id: "desc", label: "Newest first" }, { id: "asc", label: "Oldest first" }]
    : [{ id: "asc", label: "A to Z" }, { id: "desc", label: "Z to A" }];

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = trigger.current.getBoundingClientRect();
      const height = menu.current?.getBoundingClientRect().height || 260;
      const below = rect.bottom + 8;
      const top = below + height <= window.innerHeight - 12 ? below : Math.max(12, rect.top - height - 8);
      setPosition({ left: Math.max(12, Math.min(rect.left + rect.width / 2 - 95, window.innerWidth - 202)), top, maxHeight: window.innerHeight - top - 12 });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, value.field]);

  useEffect(() => {
    if (open && keyboardOpen.current) {
      menu.current?.querySelector('[role="menuitemradio"][aria-checked="true"]')?.focus();
      keyboardOpen.current = false;
    }
  }, [open]);

  const onKeyDown = (event) => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      trigger.current?.focus();
    } else if (event.key === "ArrowDown" && event.target === trigger.current) {
      event.preventDefault();
      if (!open) { keyboardOpen.current = true; onToggle(); }
      else menu.current?.querySelector('[role="menuitemradio"]')?.focus();
    } else if (open && ["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const items = [...menu.current.querySelectorAll('[role="menuitemradio"]')];
      const index = items.indexOf(document.activeElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
        : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    }
  };

  return <div className="camera-transfer__sort-wrap" onKeyDown={onKeyDown}>
    <button type="button" ref={trigger} className="camera-transfer__sort" title="Sort cameras"
      aria-label="Sort cameras" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} onClick={onToggle}>
      <img src="/assets/alarm-rules/cameras/transfer/sort.svg" alt="" />
    </button>
    {open ? createPortal(<div id={id} ref={menu} className="camera-transfer__sort-menu" role="menu" aria-label="Sort cameras" style={position}>
      <div role="group" aria-labelledby={`${id}-direction`}>
        <p id={`${id}-direction`}>Sort direction</p>
        {directions.map(option => <button type="button" role="menuitemradio" key={option.id} aria-checked={value.direction === option.id}
          onClick={() => onChange({ ...value, direction: option.id })}>{option.label}</button>)}
      </div>
      <div className="camera-transfer__sort-divider" />
      <div role="group" aria-labelledby={`${id}-field`}>
        <p id={`${id}-field`}>Sort by</p>
        {[{ id: "name", label: "Name" }, { id: "modified", label: "Date modified" }].map(option => <button type="button" role="menuitemradio" key={option.id} aria-checked={value.field === option.id}
          onClick={() => onChange(value.field === option.id ? value : { field: option.id, direction: option.id === "modified" ? "desc" : "asc" })}>{option.label}</button>)}
      </div>
    </div>, document.body) : null}
  </div>;
}
