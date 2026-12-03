import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch();
const base=process.env.BASE_URL||'http://127.0.0.1:5173';
try {
 for(const [width,height] of [[1728,966],[1366,900],[900,600]]) {
  const page=await browser.newPage({viewport:{width,height}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const idle=async selector=>{await page.waitForFunction(s=>{const p=document.querySelector(s);return p&&!p.inert},selector);await page.locator(selector).evaluate(async p=>{await Promise.all(p.getAnimations().map(a=>a.finished.catch(()=>{})))});};
  const size=selector=>page.locator(selector).evaluate(p=>p.offsetHeight);
  await page.goto(`${base}/alarm-rules`);
  await page.getByRole('button',{name:'Settings',exact:true}).click();
  await page.getByRole('menuitem',{name:'Alarm rules & Exceptions',exact:true}).click();
  await page.getByRole('button',{name:'New Alarm Rule',exact:true}).click();
  await page.getByRole('button',{name:/Add exceptions/}).click();
  await idle('.exception-sheet__panel');
  const floor=await size('.exception-sheet__panel');
  await page.getByRole('button',{name:'Use shared exception list',exact:true}).click();
  await page.getByRole('heading',{name:'Shared exception lists',exact:true}).waitFor();
  await idle('.exception-sheet__panel');
  assert.ok(await size('.exception-sheet__panel')>=Math.min(677,height-24)-2, `Shared ${await size('.exception-sheet__panel')}, empty ${floor}`);
  await page.locator('.event-sheet__actions').getByRole('button',{name:'Cancel',exact:true}).click();
  await page.locator('.exception-sheet__panel').waitFor({state:'detached'});
  await page.getByRole('button',{name:/Add event types/}).click();
  await idle('.event-sheet__panel');
  const before=await size('.event-sheet__panel');assert.ok(before>=Math.min(677,height-24)-2);
  await page.getByRole('button',{name:/^(Add|Edit) Registered people detection$/}).click();
  await page.getByRole('heading',{name:'Registered people detection',exact:true}).waitFor();
  await idle('.event-sheet__panel');
  const expanded=await size('.event-sheet__panel');
  await page.getByRole('button',{name:'Caleb Brooks',exact:true}).click();
  await page.getByRole('button',{name:'Luca Moretti',exact:true}).click();
  await page.getByRole('button',{name:'Add 2 people',exact:true}).click();
  await idle('.event-sheet__panel');
  const returned=await size('.event-sheet__panel');
  assert.ok(returned>=Math.min(677,height-24)-2,`Returned ${returned}, floor ${floor}`);
  assert.ok(returned<=height-24+2);
  if(width>=1366&&expanded>before+10)assert.ok(returned<expanded-10,`Did not shrink: ${expanded} -> ${returned}`);
  if(width===1728)await page.screenshot({path:'/tmp/panasonic-modal-size-return.png'});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.getByRole('button',{name:/^Edit Registered people detection$/}).click();
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await idle('.event-sheet__panel');
  assert.ok(await size('.event-sheet__panel')>=Math.min(677,height-24)-2);
  assert.deepEqual(errors,[]);
  console.log(`✓ ${width}×${height}: Exceptions floor ${floor}px; Event Types ${before} → ${expanded} → ${returned}px; reduced motion`);
  await page.close();
 }
} finally {await browser.close();}
