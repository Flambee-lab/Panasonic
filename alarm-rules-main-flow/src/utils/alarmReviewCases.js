import {CAMERAS} from '../data/alarm-cameras';
import {cameraSupport} from './cameraSupport';

// Local-only entry points for reviewing existing warning states in context.
export function alarmReviewCase(id, base) {
  if (id === 'limited-support') {
    const eventTypeIds = ['people', 'vehicles', 'sound'];
    const available = CAMERAS.filter(camera => !camera.offline);
    const full = available.filter(camera => !cameraSupport(camera,eventTypeIds).limited).slice(0,16);
    const partial = available.filter(camera => {
      const support = cameraSupport(camera,eventTypeIds);
      return support.limited && support.supported.length > 0;
    }).slice(0,6);
    const none = available.filter(camera => !cameraSupport(camera,eventTypeIds).supported.length).slice(0,2);
    return {rule:{...base,id:'review-limited-support',name:'Mixed event support',eventTypeIds,
      cameraIds:[...full,...partial,...none].map(camera=>camera.id)}};
  }
  const checks = {
    'assignment-focus': {editor:{kind:'exception',id:'new-year'},exceptionStep:'rules'},
    'empty-exception-library': {emptyLibrary:true,openExceptions:true,existingLibrary:true},
    'duplicate-exception': {editor:{kind:'exception',id:'new-year'},duplicateName:true},
    'event-copy': {openEvents:true},
    'delete-confirmation': {deleteConfirmation:true},
    'save-before-rules': {editor:{kind:'exception',id:'christmas'},noRules:true},
  };
  if(checks[id])return {rule:{...base,id:`review-${id}`,name:'Review alarm rule'},...checks[id]};
  if (!['removed-person', 'covered-exception', 'new-exception'].includes(id)) return null;
  const rule = {...base, id: `review-${id}`, revision: 3, cameraIds: [...base.cameraIds]};
  if (id === 'removed-person') {
    return {rule: {...rule, name: 'Registered people alerts', eventTypeIds: ['people'], peopleIds: ['removed-person']}, section: 'events'};
  }
  if (id === 'covered-exception') {
    const exception = (id,name,dates) => ({id,name,dates,repeatYearly:true,type:'hours',ranges:[{start:360,end:600}]});
    rule.exceptions = [
      exception('general', 'Holiday hours', ['2026-10-25','2026-10-26']),
      exception('specific-1', 'Early closing — Nov 25', ['2026-10-25']),
      exception('specific-2', 'Early closing — Nov 26', ['2026-10-26']),
    ];
    return {rule, openExceptions:true};
  }
  return {rule, openExceptions:true, newException:true};
}
