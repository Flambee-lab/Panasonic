import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch();
try{
const page=await browser.newPage({viewport:{width:1366,height:900}});
const base=process.env.BASE_URL||'http://127.0.0.1:5173';
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto(`${base}/alarm-rules`);await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('menuitem',{name:'Alarm rules & Exceptions',exact:true}).click();await page.getByRole('button',{name:'New Alarm Rule',exact:true}).click();await page.getByRole('button',{name:/Add schedule/}).click();await page.waitForTimeout(600);
const bars=page.locator('.schedule-sheet__bar'),dialog=page.locator('.range-dialog__panel');
const values=index=>bars.nth(index).locator('.is-range').evaluateAll(ns=>ns.map(n=>[+n.dataset.start,+n.dataset.end]));
const selected=()=>dialog.locator('.range-dialog__days button[aria-pressed="true"]').allTextContents();
async function setTimes(start,end){for(const [label,hour] of [['Start time',start],['End time',end]]){await dialog.getByLabel(`${label} hour`,{exact:true}).fill(String(hour));await dialog.getByLabel(`${label} minute`,{exact:true}).fill('00');await dialog.getByRole('group',{name:`${label} period`,exact:true}).getByRole('button',{name:'AM',exact:true}).click();}}
await bars.first().click({position:{x:10,y:19}});await dialog.waitFor();await setTimes(6,10);
await dialog.getByRole('button',{name:'Tue',exact:true}).click();await dialog.getByRole('button',{name:'Wed',exact:true}).click();await dialog.getByRole('button',{name:/^Add (new )?time range$/}).click();await dialog.waitFor({state:'detached'});
// The same range on three days must open with all three checked, from any row.
for(const index of [0,1,2]){await bars.nth(index).locator('.is-range').click();assert.deepEqual(await selected(),['Mon','Tue','Wed']);await dialog.getByRole('button',{name:'Close',exact:true}).click();}
// A partial overlap on another day is not an exact match.
await bars.nth(3).click({position:{x:10,y:19}});await setTimes(7,10);await dialog.getByRole('button',{name:/^Add (new )?time range$/}).click();await dialog.waitFor({state:'detached'});
await bars.first().locator('.is-range').click();assert.deepEqual(await selected(),['Mon','Tue','Wed']);
await dialog.getByRole('button',{name:'Tue',exact:true}).click();await dialog.getByLabel('End time hour',{exact:true}).fill('11');await dialog.getByRole('button',{name:'Save',exact:true}).click();await dialog.waitFor({state:'detached'});
assert.deepEqual(await values(0),[[360,660]]);assert.deepEqual(await values(1),[[360,600]]);assert.deepEqual(await values(2),[[360,660]]);assert.deepEqual(await values(3),[[420,600]]);
await bars.nth(2).locator('.is-range').click();assert.deepEqual(await selected(),['Mon','Wed']);
// Unchecking one day before removing preserves that day's range.
await dialog.getByRole('button',{name:'Mon',exact:true}).click();await dialog.getByRole('button',{name:'Remove',exact:true}).click();await dialog.waitFor({state:'detached'});
assert.deepEqual(await values(0),[[360,660]]);assert.deepEqual(await values(2),[]);
await bars.first().locator('.is-range').click();assert.deepEqual(await selected(),['Mon']);await dialog.getByRole('button',{name:'Close',exact:true}).click();
// New range creation starts with only its own day selected.
await bars.nth(4).click({position:{x:10,y:19}});assert.deepEqual(await selected(),['Fri']);await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
assert.deepEqual(errors,[]);console.log('✓ Exact matches are checked across days from every row; unchecked days and partial matches remain unchanged on save/remove; reopening reflects current matches; new ranges select only their own day.');
}finally{await browser.close();}
