import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const browser=await chromium.launch();
try {
 const page=await browser.newPage({viewport:{width:1366,height:900}});
 await page.goto('http://127.0.0.1:5173/alarm-rules');
 await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('menuitem',{name:'Alarm rules & Exceptions',exact:true}).click();await page.getByRole('button',{name:'New Alarm Rule',exact:true}).click();await page.getByRole('button',{name:/Add exceptions/}).click();await page.getByRole('button',{name:'New exception',exact:true}).click();
 const form=page.locator('.exception-layout');await form.waitFor();await page.waitForTimeout(600);
 const month=await form.locator('.exception-new__month p').innerText();const day=n=>form.getByRole('button',{name:month.replace(' ',` ${n}, `),exact:true});
 const count=()=>form.locator('.is-range-day').count();const selected=()=>form.locator('.exception-new__days [aria-pressed="true"]').count();
 await form.getByRole('tab',{name:'Date range',exact:true}).click();await day(6).click();
 await day(12).hover();assert.equal(await count(),7);assert.equal(await selected(),1);assert.equal(await form.locator('.is-range-preview-end').innerText(),'12');assert.ok(await form.getByRole('button',{name:'Clear (1)',exact:true}).isEnabled());
 await form.locator('.exception-layout__dates').screenshot({path:'/tmp/panasonic-date-range-preview.png'});
 await day(9).hover();assert.equal(await count(),4);assert.equal(await form.locator('.is-range-preview-end').innerText(),'9');
 await form.locator('h3').first().hover();assert.equal(await count(),1);assert.equal(await selected(),1);
 await day(12).click();assert.equal(await selected(),7);assert.equal(await form.locator('.is-range-preview-end').count(),0);
 await day(15).hover();assert.equal(await count(),7);assert.equal(await selected(),7);
 // A new initial date replaces the confirmed range; previews also work backwards.
 await day(12).click();await day(6).hover();assert.equal(await count(),7);assert.equal(await selected(),1);await day(6).click();assert.equal(await selected(),7);
 // Keyboard focus previews the endpoint without confirming it.
 await day(20).click();await day(24).focus();assert.equal(await count(),5);assert.equal(await selected(),1);await day(24).press('Enter');assert.equal(await selected(),5);
 await form.getByRole('button',{name:'Clear (5)',exact:true}).click();assert.equal(await count(),0);assert.equal(await selected(),0);
 await form.getByRole('tab',{name:'Single dates',exact:true}).click();await day(6).click();await day(12).hover();assert.equal(await selected(),1);assert.equal(await count(),0);
 console.log('✓ Live range preview follows hover/focus, highlights the candidate end, leaves actual dates untouched until confirmation, clears on exit, supports reverse selection and keeps single dates independent.');
} finally { await browser.close(); }
