import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const base=process.env.BASE_URL||'http://localhost:5173';
 await page.goto(`${base}/alarm-rules?section=rules`);
 await page.getByRole('button',{name:'Edit After hours',exact:true}).click();
 const name=page.getByRole('textbox',{name:'Name',exact:true});
 await name.fill('  MIDDAY LUNCH HOURS  ');await page.getByRole('button',{name:'Save changes',exact:true}).click();
 await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Name');
 assert.equal(await name.getAttribute('aria-invalid'),'true');assert.ok(await page.locator('#alarm-section-name').getByRole('alert').isVisible());
 assert.equal(await page.getByRole('dialog').count(),0);
 await name.fill('After hours');await page.getByRole('button',{name:'Save changes',exact:true}).click();
 const remove=async(name,kind)=>{await page.getByRole('button',{name:`Delete ${name}`,exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Delete',exact:true}).click();};
 for(const name of ['After hours','Midday lunch hours'])await remove(name,'rule');
 const empty=page.locator('.workspace-empty');await empty.waitFor();
 const box=await empty.boundingBox();assert.ok(Math.abs(768-box.y-box.height-104)<1);
 assert.equal(await page.locator('.alarm-workspace__footer').count(),0);
 // Undo both deletions in reverse order; counts and empty state must recover.
 for(const name of ['Midday lunch hours','After hours'])await page.locator('.workspace-toast').filter({hasText:`“${name}” deleted.`}).getByRole('button',{name:'Undo',exact:true}).click();
 assert.equal(await page.locator('[data-rule-id]').count(),2);
 // Long single-word names must not overflow the delete confirmation.
 const longName='LongRuleName'.repeat(18);
 await page.getByRole('button',{name:'Edit After hours',exact:true}).click();
 await name.fill(longName);await page.getByRole('button',{name:'Save changes',exact:true}).click();
 await page.getByRole('button',{name:`Delete ${longName}`,exact:true}).click();
 const guard=page.getByRole('dialog',{name:'Delete alarm rule?',exact:true});
 assert.equal(await guard.locator('strong').innerText(),`“${longName}”`);
 assert.ok(await guard.evaluate(n=>n.scrollWidth<=n.clientWidth));
 const bounds=await guard.boundingBox();assert.ok(bounds.y>=0&&bounds.y+bounds.height<=768);
 await page.keyboard.press('Escape');await guard.waitFor({state:'detached'});
 // Cancelling changes to an existing exception keeps saved assignments and dates.
 await page.getByRole('tab',{name:/^Exceptions/}).click();
 await page.getByRole('button',{name:'Edit Christmas hours',exact:true}).click();
 await page.getByRole('button',{name:'Edit date-specific hours',exact:true}).click();
 const dates=page.getByRole('dialog',{name:'Dates & hours',exact:true});
 await dates.getByRole('button',{name:'Clear (3)',exact:true}).click();assert.ok(await dates.getByRole('button',{name:'Apply dates & hours',exact:true}).isDisabled());
 await dates.getByRole('button',{name:'Cancel',exact:true}).click();await dates.waitFor({state:'detached'});
 await page.getByRole('button',{name:'Edit affected rules',exact:true}).click();
 const picker=page.getByRole('dialog',{name:'Select affected rules',exact:true});
 while(await picker.getByRole('checkbox',{checked:true}).count())await picker.getByRole('checkbox',{checked:true}).first().uncheck();
 await picker.getByRole('button',{name:'Cancel',exact:true}).click();await picker.waitFor({state:'detached'});
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 assert.ok(await page.getByRole('button',{name:'View 2 rules using Christmas hours',exact:true}).isVisible());
 assert.deepEqual(errors,[]);
 console.log('PASS: duplicate names, two deletions to empty and reverse Undo, viewport bottom gap, 216-character names, confirmation containment, cancelled dates and assignment changes, no browser errors.');
}finally{await browser.close();}
