import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch();
try{
 for(const deletionOrder of [['rule','exception'],['exception','rule']])for(const undoOrder of [['rule','exception'],['exception','rule']]){
  const page=await browser.newPage({viewport:{width:1366,height:900}});
  await page.goto(`${process.env.BASE_URL||'http://localhost:5173'}/alarm-rules?section=rules`);
  const tab=kind=>page.getByRole('tab',{name:kind==='rule'?/^Rules/:/^Exceptions/}).click();
  const names={rule:'After hours',exception:'Christmas hours'};
  for(const kind of deletionOrder){await tab(kind);await page.getByRole('button',{name:`Delete ${names[kind]}`,exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Delete',exact:true}).click();}
  for(const [index,kind] of undoOrder.entries()){
   await page.locator('.workspace-toast').filter({hasText:`“${names[kind]}” deleted.`}).getByRole('button',{name:'Undo',exact:true}).click();
   if(index===0&&kind==='rule'){
    await tab('exception');assert.equal(await page.locator('[data-exception-id="christmas"]').count(),0,'Restoring rule must not restore separately deleted exception');
   }
  }
  await tab('exception');
  assert.ok(await page.getByRole('button',{name:'View 2 rules using Christmas hours',exact:true}).isVisible(),`restore assignments ${deletionOrder}/${undoOrder}`);
  await tab('rule');assert.equal(await page.getByRole('switch',{name:'After hours',exact:true}).getAttribute('aria-checked'),'true');
  // Confirm keyboard focus remains in the modal, then Escape restores the trigger.
  const trigger=page.getByRole('button',{name:'Delete After hours',exact:true});await trigger.click();
  const guard=page.getByRole('dialog',{name:'Delete alarm rule?',exact:true});
  assert.ok(await guard.getByRole('button',{name:'Keep it',exact:true}).evaluate(n=>n===document.activeElement));
  await page.keyboard.press('Shift+Tab');assert.ok(await guard.getByRole('button',{name:'Delete',exact:true}).evaluate(n=>n===document.activeElement));
  await page.keyboard.press('Tab');assert.ok(await guard.getByRole('button',{name:'Keep it',exact:true}).evaluate(n=>n===document.activeElement));
  await page.keyboard.press('Escape');await guard.waitFor({state:'detached'});await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Delete After hours');
  await page.close();
 }
 console.log('PASS: all four related Delete/Undo orderings preserve independent deletions and restore assignments; modal Tab/Shift+Tab/Escape and focus return.');
}finally{await browser.close();}
