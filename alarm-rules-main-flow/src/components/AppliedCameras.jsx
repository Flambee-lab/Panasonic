import {useState} from 'react';
import {CAMERA_GROUPS, CAMERAS} from '../data/alarm-cameras';
import {cameraSupport} from '../utils/cameraSupport';
import CameraSupportCount from './CameraSupportCount';

const ICONS = {server:'/assets/alarm-rules/cameras/server.svg',group:'/assets/alarm-rules/cameras/group.svg'};
const warning = '/assets/alarm-rules/cameras/limited-support.svg';

function GroupRow({group, last, eventTypeIds, limitedOnly}) {
  const [expanded, setExpanded] = useState(false);
  const full = group.cameras.filter(camera => !cameraSupport(camera,eventTypeIds).limited);
  const limited = group.cameras.filter(camera => cameraSupport(camera,eventTypeIds).limited);
  const preview = items => expanded || limitedOnly ? items : items.slice(0,6);
  const renderCamera = camera => <div className="camera-applied__camera" key={camera.id}>
    <img src="/assets/alarm-rules/cameras/camera.svg" alt=""/>
    <span title={camera.name}>{camera.name}</span>
    <CameraSupportCount camera={camera} eventTypeIds={eventTypeIds}/>
  </div>;
  return <div className={`camera-applied__row${last?' is-last':''}`}>
    <div className="camera-applied__title">
      {group.icon ? <img src={ICONS[group.icon]} alt="" title={group.kind}/> : <span className="camera-applied__slot" aria-hidden="true"/>}
      <p><strong>{group.name}</strong><span>{limitedOnly ? group.kind : ` · ${group.kind}`}</span></p>
    </div>
    <div className="camera-applied__content">
      {!limitedOnly && full.length ? <div className="camera-applied__grid">{preview(full).map(renderCamera)}</div> : null}
      {limited.length ? <div className="camera-applied__limited">
        <div className="camera-applied__limited-label">{!limitedOnly ? <img src={warning} alt=""/> : null}<span>Limited support</span></div>
        <div className="camera-applied__grid">{preview(limited).map(renderCamera)}</div>
      </div> : null}
      {!limitedOnly && (full.length>6 || limited.length>6) ? <button type="button" className="alarm-rule__more camera-applied__more"
        aria-expanded={expanded} aria-label={`${expanded?'See less':'See more'} cameras in ${group.name}`}
        onClick={() => setExpanded(value=>!value)}>{expanded?'See less':'See more'}</button> : null}
    </div>
  </div>;
}

export default function AppliedCameras({ids,eventTypeIds=[],limitedOnly=false}) {
  const selected = new Set(ids);
  const filled = CAMERA_GROUPS.map(group => ({...group,cameras:CAMERAS.filter(camera => selected.has(camera.id) && camera.groupId===group.id && (!limitedOnly || cameraSupport(camera,eventTypeIds).limited))})).filter(group=>group.cameras.length);
  const servers = filled.filter(group=>group.kind==='Server');
  const groups = filled.filter(group=>group.kind!=='Server');
  return <div className={`camera-applied${limitedOnly?' is-support-notice':''}`}>
    {servers.length ? <div className="camera-applied__card">{servers.map((group,index)=><GroupRow key={group.id} group={group} last={index===servers.length-1} eventTypeIds={eventTypeIds} limitedOnly={limitedOnly}/>)}</div> : null}
    {groups.map(group=><div className="camera-applied__card" key={group.id}><GroupRow group={group} last eventTypeIds={eventTypeIds} limitedOnly={limitedOnly}/></div>)}
  </div>;
}
