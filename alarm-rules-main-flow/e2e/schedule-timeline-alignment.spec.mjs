import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch();
try {
const page=await browser.newPage({viewport:{width:1366,height:900}});
await page.goto(`${process.env.BASE_URL||'http://127.0.0.1:5173'}/alarm-rules`);
await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('menuitem',{name:'Alarm rules & Exceptions',exact:true}).click();await page.getByRole('button',{name:'New Alarm Rule',exact:true}).click();await page.getByRole('button',{name:/Add schedule/}).click();await page.waitForTimeout(600);
assert.deepEqual(await page.locator('.schedule-sheet__hours-track span').allTextContents(),['12 AM','2 AM','4 AM','6 AM','8 AM','10 AM','12 PM','2 PM','4 PM','6 PM','8 PM','10 PM']);
const bar=page.locator('.schedule-sheet__bar').first();await bar.click({position:{x:200,y:19}});
const dialog=page.locator('.range-dialog__panel');await dialog.waitFor();
for(const [label,hour] of [['Start time','6'],['End time','10']]){
 await dialog.getByLabel(`${label} hour`,{exact:true}).fill(hour);await dialog.getByLabel(`${label} minute`,{exact:true}).fill('00');await dialog.getByRole('group',{name:`${label} period`,exact:true}).getByRole('button',{name:'AM',exact:true}).click();
}
await dialog.getByRole('button',{name:/^Add (new )?time range$/}).click();await dialog.waitFor({state:'detached'});await page.mouse.move(0,0);
for(const width of [1000,1366,1728]){
 await page.setViewportSize({width,height:900});await page.waitForTimeout(450);
 const data=await page.evaluate(()=>{
  const labels=[...document.querySelectorAll('.schedule-sheet__hours-track span')].map(n=>{const r=n.getBoundingClientRect();return r.x});
  const bar=document.querySelector('.schedule-sheet__bar').getBoundingClientRect();const range=document.querySelector('.schedule-sheet__segment.is-range').getBoundingClientRect();
  const guides=[...document.querySelector('.schedule-sheet__guides').children].map(n=>n.getBoundingClientRect().left);
  return {labels,guides,barLeft:bar.left+12,barWidth:bar.width-24,start:range.left,end:range.right};
 });
 for(let i=0;i<12;i++){assert.ok(Math.abs(data.labels[i]-(data.barLeft+data.barWidth*i/12))<.03);assert.ok(Math.abs(data.guides[i]+.5-data.labels[i])<.03);}
 assert.equal(data.guides.length,13);assert.ok(Math.abs(data.guides[12]-(data.barLeft+data.barWidth))<1);
 assert.ok(Math.abs(data.start-data.labels[3])<.03,'6AM range starts at 6AM label');assert.ok(Math.abs(data.end-data.labels[5])<.03,'10AM range ends at 10AM label');
 console.log(`✓ ${width}px: left-aligned labels, 13 boundary guides and 6–10AM range align on the same 24h scale`);
}
// End gutters remain clickable; their cursor labels clamp to the endpoints.
const outer=await bar.boundingBox();await page.mouse.move(outer.x+2,outer.y+19);
assert.equal(await page.locator('.schedule-sheet__marker > span').first().innerText(),'12:00 AM');
await bar.click({position:{x:2,y:19}});await dialog.waitFor();
assert.equal(await dialog.getByLabel('Start time hour',{exact:true}).inputValue(),'12');
assert.equal(await dialog.getByLabel('Start time minute',{exact:true}).inputValue(),'00');
await dialog.getByRole('button',{name:'Cancel',exact:true}).click();await page.mouse.move(0,0);
await page.screenshot({path:'/tmp/panasonic-schedule-aligned.png'});
}finally{await browser.close();}
