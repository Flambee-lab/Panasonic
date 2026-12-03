import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch();
const base=process.env.BASE_URL||'http://127.0.0.1:5173';
const page=await browser.newPage({viewport:{width:1366,height:768}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
async function idle(selector){await page.waitForFunction(s=>{const p=document.querySelector(s);return p&&!p.inert},selector);await page.locator(selector).evaluate(async p=>Promise.all(p.getAnimations().map(a=>a.finished.catch(()=>{}))));}
async function shell(panelSelector,bodySelector,footerSelector){
 await idle(panelSelector);
 const panel=page.locator(panelSelector),body=page.locator(bodySelector),footer=page.locator(footerSelector);
 const [p,b,f]=await Promise.all([panel.boundingBox(),body.boundingBox(),footer.boundingBox()]);
 assert.ok(p.height>=Math.min(677,(await page.viewportSize()).height-24)-1);
 assert.ok(p.height<=(await page.viewportSize()).height-24+1);
 assert.ok(Math.abs(f.height-68)<1,`Footer height ${f.height}`);
 assert.ok(b.y+b.height<=f.y+1,`Body overlaps footer: ${b.y+b.height} > ${f.y}`);
 assert.ok(Math.abs(f.y+f.height-p.y-p.height)<2);
}
try {
 await page.goto(`${base}/alarm-rules`);await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('menuitem',{name:'Alarm rules & Exceptions',exact:true}).click();await page.getByRole('button',{name:'New Alarm Rule',exact:true}).click();
 await page.getByRole('button',{name:/Add event types/}).click();await shell('.event-sheet__panel','.event-sheet__body','.event-sheet__actions');
 await page.getByRole('button',{name:/^(Add|Edit) Registered people detection$/}).click();
 await shell('.event-sheet__panel','.people-sheet__body','.people-sheet__actions');
 const toolbar=page.locator('.people-sheet__search-header');const y=(await toolbar.boundingBox()).y;
 const peopleScroll=page.locator('.people-sheet__scroll-content');
 await peopleScroll.evaluate(n=>n.scrollTop=10);
 await page.waitForTimeout(50);
 assert.ok(Math.abs((await toolbar.boundingBox()).y-(y-10))<1,'Search initially moves with the cards');
 await peopleScroll.evaluate(n=>n.scrollTop=100);
 await page.waitForTimeout(50);
 const bodyTop=(await page.locator('.people-sheet__body').boundingBox()).y;
 assert.ok(Math.abs((await toolbar.boundingBox()).y-bodyTop-12)<1,'Search pins 12px below the header');
 await peopleScroll.evaluate(n=>n.scrollTop=200);
 await page.waitForTimeout(50);
 assert.ok(Math.abs((await toolbar.boundingBox()).y-bodyTop-12)<1,'Search stays pinned');
 const viewport=await peopleScroll.boundingBox(),footer=await page.locator('.people-sheet__actions').boundingBox();
 assert.ok(Math.abs(viewport.y+viewport.height-footer.y)<1,'Cards clip directly against footer');
 await page.screenshot({path:'/tmp/panasonic-people-sticky-scroll.png'});
 await peopleScroll.evaluate(n=>n.scrollTop=n.scrollHeight);
 const last=await page.locator('.person-card').last().boundingBox(),foot=await page.locator('.people-sheet__actions').boundingBox();assert.ok(last.y+last.height<=foot.y);
 await page.getByRole('textbox',{name:'Search by name or surname',exact:true}).fill('NO MATCH');await shell('.event-sheet__panel','.people-sheet__body','.people-sheet__actions');
 await page.getByRole('button',{name:'Back',exact:true}).click();await idle('.event-sheet__panel');await page.locator('.event-sheet__actions').getByRole('button',{name:'Cancel',exact:true}).click();await page.locator('.event-sheet__panel').waitFor({state:'detached'});
 await page.getByRole('button',{name:/Add schedule/}).click();await shell('.schedule-sheet__panel','.schedule-sheet__body','.schedule-sheet__actions');
 await page.locator('.schedule-sheet__body').evaluate(n=>n.scrollTop=n.scrollHeight);
 const axis=await page.locator('.schedule-sheet__hours').boundingBox(),body=await page.locator('.schedule-sheet__body').boundingBox();assert.ok(axis.y>=body.y-1);
 await page.screenshot({path:'/tmp/panasonic-schedule-shell.png'});
 await page.locator('.schedule-sheet__actions').getByRole('button',{name:'Cancel',exact:true}).click();await page.locator('.schedule-sheet__panel').waitFor({state:'detached'});
 await page.getByRole('button',{name:/Add exceptions/}).click();await shell('.exception-sheet__panel','.exception-sheet__body','.event-sheet__actions');
 await page.getByRole('button',{name:'New exception',exact:true}).click();await shell('.exception-sheet__panel','.exception-new__body','.event-sheet__actions');
 await page.getByRole('button',{name:'Back',exact:true}).click();await idle('.exception-sheet__panel');await page.locator('.event-sheet__actions').getByRole('button',{name:'Cancel',exact:true}).click();await page.locator('.exception-sheet__panel').waitFor({state:'detached'});
 await page.getByRole('button',{name:/Add cameras/}).click();await shell('.exception-sheet__panel','.camera-sheet__body','.camera-sheet__actions');
 const cameraToolbar=page.locator('.camera-sheet__search-header');const cy=(await cameraToolbar.boundingBox()).y;
 await page.locator('.camera-transfer__unassigned .camera-transfer__list').evaluate(n=>n.scrollTop=n.scrollHeight);
 assert.equal((await cameraToolbar.boundingBox()).y,cy);
 await page.locator('.camera-transfer__unassigned .camera-sheet__row:not(:disabled)').first().click();await page.getByRole('button',{name:'Add selected',exact:true}).click();
 await shell('.exception-sheet__panel','.camera-sheet__body','.camera-sheet__actions');
 await page.screenshot({path:'/tmp/panasonic-camera-shell.png'});
 assert.deepEqual(errors,[]);console.log('✓ Shared minimum/maximum, 68px footers outside scroll, traveling then pinned people search, pinned camera filters, accessible last people row, schedule axis and exception editor');
}finally{await browser.close();}
