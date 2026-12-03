import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {snapScheduleRange} from '../../shared/utils/snap-schedule-range.js';
assert.deepEqual(snapScheduleRange(367,647),{start:367,end:647,head:647});
assert.deepEqual(snapScheduleRange(367,647,5),{start:365,end:645,head:645});
assert.deepEqual(snapScheduleRange(647,367,5),{start:365,end:645,head:365});
assert.deepEqual(snapScheduleRange(1438,1440,5),{start:1435,end:1440,head:1440});
const browser=await chromium.launch();
try{
const p=await browser.newPage({viewport:{width:1366,height:900}});await p.goto(`${process.env.BASE_URL||'http://127.0.0.1:5173'}/alarm-rules`);await p.getByRole('button',{name:'Settings',exact:true}).click();await p.getByRole('menuitem',{name:'Alarm rules & Exceptions',exact:true}).click();await p.getByRole('button',{name:'New Alarm Rule',exact:true}).click();await p.getByRole('button',{name:/Add schedule/}).click();await p.waitForTimeout(600);
assert.equal(await p.locator('.schedule-sheet__snap-hint').count(),0);
assert.ok(await p.getByText('Event alarms will appear only during the added timeranges, unless an exception applies.',{exact:true}).isVisible());
const bar=p.locator('.schedule-sheet__bar').first(),dialog=p.locator('.range-dialog__panel');
// Hover and click use the same default grid; Shift changes them immediately.
for (const exact of [false,true]) {
 const r=await bar.boundingBox();await p.mouse.move(r.x+12+(r.width-24)*367/1440,r.y+19);
 const label=p.locator('.schedule-sheet__marker > span').first();
 assert.equal(await label.innerText(),'6:05 AM');
 await p.keyboard.down('Shift');assert.equal(await label.innerText(),'6:07 AM');
 await p.keyboard.up('Shift');assert.equal(await label.innerText(),'6:05 AM');
 if(exact)await p.keyboard.down('Shift');await p.mouse.down();await p.mouse.up();await p.keyboard.up('Shift');await dialog.waitFor();
 assert.equal(await dialog.getByLabel('Start time hour',{exact:true}).inputValue(),'6');
 assert.equal(await dialog.getByLabel('Start time minute',{exact:true}).inputValue(),exact?'07':'05');
 await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
}
async function preview(start,end){const r=await bar.boundingBox();const v=await p.locator('.schedule-sheet__drag').boundingBox();assert.ok(Math.abs(v.x-(r.x+12+(r.width-24)*start/1440))<1);assert.ok(Math.abs(v.width-(r.width-24)*(end-start)/1440)<1);}

for(const [a,b,shift] of [[367,647,false],[367,647,true],[647,367,true]]){
 const r=await bar.boundingBox();r.x+=12;r.width-=24;await p.mouse.move(r.x+r.width*a/1440,r.y+19);await p.mouse.down();await p.mouse.move(r.x+r.width*b/1440,r.y+19,{steps:8});
 await preview(365,645);await p.keyboard.down('Shift');await preview(367,647);await p.keyboard.up('Shift');await preview(365,645);
 if(shift)await p.keyboard.down('Shift');await p.mouse.up();await p.keyboard.up('Shift');assert.equal(await dialog.count(),0);
 assert.deepEqual(await bar.locator('.is-range').evaluateAll(ns=>ns.map(n=>[+n.dataset.start,+n.dataset.end])),[[shift?367:365,shift?647:645]]);
 await bar.locator('.is-range').click();await dialog.waitFor();
 assert.equal(await dialog.getByLabel('Start time minute',{exact:true}).inputValue(),shift?'07':'05');assert.equal(await dialog.getByLabel('End time minute',{exact:true}).inputValue(),shift?'47':'45');
 if(shift&&a> b){await dialog.getByLabel('Start time minute',{exact:true}).fill('13');await dialog.getByRole('button',{name:'Save',exact:true}).click();await dialog.waitFor({state:'detached'});assert.deepEqual(await bar.locator('.is-range').evaluateAll(ns=>ns.map(n=>[+n.dataset.start,+n.dataset.end])),[[373,647]]);}
 else await dialog.getByRole('button',{name:'Remove',exact:true}).click();
}
console.log('✓ Hover, click and drag share the 5-minute default; Shift enables exact minute-level selection; toggling Shift updates a stationary preview; forward/reverse releases preserve the mode; manual minutes remain exact.');
}finally{await browser.close();}
