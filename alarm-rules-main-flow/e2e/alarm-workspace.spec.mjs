import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch();
try {
 const page=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 const base=process.env.BASE_URL||'http://localhost:5173';
 await page.goto(`${base}/alarm-rules`);
 await page.getByRole('button',{name:'Settings',exact:true}).click();
 await page.getByRole('menuitem',{name:'Alarm rules & Exceptions',exact:true}).click();
 const workspace=page.locator('.alarm-workspace');
 await workspace.getByRole('heading',{name:'Alarm Rules',exact:true}).waitFor();
 assert.equal(await page.locator('.access-dialog').count(),0);
 assert.equal(await workspace.locator('[data-rule-id]').count(),2);
 const rule=()=>page.locator('[data-rule-id="after-hours"]');
 const toggle=()=>rule().getByRole('switch');
 const tab=name=>workspace.getByRole('tab',{name:new RegExp(`^${name}`)});
 const footer=()=>workspace.locator('.alarm-workspace__footer');
 // Toggles apply immediately and survive a reload without a list-level Save.
 await toggle().click();assert.equal(await toggle().getAttribute('aria-checked'),'false');
 assert.equal(await footer().count(),0);
 await page.reload();await workspace.waitFor();assert.equal(await toggle().getAttribute('aria-checked'),'false');
 await toggle().click();assert.equal(await toggle().getAttribute('aria-checked'),'true');
 await tab('Exceptions').click();await page.getByRole('button',{name:'Edit Christmas hours',exact:true}).click();
 const name=page.getByRole('textbox',{name:'Exception name',exact:true});
 await name.fill('Christmas coverage');
 await page.getByRole('button',{name:'Edit affected rules',exact:true}).click();
 let picker=page.getByRole('dialog',{name:'Select affected rules',exact:true});
 await picker.waitFor();assert.equal(await picker.getByRole('checkbox',{checked:true}).count(),2);
 await picker.getByRole('button',{name:'Assign (2)',exact:true}).click();
 await page.locator('.workspace-exception-editor .alarm-rule__footer').getByRole('button',{name:'Save changes',exact:true}).click();
 await workspace.waitFor();assert.ok(await page.getByRole('button',{name:'Edit Christmas coverage',exact:true}).isVisible());
 assert.equal(await footer().count(),0);await tab('Rules').click();assert.equal(await toggle().getAttribute('aria-checked'),'true');
 // Both rules resolve the saved shared definition.
 for(const title of ['After hours','Midday lunch hours']) {
  await page.getByRole('button',{name:`Edit ${title}`,exact:true}).click();
  await page.getByRole('textbox',{name:'Name',exact:true}).waitFor();
  assert.ok(await page.locator('.summary-exceptions').getByText('Christmas coverage',{exact:true}).isVisible());
  assert.ok(['3 exceptions','2 exceptions'].includes(await page.locator('#alarm-section-exceptions .workspace-disclosure__count').innerText()));
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await workspace.waitFor();
 }
 // Reassigning removes the exception from only the unchecked rule.
 await tab('Exceptions').click();await page.getByRole('button',{name:'Edit Christmas coverage',exact:true}).click();
 await page.getByRole('button',{name:'Edit affected rules',exact:true}).click();picker=page.getByRole('dialog',{name:'Select affected rules',exact:true});
 await picker.getByRole('checkbox',{name:/Midday lunch hours/}).uncheck();
 await picker.getByRole('button',{name:'Assign (1)',exact:true}).click();
 assert.ok(await page.getByText('Changes will apply to 1 rule.',{exact:true}).isVisible());
 await page.locator('.workspace-exception-editor .alarm-rule__footer').getByRole('button',{name:'Save changes',exact:true}).click();
 assert.equal(await page.locator('[data-exception-id="christmas"] .workspace-usage').innerText(),'1');
 await page.getByRole('button',{name:'Edit Christmas coverage',exact:true}).click();
 assert.equal(await page.locator('.workspace-affected-rule').count(),1);
 assert.equal(await page.locator('.workspace-affected-rule').evaluate(n=>getComputedStyle(n).borderBottomWidth),'0px');
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 // Dates edit reuses the existing calendar/timeline and commits its result.
 await page.getByRole('button',{name:'Edit Christmas coverage',exact:true}).click();
 await page.getByRole('button',{name:'Edit date-specific hours',exact:true}).click();
 let dates=page.locator('.exception-layout');await dates.waitFor();
 assert.ok(await dates.getByRole('button',{name:'December 24, 2026',exact:true}).getAttribute('aria-pressed')==='true');
 await dates.getByRole('button',{name:'December 27, 2026',exact:true}).click();
 await dates.getByRole('button',{name:'Apply dates & hours',exact:true}).click();
 assert.ok(await page.locator('.workspace-exception-details').getByText('Dec 24 → 27, 2026',{exact:true}).isVisible());
 await page.locator('.workspace-exception-editor .alarm-rule__footer').getByRole('button',{name:'Save changes',exact:true}).click();
 // Create an exception, with real dates, a time range and one assignment.
 await workspace.getByRole('button',{name:'New exception',exact:true}).click();
 await page.getByRole('textbox',{name:'Exception name',exact:true}).fill('Client demonstration');
 await page.getByRole('button',{name:/Add dates & hours/}).click();
 dates=page.locator('.exception-layout');await dates.getByRole('button',{name:/November 30, 2026/}).click();
 await dates.getByRole('button',{name:'Exception time ranges: click or drag to add',exact:true}).press('Enter');
 const range=page.locator('.range-dialog__panel');
 await range.getByRole('button',{name:/^Add (new )?time range$/}).click();
 await dates.getByRole('button',{name:'Apply dates & hours',exact:true}).click();
 await page.getByRole('button',{name:/Assign rules/}).click();picker=page.getByRole('dialog',{name:'Select affected rules',exact:true});
 await picker.getByRole('checkbox',{name:/After hours/}).check();await picker.getByRole('button',{name:'Assign (1)',exact:true}).click();
 await page.getByRole('button',{name:'Create Exception',exact:true}).click();await workspace.waitFor();
 assert.ok(await page.getByRole('button',{name:'Edit Client demonstration',exact:true}).isVisible());
 // Deletion applies immediately; Undo restores its assignments.
 await page.getByRole('button',{name:'Delete Client demonstration',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Delete',exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Edit Client demonstration',exact:true}).count(),0);
 await page.locator('.workspace-toast').filter({hasText:'“Client demonstration” deleted.'}).getByRole('button',{name:'Undo',exact:true}).click();
 assert.ok(await page.getByRole('button',{name:'Edit Client demonstration',exact:true}).isVisible());
 await page.getByRole('button',{name:'Delete Client demonstration',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Delete',exact:true}).click();
 await page.reload();await workspace.waitFor();assert.equal(await page.getByRole('button',{name:'Edit Client demonstration',exact:true}).count(),0);
 // The original camera flow is reachable from the rule editor.
 await tab('Rules').click();await page.getByRole('button',{name:'Edit After hours',exact:true}).click();
 await page.getByRole('button',{name:'Edit cameras',exact:true}).click();
 await page.getByRole('region',{name:'Assigned cameras',exact:true}).waitFor();
 assert.equal(await page.getByRole('region',{name:'Assigned cameras',exact:true}).locator('[data-camera-id]').count(),12);
 await page.locator('.camera-sheet').getByRole('button',{name:'Cancel',exact:true}).click();
 await page.locator('.camera-sheet').waitFor({state:'detached'});
 await page.getByRole('button',{name:'Cancel',exact:true}).click();await workspace.waitFor();
 await page.screenshot({path:'/tmp/workspace-rules-final.png'});
 await tab('Exceptions').click();await page.screenshot({path:'/tmp/workspace-exceptions-final.png'});
 await page.getByRole('button',{name:'Edit Christmas coverage',exact:true}).click();
 await page.screenshot({path:'/tmp/workspace-exception-editor-final.png'});
 assert.deepEqual(errors,[]);console.log('PASS: workspace navigation, immediate toggles and deletion with Undo, reload, direct editor saves, shared updates, assignment, calendar, creation and camera selector');
} finally {await browser.close();}
