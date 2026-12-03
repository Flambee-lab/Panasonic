import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch();try{
 const p=await browser.newPage({viewport:{width:1366,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:5173/alarm-rules?review=removed-person');
 await p.getByRole('heading',{name:'Edit alarm rule',exact:true}).waitFor();
 assert.equal(await p.getByText(/removed from the registry/).count(),0);
 await p.getByRole('textbox',{name:'Name',exact:true}).fill('People warning removed');
 await p.getByRole('button',{name:'Save',exact:true}).click();
 await p.getByRole('dialog',{name:'Alarm rules',exact:true}).waitFor();
 await p.goto('http://127.0.0.1:5173/alarm-rules?review=covered-exception');
 const covered=p.locator('.exception-list__row.is-lost');await covered.waitFor();assert.match(await covered.innerText(),/Doesn't apply. A more specific exception covers these dates/);assert.equal(await covered.locator('.exception-list__name em').evaluate(n=>getComputedStyle(n).color),'rgb(226, 177, 90)');await p.waitForTimeout(500);await p.screenshot({path:'/tmp/panasonic-review-covered-exception.png'});
 // A revision greater than one must save directly without a fake concurrency alert.
 await p.getByRole('button',{name:'Save & continue',exact:true}).click();await p.getByRole('textbox',{name:'Name',exact:true}).fill('Review saved rule');await p.getByRole('button',{name:'Save',exact:true}).click();await p.getByRole('dialog',{name:'Alarm rules',exact:true}).waitFor();assert.equal(await p.getByText('This rule changed',{exact:true}).count(),0);
 await p.goto('http://127.0.0.1:5173/alarm-rules?review=new-exception');await p.locator('.exception-layout').waitFor();assert.equal(await p.getByRole('button',{name:'Save Exception',exact:true}).isEnabled(),false);assert.equal(await p.locator('.exception-new__block').count(),0);await p.waitForTimeout(500);await p.screenshot({path:'/tmp/panasonic-review-empty-exception.png'});
 assert.deepEqual(errors,[]);console.log('✓ Removed-person notice and save warning are gone; covered-exception warning stays visible; revision 3 saves without the old conflict modal.');
}finally{await browser.close();}
