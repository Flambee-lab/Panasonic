import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mergeTimeRange} from '../../shared/utils/merge-time-range.js';

assert.deepEqual(mergeTimeRange([{start:600,end:720}],{start:660,end:840}),[{start:600,end:840}]);
assert.deepEqual(mergeTimeRange([{start:600,end:720}],{start:780,end:840}),[{start:600,end:720},{start:780,end:840}]);
assert.deepEqual(mergeTimeRange([{start:600,end:720},{start:840,end:960},{start:1200,end:1260}],{start:660,end:900}),[{start:600,end:960},{start:1200,end:1260}]);
assert.deepEqual(mergeTimeRange([{start:600,end:960}],{start:660,end:720}),[{start:600,end:960}]);
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1366,height:900}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const base=process.env.BASE_URL||'http://127.0.0.1:5173';
const bar=page.locator('.schedule-sheet__bar').first();
const dialog=page.locator('.range-dialog__panel');
const values=()=>bar.locator('.is-range').evaluateAll(ns=>ns.map(n=>[+n.dataset.start,+n.dataset.end]));
async function fields(start,end){
 for(const [label,total] of [['Start time',start],['End time',end]]){
  await dialog.getByLabel(`${label} hour`,{exact:true}).fill(String(Math.floor(total/60)%12||12));
  await dialog.getByLabel(`${label} minute`,{exact:true}).fill(String(total%60).padStart(2,'0'));
  await dialog.getByRole('group',{name:`${label} period`,exact:true}).getByRole('button',{name:total<720?'AM':'PM',exact:true}).click();
 }
}
async function create(start,end){await bar.click({position:{x:5,y:19}});await dialog.waitFor();await fields(start,end);await dialog.getByRole('button',{name:/^Add (new )?time range$/}).click();await dialog.waitFor({state:'detached'});}
async function drag(start,end){const b=await bar.boundingBox();b.x+=12;b.width-=24;await page.mouse.move(b.x+b.width*start/1440,b.y+19);await page.mouse.down();await page.mouse.move(b.x+b.width*end/1440,b.y+19,{steps:10});await page.mouse.up();await dialog.waitFor();}
async function save(){await dialog.getByRole('button',{name:/^Add (new )?time range$/}).click();await dialog.waitFor({state:'detached'});}
try{
 await page.goto(`${base}/alarm-rules`);await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('menuitem',{name:'Alarm rules & Exceptions',exact:true}).click();await page.getByRole('button',{name:'New Alarm Rule',exact:true}).click();await page.getByRole('button',{name:/Add schedule/}).click();await page.waitForTimeout(600);
 await page.mouse.move(0,0);assert.equal(await bar.locator('.schedule-sheet__empty').innerText(),'Click or drag');assert.equal(await page.locator('.schedule-sheet__tool:disabled').count(),14);assert.equal(await page.locator('.schedule-sheet__guides span').count(),91);
 await bar.hover();assert.equal(await bar.locator('.schedule-sheet__empty').innerText(),'Click or drag');assert.equal(await bar.locator('.schedule-sheet__empty-outline').evaluate(n=>getComputedStyle(n).visibility),'hidden');
 await create(600,720);await create(840,960);await create(1200,1260);
 const original=await values();
 await drag(660,900);
 assert.equal(await dialog.getByLabel('Start time hour',{exact:true}).inputValue(),'11');
 assert.equal(await dialog.getByLabel('End time hour',{exact:true}).inputValue(),'3');
 assert.deepEqual(await values(),original);
 await dialog.getByRole('button',{name:'Cancel',exact:true}).click();assert.deepEqual(await values(),original);
 await drag(660,900);await fields(1020,1080);await save();assert.deepEqual(await values(),[[600,720],[840,960],[1020,1080],[1200,1260]]);
 await drag(660,900);await save();assert.deepEqual(await values(),[[600,960],[1020,1080],[1200,1260]]);
 await drag(900,660);await save();assert.deepEqual(await values(),[[600,960],[1020,1080],[1200,1260]]);
 await page.waitForTimeout(1700);await page.mouse.move(0,0);await page.screenshot({path:'/tmp/panasonic-schedule-states-rest.png'});
 const b=await bar.boundingBox();b.x+=12;b.width-=24;await page.mouse.move(b.x+b.width*700/1440,b.y+19);await bar.getByRole('tooltip',{name:'10:00 AM → 4:00 PM (6hs)',exact:true}).waitFor();assert.equal(await bar.locator('.schedule-sheet__pencil').count(),1);await page.screenshot({path:'/tmp/panasonic-schedule-states-range-hover.png'});
 // Narrow and wide empty sections highlight only the hovered gap.
 await page.mouse.move(b.x+b.width*990/1440,b.y+19);
 assert.equal(await bar.locator('.is-gap.is-hot .schedule-sheet__gap-plus').count(),1);
 await page.screenshot({path:'/tmp/panasonic-schedule-states-short-gap.png'});
 await page.mouse.move(b.x+b.width*180/1440,b.y+19);
 assert.equal(await bar.locator('.is-gap.is-hot .schedule-sheet__lead-plus').count(),1);
 await page.screenshot({path:'/tmp/panasonic-schedule-states-wide-gap.png'});
 await page.mouse.down();await page.mouse.move(b.x+b.width*300/1440,b.y+19,{steps:5});
 assert.equal(await page.locator('.schedule-sheet__drag').count(),1);
 assert.equal(await bar.locator('.is-gap.is-hot').count(),0,'Only the dragged selection is highlighted');
 await page.screenshot({path:'/tmp/panasonic-schedule-states-drag.png'});
 await page.mouse.up();await dialog.waitFor();await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
 await page.getByRole('button',{name:'Remove all Monday time ranges',exact:true}).hover();await page.getByText('Remove time ranges',{exact:true}).waitFor();
 assert.deepEqual(errors,[]);console.log('✓ Updated empty/hover/guides/range tooltip/tools states; drawn fields stay exact; cancel preserves hours; corrected fields create a separate range; overlaps merge without an extra confirmation; untouched ranges remain; reverse/contained drag is safe.');
}finally{await browser.close();}
