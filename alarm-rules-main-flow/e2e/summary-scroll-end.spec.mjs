import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch();
const base=process.env.BASE_URL||'http://127.0.0.1:5173';
try {
 for(const height of [768,900]) {
  const page=await browser.newPage({viewport:{width:1366,height}});
  await page.goto(`${base}/alarm-rules`);
  await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('menuitem',{name:'Alarm rules & Exceptions',exact:true}).click();await page.getByRole('button',{name:'New Alarm Rule',exact:true}).click();
  const body=page.locator('.alarm-rule__body');
  const nav=page.getByRole('navigation',{name:'Rule sections',exact:true});
  const camera=nav.getByRole('button',{name:'Affected cameras',exact:true});
  const max=await body.evaluate(n=>n.scrollHeight-n.clientHeight);
  if(max>8) {
   await body.evaluate(n=>n.scrollTop=n.scrollHeight);
   await page.waitForFunction(()=>document.querySelector('.alarm-rule__nav [aria-current="location"]')?.textContent.trim()==='Affected cameras');
   assert.equal(await camera.getAttribute('aria-current'),'location');
   const before=await body.evaluate(n=>({top:n.scrollTop,total:n.scrollHeight}));
   await page.mouse.move(1100,height-150);await page.mouse.wheel(0,400);
   await page.waitForTimeout(100);
   assert.deepEqual(await body.evaluate(n=>({top:n.scrollTop,total:n.scrollHeight})),before);
   await body.evaluate(n=>n.scrollTop=0);
   await page.waitForFunction(()=>document.querySelector('.alarm-rule__nav [aria-current="location"]')?.textContent.trim()==='Name');
  }
  await camera.click();assert.equal(await camera.getAttribute('aria-current'),'location');
  await page.evaluate(()=>{
   const prefix='panasonic-review:v1:/alarm-rules:NewAlarmRule:';
   const values={eventTypeIds:['people'],savedPeopleIds:['mateo'],savedCameraIds:['cam-1'],savedSchedule:{repeat:'weekly',ranges:{Monday:[{start:600,end:720}]}},savedExceptions:Array.from({length:5},(_,i)=>({id:`end-${i}`,name:`Exception ${i+1}`,type:'hours',dates:['2026-11-27'],ranges:[{start:600,end:720}],repeatYearly:false}))};
   for(const [key,value] of Object.entries(values))sessionStorage.setItem(prefix+key,JSON.stringify(value));
  });
  await page.reload();
  await body.waitFor();
  await body.evaluate(n=>n.scrollTop=n.scrollHeight);
  await page.waitForFunction(()=>document.querySelector('.alarm-rule__nav [aria-current="location"]')?.textContent.trim()==='Affected cameras');
  await body.evaluate(n=>n.scrollTop-=200);
  await page.waitForFunction(()=>document.querySelector('.alarm-rule__nav [aria-current="location"]')?.textContent.trim()!=='Affected cameras');
  await body.evaluate(n=>n.scrollTop=0);
  await page.waitForFunction(()=>document.querySelector('.alarm-rule__nav [aria-current="location"]')?.textContent.trim()==='Name');
  await page.close();
  console.log(`✓ ${height}px: bottom selects cameras, extra wheel does not change position/content, upward scroll returns to Name, clicks remain explicit`);
 }
} finally {await browser.close();}
