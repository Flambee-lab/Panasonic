import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch();
try {
 const page=await browser.newPage({viewport:{width:1366,height:900},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 const base=process.env.BASE_URL||'http://127.0.0.1:5173';
 await page.goto(`${base}/alarm-rules?section=rules`);
 await page.getByRole('button',{name:'Edit After hours',exact:true}).click();
 // Restore an edited draft with all required items removed, leaving its saved rule intact.
 await page.evaluate(()=>{
  const prefix='panasonic-review:v1:/alarm-rules:NewAlarmRule:';
  for(const [key,value] of Object.entries({name:'',eventTypeIds:[],savedPeopleIds:[],savedCameraIds:[]}))sessionStorage.setItem(prefix+key,JSON.stringify(value));
 });
 await page.reload();
 await page.locator('.alarm-rule__footer').getByRole('button',{name:'Cancel',exact:true}).click();
 const incomplete=page.getByRole('dialog',{name:'Leave without saving?',exact:true});
 await incomplete.waitFor();
 assert.match(await incomplete.locator('strong').innerText(),/Name, Event types, Affected cameras/);
 assert.equal(await incomplete.locator('.workspace-guard__actions > button').count(),2);
 assert.equal(await incomplete.getByRole('button',{name:'Save and leave',exact:true}).count(),0);
 await incomplete.getByRole('button',{name:'Complete required fields',exact:true}).click();
 const name=page.getByRole('textbox',{name:'Name',exact:true});
 await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Name');
 assert.equal(await name.getAttribute('aria-invalid'),'true');
 assert.equal(await page.locator('.alarm-rule__nav-error').count(),3);
 const helper=page.locator('#alarm-error-name');assert.equal(await helper.innerText(),'Enter a name for this rule.');
 assert.ok((await helper.boundingBox()).y>=(await name.boundingBox()).y+(await name.boundingBox()).height);
 for(const id of ['events','cameras']){
  const section=page.locator(`#alarm-section-${id}`);
  assert.equal(await section.locator('.alarm-rule__hint[role=alert]').count(),1);
  assert.equal(await section.evaluate(n=>getComputedStyle(n).outlineColor),'rgb(255, 88, 88)');
 }
 await page.screenshot({path:'/tmp/alarm-required-errors.png'});
 await name.fill('After hours');assert.equal(await helper.count(),0);assert.equal(await page.locator('.alarm-rule__nav-error').count(),2);
 await page.locator('.alarm-rule__footer').getByRole('button',{name:'Cancel',exact:true}).click();
 assert.equal(await incomplete.locator('strong').innerText(),'Event types, Affected cameras.');
 await incomplete.getByRole('button',{name:'Close',exact:true}).click();assert.equal(await incomplete.count(),0);
 // Complete required fields targets the first missing row in page order.
 await page.locator('.alarm-rule__footer').getByRole('button',{name:'Cancel',exact:true}).click();
 await incomplete.getByRole('button',{name:'Complete required fields',exact:true}).click();
 await page.waitForFunction(()=>document.activeElement?.closest('#alarm-section-events'));
 await page.locator('.alarm-rule__footer').getByRole('button',{name:'Cancel',exact:true}).click();
 await incomplete.getByRole('button',{name:'Discard and leave',exact:true}).click();
 await page.getByRole('button',{name:'Edit After hours',exact:true}).click();
 await name.fill('After hours updated');
 await page.locator('.alarm-rule__footer').getByRole('button',{name:'Cancel',exact:true}).click();
 const ready=page.getByRole('dialog',{name:'Unsaved changes',exact:true});await ready.waitFor();
 assert.equal(await ready.locator('.workspace-guard__actions > button').count(),2);
 const sizes=await ready.locator('.workspace-guard__actions > button').evaluateAll(ns=>ns.map(n=>n.getBoundingClientRect()));assert.equal(sizes[0].height,36);assert.equal(sizes[0].width,sizes[1].width);
 await page.screenshot({path:'/tmp/alarm-unsaved-ready.png'});
 await ready.getByRole('button',{name:'Save and leave',exact:true}).click();
 await page.getByRole('button',{name:'Edit After hours updated',exact:true}).waitFor();
 assert.deepEqual(errors,[]);
 console.log('PASS: both exit dialogs, dynamic missing items, all required error states, helper placement, nav marks, first-field focus, correction, discard and save.');
} finally {await browser.close();}
