import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const b=await chromium.launch();try{
 const p=await b.newPage({viewport:{width:1366,height:900}});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(`${process.env.BASE_URL||'http://127.0.0.1:5173'}/alarm-rules`);await p.getByRole('button',{name:'Settings',exact:true}).click();await p.getByRole('menuitem',{name:'Alarm rules & Exceptions',exact:true}).click();await p.getByRole('button',{name:'New Alarm Rule',exact:true}).click();await p.getByRole('button',{name:/Add schedule/}).click();await p.waitForTimeout(600);
 const bar=p.locator('.schedule-sheet__bar').first(),d=p.locator('.range-dialog__panel');
 const times=async()=>[await d.getByLabel('Start time hour',{exact:true}).inputValue(),await d.getByLabel('Start time minute',{exact:true}).inputValue(),await d.getByLabel('End time hour',{exact:true}).inputValue(),await d.getByLabel('End time minute',{exact:true}).inputValue()];
 for(const mode of ['click','drag','shift-click']){
  const r=await bar.boundingBox(),x=m=>r.x+12+(r.width-24)*m/1440;
  if(mode==='shift-click')await p.keyboard.down('Shift');await p.mouse.move(x(367),r.y+19);await p.mouse.down();
  if(mode==='drag')await p.mouse.move(x(647),r.y+19,{steps:8});
  await p.mouse.up();await p.keyboard.up('Shift');
  if(mode==='drag') {
    assert.equal(await d.count(),0);
    assert.deepEqual(await bar.locator('.is-range').evaluateAll(ns=>ns.map(n=>[+n.dataset.start,+n.dataset.end])),[[365,645]]);
    await bar.locator('.is-range').click();
  }
  await d.waitFor();
  assert.equal(await d.evaluate(n=>n===document.activeElement),true);
  assert.equal(await p.getByRole('listbox').count(),0);
  assert.equal(await d.locator('h2').innerText(),mode==='drag'?'Edit time range':'New time range');
  await p.keyboard.press('Shift+Tab');
  assert.equal(await d.getByRole('button',{name:mode==='drag'?'Save':/^Add (new )?time range$/,exact:true}).evaluate(n=>n===document.activeElement),true);
  await p.keyboard.press('Tab');
  assert.equal(await d.getByRole('button',{name:'Close',exact:true}).evaluate(n=>n===document.activeElement),true);
  assert.deepEqual(await times(),mode==='drag'?['6','05','10','45']:mode==='shift-click'?['6','07','7','07']:['6','05','7','05']);
  const panelBox=await d.boundingBox();assert.equal(panelBox.width,637);assert.equal(panelBox.height,445);
  assert.equal((await d.locator('.range-dialog__times').boundingBox()).height,124);
  assert.equal((await d.locator('.range-dialog__repeat').boundingBox()).height,121);
  const repeat=await d.locator('.range-dialog__repeat').boundingBox(),label=await d.getByText('Repeat range on...',{exact:true}).boundingBox();assert.ok(label.y>repeat.y&&label.y+label.height<repeat.y+repeat.height);
  if(mode==='drag')await d.screenshot({path:'/tmp/panasonic-new-time-range-updated.png'});
  await d.getByRole('button',{name:mode==='drag'?'Remove':'Cancel',exact:true}).click();
  await d.waitFor({state:'detached'});
 }
 assert.deepEqual(errors,[]);console.log('✓ Drag applies selected times directly; click and edit dialogs focus the panel without opening inputs; keyboard focus stays inside; click uses selected minute +1 hour; Shift-click remains exact; repeat label is inside its card.');
}finally{await b.close();}
