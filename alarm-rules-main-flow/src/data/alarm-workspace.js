import { CAMERAS } from './alarm-cameras';

export const WORKSPACE_ZONE = '(UTC-08:00) Pacific Time (US & Canada)';
export const WORKSPACE_EXCEPTIONS = [
  { id: 'christmas', name: 'Christmas hours', type: 'hours', dates: ['2026-11-24', '2026-11-25', '2026-11-26'], repeatYearly: false, zone: WORKSPACE_ZONE, ranges: [{start:600,end:720},{start:780,end:840},{start:870,end:960},{start:1080,end:1230}] },
  { id: 'new-year', name: 'New Year’s Day', type: 'hours', dates: ['2027-0-1'], repeatYearly: true, zone: WORKSPACE_ZONE, ranges: [{start:480,end:720}] },
  { id: 'early-closing', name: 'Early closing', type: 'hours', dates: ['2026-11-31'], repeatYearly: false, zone: WORKSPACE_ZONE, ranges: [{start:720,end:960}] },
];
const supported = CAMERAS.filter(c => !c.offline && !c.unsupported.includes('people'));
const weekly = Object.fromEntries(['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map(day => [day, WORKSPACE_EXCEPTIONS[0].ranges]));
export const WORKSPACE_RULES = [
  {id:'after-hours',name:'After hours',on:true,revision:1,eventTypeIds:['people'],peopleIds:['nina','omar','priya'],cameraIds:supported.slice(0,12).map(c=>c.id),schedule:{repeat:'weekly',zone:WORKSPACE_ZONE,ranges:weekly},exceptions:[WORKSPACE_EXCEPTIONS[0],WORKSPACE_EXCEPTIONS[1],WORKSPACE_EXCEPTIONS[2]]},
  {id:'midday',name:'Midday lunch hours',on:true,revision:1,eventTypeIds:['people'],peopleIds:['nina'],cameraIds:supported.slice(12,24).map(c=>c.id),schedule:{repeat:'weekly',zone:WORKSPACE_ZONE,ranges:Object.fromEntries(Object.keys(weekly).map(day=>[day,[{start:720,end:840}]]))},exceptions:[WORKSPACE_EXCEPTIONS[0],WORKSPACE_EXCEPTIONS[1]]},
];

// Existing date pickers store zero-based month keys. Keep their representation
// at the boundary and format calendar dates without locale-dependent parsing.
function dateParts(key) { const [year,month,day]=key.split('-').map(Number);return {year,month,day,value:Date.UTC(year,month,day)}; }
export function exceptionDates(item) {
  const dates=[...new Set(item.dates??[])].map(dateParts).sort((a,b)=>a.value-b.value);
  if(!dates.length)return 'No dates selected';
  const groups=[];
  dates.forEach(d=>{const group=groups.at(-1);if(group&&d.value-group.at(-1).value===86400000)group.push(d);else groups.push([d]);});
  const month=d=>new Intl.DateTimeFormat('en-US',{month:'short',timeZone:'UTC'}).format(new Date(d.value));
  return groups.map(g=>{const a=g[0],b=g.at(-1);return g.length===1?`${month(a)} ${a.day}, ${a.year}`:a.month===b.month&&a.year===b.year?`${month(a)} ${a.day} → ${b.day}, ${b.year}`:`${month(a)} ${a.day}, ${a.year} → ${month(b)} ${b.day}, ${b.year}`;}).join(' · ');
}
export function exceptionClock(minutes) {const hour=Math.floor(minutes/60)%24;return `${String(hour%12||12).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')} ${hour<12?'AM':'PM'}`;}
export function exceptionHours(item) {return (item.ranges??[]).map(r=>`${exceptionClock(r.start)} → ${exceptionClock(r.end)}${r.end>1440?' (next day)':''}`);}
export function exceptionRecurrence(item) {return item.repeatYearly?'Repeats yearly':'Does not repeat';}
export function exceptionsFromRules(library,rules) {const entries=new Map(library.map(item=>[item.id,item]));for(const rule of rules)for(const item of rule.exceptions??[])if(!entries.has(item.id))entries.set(item.id,item);return [...entries.values()];}
