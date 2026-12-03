import { forwardRef, useId } from 'react';

// The label floats only once there is content; focus alone keeps the placeholder.
const WorkspaceNameField = forwardRef(function WorkspaceNameField({label, placeholder, value, onChange, ariaLabel=label, invalid, describedBy, autoFocus=true}, ref) {
  const id=useId();
  return <div className={`workspace-name-field${value.length?' has-value':''}`}>
    <label htmlFor={id} aria-hidden="true">{label}</label>
    <input ref={ref} id={id} type="text" value={value} onChange={onChange} placeholder={placeholder} aria-label={ariaLabel} aria-invalid={invalid} aria-describedby={describedBy} autoFocus={autoFocus}/>
  </div>;
});
export default WorkspaceNameField;

export function WorkspaceSectionMark({summary=false, kind='alarm-rules', tone='default'}) {
  return <span className={`workspace-section-mark${summary?' is-summary':''}${kind==='alarm-rules'?' is-alarm-rules':''}${kind==='rules-empty'?' is-rules-empty':''}${tone==='modal'?' is-modal':''}`} aria-hidden="true"><img src={`/assets/alarm-rules/sections/${kind}.svg`} alt=""/></span>;
}
