import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {applyWeeklyTimeRange} from '../../shared/utils/apply-weekly-time-range.js';
const baseline={Monday:[{start:300,end:360}],Tuesday:[{start:120,end:240}]};
assert.deepEqual(applyWeeklyTimeRange(baseline,['Monday'],{start:775,end:1665}),{Monday:[{start:300,end:360},{start:775,end:1440}],Tuesday:[{start:0,end:240}]});
assert.deepEqual(baseline.Monday,[{start:300,end:360}]);
assert.deepEqual(applyWeeklyTimeRange({},['Sunday'],{start:1380,end:1500}),{Sunday:[{start:1380,end:1440}],Monday:[{start:0,end:60}]});
assert.deepEqual(applyWeeklyTimeRange({},['Monday','Tuesday'],{start:1380,end:1500}),{Monday:[{start:1380,end:1440}],Tuesday:[{start:0,end:60},{start:1380,end:1440}],Wednesday:[{start:0,end:60}]});
const b=await chromium.launch();try{
const p=await b.newPage({viewport:{width:1366,height:900}});await p.goto(`${process.env.BASE_URL||'http://127.0.0.1:5173'}/alarm-rules`);await p.getByRole('button',{name:'Settings',exact:true}).click();await p.getByRole('menuitem',{name:'Alarm rules & Exceptions',exact:true}).click();await p.getByRole('button',{name:'New Alarm Rule',exact:true}).click();await p.getByRole('button',{name:/Add schedule/}).click();await p.waitForTimeout(600);
const bars=p.locator('.schedule-sheet__bar'),d=p.locator('.range-dialog__panel');const values=i=>bars.nth(i).locator('.is-range').evaluateAll(ns=>ns.map(n=>[+n.dataset.start,+n.dataset.end]));
async function times(){for(const [label,hour,minute,period] of [['Start time','12','55','PM'],['End time','3','45','AM']]){await d.getByLabel(`${label} hour`,{exact:true}).fill(hour);await d.getByLabel(`${label} minute`,{exact:true}).fill(minute);await d.getByRole('group',{name:`${label} period`,exact:true}).getByRole('button',{name:period,exact:true}).click();}}
await bars.first().click({position:{x:10,y:19}});await d.waitFor();await times();assert.equal(await d.locator('.range-dialog__validation').count(),0);assert.equal((await d.boundingBox()).height,490);assert.equal((await d.locator('.range-dialog__info').boundingBox()).height,41);assert.ok(await d.getByText('The 3:45 hs after midnight will be added to the following day.',{exact:true}).isVisible());assert.ok(await d.getByRole('button',{name:/^Add (new )?time range$/}).isEnabled());
await d.getByRole('button',{name:'Cancel',exact:true}).click();assert.deepEqual(await values(0),[]);assert.deepEqual(await values(1),[]);
await bars.first().click({position:{x:10,y:19}});await times();await d.screenshot({path:'/tmp/panasonic-time-range-overnight.png'});await d.getByRole('button',{name:/^Add (new )?time range$/}).click();await d.waitFor({state:'detached'});assert.deepEqual(await values(0),[[775,1440]]);assert.deepEqual(await values(1),[[0,225]]);
// Editing uses the same layout and leaves inputs inactive for review.
await bars.first().locator('.is-range').click();await d.waitFor();
assert.equal(await d.evaluate(n=>n===document.activeElement),true);
assert.equal(await p.getByRole('listbox').count(),0);
await times();assert.equal((await d.boundingBox()).height,490);
assert.ok(await d.getByRole('button',{name:'Remove',exact:true}).isEnabled());assert.ok(await d.getByRole('button',{name:'Save',exact:true}).isEnabled());
await d.screenshot({path:'/tmp/panasonic-edit-time-range-updated.png'});
await d.getByRole('button',{name:'Close',exact:true}).click();
// The +1h click default also crosses midnight without truncating the duration.
const r=await bars.nth(6).boundingBox();await p.mouse.click(r.x+12+(r.width-24)*1425/1440,r.y+19);await d.waitFor();assert.equal(await d.getByLabel('End time hour',{exact:true}).inputValue(),'12');assert.equal(await d.getByLabel('End time minute',{exact:true}).inputValue(),'45');await d.getByRole('button',{name:/^Add (new )?time range$/}).click();await d.waitFor({state:'detached'});assert.deepEqual(await values(6),[[1425,1440]]);assert.deepEqual(await values(0),[[0,45],[775,1440]]);
console.log('✓ Overnight is an informational state; cancel changes nothing; saving splits at midnight and wraps Sunday to Monday; next-day overlaps merge; repeated days preserve all hours; +1h click spans midnight.');
}finally{await b.close();}
