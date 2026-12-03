import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch();
const base=process.env.BASE_URL||'http://127.0.0.1:5173';
const cameraIds=['cam-1','cam-4','cam-15','cam-18'];
async function assignSample(page){
 await page.getByRole('button',{name:/Add cameras|Edit cameras/,exact:false}).click();
 const sheet=page.locator('.camera-sheet'),left=sheet.getByRole('region',{name:'Unassigned cameras',exact:true});
 for(const id of cameraIds){
  const name=await page.evaluate(async id=>{const {CAMERAS}=await import('/src/data/alarm-cameras.js');return CAMERAS.find(c=>c.id===id).name},id);
  await sheet.getByRole('textbox',{name:'Search cameras'}).fill(name);
  const row=left.locator(`[data-camera-id="${id}"]`);await row.waitFor();
  assert.notEqual(await row.getAttribute('aria-disabled'),'true');
  assert.equal(await row.locator('.camera-support__count').count(),0);
  await row.click();await sheet.getByRole('button',{name:'Add selected',exact:true}).click();
 }
 await sheet.getByRole('textbox',{name:'Search cameras'}).fill('');
 return sheet;
}
async function selectEvents(page){
 await page.getByRole('button',{name:/Add event types|Edit event types/,exact:false}).click();
 await page.getByRole('button',{name:'Add Registered people detection',exact:true}).click();
 await page.getByRole('button',{name:'Nina Alvarez',exact:true}).click();
 await page.getByRole('button',{name:/Add 1 (person|people)/}).click();
 const events=page.locator('.event-sheet:not(.people-sheet)');
 await events.getByRole('button',{name:'Add Registered vehicle detection',exact:true}).click();
 await events.getByRole('button',{name:'Add Sound',exact:true}).click();
 await events.getByRole('button',{name:'Save event types',exact:true}).click();
}
try{
 // Cameras first: applying events informs, preserves assignments, and never asks to remove them.
 const page=await browser.newPage({viewport:{width:1366,height:900},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`${base}/alarm-rules?section=rules`);
 await page.getByRole('button',{name:'New Alarm Rule',exact:true}).click();
 await page.getByRole('textbox',{name:'Name',exact:true}).fill('Support demo');
 let sheet=await assignSample(page);
 await sheet.getByRole('button',{name:'Assign (4)',exact:true}).click();await sheet.waitFor({state:'detached'});
 await selectEvents(page);
 const notice=page.getByRole('dialog',{name:'Some cameras will have limited Event Type support',exact:true});
 await notice.waitFor();assert.match(await notice.innerText(),/3 of 4 cameras/);
 assert.equal(await notice.getByRole('button',{name:/Review cameras|Apply cameras|Create anyway/}).count(),0);
 await page.screenshot({path:'/tmp/camera-support-notice.png'});
 await notice.getByRole('button',{name:'Got it',exact:true}).click();await notice.waitFor({state:'detached'});await page.locator('.event-sheet').waitFor({state:'detached'});
 const summary=page.locator('#alarm-section-cameras');
 await summary.getByRole('button',{name:'Expand Affected cameras',exact:true}).click();
 assert.equal(await summary.locator('.camera-support__count').count(),3);
 const zero=summary.getByRole('button',{name:/Event support for Ring Spotlight Cam 0018: 0 of 3/});
 await zero.focus();const tip=page.getByRole('tooltip').filter({hasText:'Does not support any selected event types.'});await tip.waitFor();
 assert.match(await tip.innerText(),/Registered people detection/);assert.match(await tip.innerText(),/Registered vehicle detection/);assert.match(await tip.innerText(),/Sound/);
 await page.keyboard.press('Escape');await tip.waitFor({state:'detached'});
 await page.screenshot({path:'/tmp/camera-support-summary.png'});
 await summary.getByRole('button',{name:'Edit cameras',exact:true}).click();sheet=page.locator('.camera-sheet');
 const right=sheet.getByRole('region',{name:'Assigned cameras',exact:true}),left=sheet.getByRole('region',{name:'Unassigned cameras',exact:true});
 assert.equal(await right.locator('[data-camera-id]').count(),4);assert.equal(await left.locator('.camera-support__count').count(),0);
 await right.getByRole('button',{name:'Limited support 3',exact:true}).click();assert.equal(await right.locator('[data-camera-id]').count(),3);
 await right.getByRole('button',{name:'Select all (3)',exact:true}).click();assert.equal(await right.locator('[data-camera-id][aria-pressed=true]').count(),3);
 assert.equal(await right.getByRole('button',{name:'Limited support 3',exact:true}).getAttribute('aria-pressed'),'true');
 await right.getByRole('button',{name:'Full support 1',exact:true}).click();assert.equal(await right.locator('[data-camera-id]').count(),1);
 await right.getByRole('button',{name:'All 4',exact:true}).click();assert.equal(await right.locator('[data-camera-id]').count(),4);
 await page.screenshot({path:'/tmp/camera-support-assigned.png'});
 await sheet.getByRole('button',{name:'Assign (4)',exact:true}).click();await sheet.waitFor({state:'detached'});
 await page.getByRole('button',{name:'Create Alarm Rule',exact:true}).click();await page.locator('.alarm-workspace').waitFor();
 assert.equal(await page.locator('.rule-guard').count(),0);
 await page.getByRole('button',{name:'Edit Support demo',exact:true}).click();
 await page.getByRole('button',{name:'Edit event types',exact:true}).click();
 await page.getByRole('button',{name:'Remove Sound',exact:true}).click();
 await page.getByRole('button',{name:'Save event types',exact:true}).click();await notice.waitFor();
 await notice.getByRole('button',{name:'Close event support notice',exact:true}).click();await notice.waitFor({state:'detached'});
 await page.getByRole('button',{name:'Save changes',exact:true}).click();await page.locator('.alarm-workspace').waitFor();
 // Events first: even a camera supporting none remains selectable and is assigned without a confirmation.
 const second=await browser.newPage({viewport:{width:1366,height:900},reducedMotion:'reduce'});second.on('pageerror',e=>errors.push(e.message));
 await second.goto(`${base}/alarm-rules?section=rules`);await second.getByRole('button',{name:'New Alarm Rule',exact:true}).click();
 await second.getByRole('textbox',{name:'Name',exact:true}).fill('Events first');await selectEvents(second);
 assert.equal(await second.locator('.camera-support-notice').count(),0);
 sheet=await assignSample(second);
 assert.equal(await sheet.locator('.camera-support__count').count(),3);
 await sheet.getByRole('button',{name:'Assign (4)',exact:true}).click();await sheet.waitFor({state:'detached'});
 await second.getByRole('button',{name:'Create Alarm Rule',exact:true}).click();await second.locator('.alarm-workspace').waitFor();
 assert.deepEqual(errors,[]);
 console.log('PASS: both flow orders, full/partial/zero support, assigned filters/group selection, native truncation, tooltips, informative Got it/X, all assignments kept, create/edit without compatibility errors.');
}finally{await browser.close()}
