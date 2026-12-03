import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch();
try {
 const page=await browser.newPage({viewport:{width:1366,height:900},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.clock.setFixedTime(new Date('2026-11-03T12:00:00Z'));
 await page.goto(`${process.env.BASE_URL||'http://127.0.0.1:5173'}/alarm-rules`);
 await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('menuitem',{name:'Alarm rules & Exceptions',exact:true}).click();await page.getByRole('button',{name:'New Alarm Rule',exact:true}).click();
 const incomplete=async(button,expected=true)=>{assert.equal(await button.isEnabled(),true);assert.equal(await button.evaluate(n=>n.classList.contains('is-incomplete')),expected);};
 const geometry=async(footer)=>{const values=await footer.locator(':scope > button').evaluateAll(ns=>ns.map(n=>{const s=getComputedStyle(n);return {h:n.getBoundingClientRect().height,top:s.paddingTop,bottom:s.paddingBottom,align:s.alignItems,justify:s.justifyContent};}));assert.ok(values.length>=2);for(const s of values){assert.equal(s.h,36);assert.equal(s.top,'0px');assert.equal(s.bottom,'0px');assert.equal(s.align,'center');assert.equal(s.justify,'center');}};
 // Required event types and people: no empty save, both primaries remain clickable.
 await page.getByRole('button',{name:/Add event types/}).click();
 const events=page.locator('.event-sheet__panel'),eventSave=events.getByRole('button',{name:'Save event types',exact:true});
 await incomplete(eventSave);await geometry(events.locator('.event-sheet__actions'));await eventSave.click();await events.getByRole('alert').filter({hasText:'Choose at least one event type.'}).waitFor();
 await events.getByRole('button',{name:/^Add Registered people detection$/}).click();
 const peopleSave=events.locator('.people-sheet__actions .event-sheet__save');
 await incomplete(peopleSave);await geometry(events.locator('.people-sheet__actions'));await peopleSave.click();await events.getByRole('alert',{name:undefined}).filter({hasText:'Select at least one person.'}).waitFor();
 await events.getByRole('button',{name:'Nina Alvarez',exact:true}).click();await incomplete(peopleSave,false);assert.equal(await events.getByRole('alert').count(),0);await peopleSave.click();
 await incomplete(eventSave,false);assert.equal(await events.getByRole('alert').count(),0);await eventSave.click();await events.waitFor({state:'detached'});
 // Camera assignment keeps the existing required-camera error in the modal.
 await page.getByRole('button',{name:/Add cameras/}).click();const cameras=page.locator('.camera-sheet .exception-sheet__panel');
 const assign=cameras.getByRole('button',{name:'Assign (0)',exact:true});await incomplete(assign);await geometry(cameras.locator('.camera-sheet__actions'));await assign.click();await cameras.locator('[role=alert]').waitFor();await cameras.getByRole('button',{name:'Cancel',exact:true}).click();await cameras.waitFor({state:'detached'});
 // An empty weekly schedule retains its explicit always-on confirmation.
 await page.getByRole('button',{name:/Add schedule/}).click();const schedule=page.locator('.schedule-sheet__panel'),scheduleSave=schedule.getByRole('button',{name:'Save time ranges',exact:true});
 await incomplete(scheduleSave);await geometry(schedule.locator('.schedule-sheet__actions'));await scheduleSave.click();const guard=page.getByRole('dialog',{name:'Alarms would show at all times',exact:true});await guard.waitFor();await geometry(guard.locator('.rule-guard__actions'));await guard.getByRole('button',{name:'Go back',exact:true}).click();
 await schedule.locator('.schedule-sheet__bar').first().press('Enter');const range=page.locator('.range-dialog__panel'),rangeSave=range.locator('.range-dialog__add');await range.waitFor();await geometry(range.locator('.range-dialog__footer'));
 await range.getByLabel('Start time hour',{exact:true}).fill('');await incomplete(rangeSave);assert.equal(await range.getByRole('alert').count(),0);await rangeSave.click();await range.getByRole('alert').filter({hasText:'Enter a valid start and end time.'}).waitFor();
 await range.getByLabel('Start time hour',{exact:true}).fill('12');await incomplete(rangeSave,false);assert.equal(await range.getByRole('alert').count(),0);
 await range.getByRole('button',{name:'Mon',exact:true}).click();await incomplete(rangeSave);await rangeSave.click();await range.getByRole('alert').filter({hasText:'Select at least one day.'}).waitFor();await range.getByRole('button',{name:'Mon',exact:true}).click();await rangeSave.click();await range.waitFor({state:'detached'});await incomplete(scheduleSave,false);await scheduleSave.click();await schedule.waitFor({state:'detached'});
 // Existing-exception picker validates zero selection; the optional manager may apply none.
 await page.getByRole('button',{name:/Add exceptions/}).click();const exceptions=page.locator('.exception-manager .exception-sheet__panel');await geometry(exceptions.locator('.event-sheet__actions'));assert.equal(await exceptions.getByRole('button',{name:'Apply exceptions',exact:true}).isVisible(),true);
 await exceptions.getByRole('button',{name:'Use shared exception list',exact:true}).click();const librarySave=exceptions.getByRole('button',{name:'Assign exceptions (0)',exact:true});await incomplete(librarySave);await librarySave.click();await exceptions.getByRole('alert').filter({hasText:'Select at least one exception.'}).waitFor();await exceptions.getByRole('checkbox',{name:'Christmas hours',exact:true}).check();await incomplete(exceptions.getByRole('button',{name:'Assign exceptions (1)',exact:true}),false);assert.equal(await exceptions.getByRole('alert').count(),0);await exceptions.getByRole('button',{name:'Assign exceptions (1)',exact:true}).click();await exceptions.getByRole('button',{name:'Cancel',exact:true}).click();await exceptions.waitFor({state:'detached'});
 // Contextual Dates & hours uses the same interaction without requiring a name.
 await page.goto(`${process.env.BASE_URL||'http://127.0.0.1:5173'}/alarm-rules?section=exceptions`);await page.getByRole('button',{name:'New exception',exact:true}).click();await page.getByRole('button',{name:/Add dates & hours/}).click();const dates=page.getByRole('dialog',{name:'Dates & hours',exact:true}),apply=dates.getByRole('button',{name:'Apply dates & hours',exact:true});
 await incomplete(apply);await geometry(dates.locator('.exception-new__actions'));await apply.click();assert.equal(await dates.getByRole('alert').count(),2);assert.equal(await dates.getByRole('textbox',{name:'Exception name',exact:true}).count(),0);await dates.getByRole('button',{name:'November 24, 2026',exact:true}).click();await dates.getByRole('button',{name:'Exception time ranges: click or drag to add',exact:true}).press('Enter');await page.locator('.range-dialog__panel .range-dialog__add').click();await incomplete(apply,false);await apply.click();await dates.waitFor({state:'detached'});
 // Assigning zero affected rules is valid because this relationship is optional.
 await page.getByRole('button',{name:/Assign rules/}).click();const picker=page.getByRole('dialog',{name:'Select affected rules',exact:true});await geometry(picker.locator('footer'));assert.equal(await picker.getByRole('button',{name:'Assign (0)',exact:true}).isEnabled(),true);await picker.getByRole('button',{name:'Assign (0)',exact:true}).click();await picker.waitFor({state:'detached'});
 assert.deepEqual(errors,[]);console.log('PASS: all Alarm Rules footer buttons are centered at 36px; incomplete primaries validate on click; valid saves and optional empty selections remain supported.');
}finally{await browser.close();}
