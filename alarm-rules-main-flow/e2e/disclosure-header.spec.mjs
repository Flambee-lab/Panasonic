import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const browser=await chromium.launch();
try {
  const page=await browser.newPage({viewport:{width:1366,height:900}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`${process.env.BASE_URL||'http://localhost:5173'}/alarm-rules?section=rules`);
  await page.getByRole('button',{name:'Edit After hours',exact:true}).click();
  const sections=page.locator('.workspace-disclosure');
  for(const section of await sections.all()) {
    assert.deepEqual(await section.evaluate(n=>{const s=getComputedStyle(n);return {padding:s.padding,border:s.borderTopWidth,radius:s.borderRadius,background:s.backgroundColor};}),{padding:'16px',border:'1px',radius:'16px',background:'rgba(0, 0, 0, 0)'});
  }
  await page.getByRole('textbox',{name:'Name',exact:true}).blur();
  assert.equal(await page.locator('#alarm-section-name').evaluate(n=>getComputedStyle(n).backgroundColor),'rgba(0, 0, 0, 0)');
  const geometry=await sections.evaluateAll(nodes=>nodes.map(n=>{
    const pill=n.querySelector('.workspace-disclosure__badge').getBoundingClientRect(),edit=n.querySelector('.workspace-disclosure__edit').getBoundingClientRect(),arrow=n.querySelector('.workspace-disclosure__chevron').getBoundingClientRect();
    return {pillHeight:pill.height,editHeight:edit.height,pillCenter:pill.y+pill.height/2,editCenter:edit.y+edit.height/2,arrowRight:arrow.right,pillRight:pill.right,count:n.querySelector('.workspace-disclosure__count').textContent};
  }));
  for(const box of geometry){assert.equal(box.pillHeight,26);assert.equal(box.editHeight,26);assert.equal(box.pillCenter,box.editCenter);assert.ok(box.arrowRight<=box.pillRight);assert.ok(box.count.length);}
  assert.equal(new Set(geometry.map(n=>n.arrowRight)).size,1,'Arrow positions align despite different count lengths');
  const schedule=page.locator('#alarm-section-schedules'),toggle=schedule.locator('.workspace-disclosure__toggle'),pill=schedule.locator('.workspace-disclosure__badge'),edit=schedule.locator('.workspace-disclosure__edit-target');
  const color=()=>pill.evaluate(n=>getComputedStyle(n).backgroundColor);
  await page.mouse.move(0,0);const normal=await color();
  await toggle.hover({position:{x:100,y:25}});
  await page.getByRole('tooltip',{name:'Collapse details',exact:true}).waitFor();
  await page.waitForTimeout(160);assert.notEqual(await color(),normal);
  assert.equal(await toggle.locator('strong').evaluate(n=>getComputedStyle(n).color),'rgb(255, 255, 255)');
  assert.equal(await pill.evaluate(n=>getComputedStyle(n).color),'rgb(130, 138, 236)');
  const visibleTip=page.getByRole('tooltip',{name:'Collapse details',exact:true});
  assert.ok(await visibleTip.evaluate(n=>n.parentElement===document.body));
  const tipBox=await visibleTip.boundingBox();assert.ok(tipBox.x>=0&&tipBox.y>=0&&tipBox.x+tipBox.width<=1366&&tipBox.y+tipBox.height<=900);
  await page.screenshot({path:'/tmp/header-hover-collapse.png'});
  const bounds=await schedule.locator('.workspace-disclosure__header').boundingBox(),editBounds=await edit.boundingBox(),toggleBounds=await toggle.boundingBox();
  assert.equal(editBounds.height,bounds.height);
  assert.equal(editBounds.x+editBounds.width,bounds.x+bounds.width);
  assert.equal(toggleBounds.x,bounds.x);
  assert.equal(toggleBounds.x+toggleBounds.width,editBounds.x);
  assert.equal(toggleBounds.height,bounds.height);
  // Test the green padding, outside the visible 26px pencil control.
  await edit.hover({position:{x:editBounds.width-2,y:6}});await page.waitForTimeout(160);
  assert.equal(await color(),normal);
  assert.equal(await toggle.locator('strong').evaluate(n=>getComputedStyle(n).color),'rgb(255, 255, 255)');
  assert.ok((await edit.locator('img').evaluate(n=>getComputedStyle(n).content)).includes('edit-hover.svg'));
  assert.ok(await page.getByRole('tooltip',{name:'Edit schedules',exact:true}).isVisible());
  assert.equal(await page.getByRole('tooltip',{name:'Collapse details',exact:true}).isVisible(),false);
  await edit.click({position:{x:editBounds.width-2,y:6}});
  assert.equal(await toggle.getAttribute('aria-expanded'),'true','Editing does not collapse the section');
  const modal=page.locator('.schedule-sheet');await modal.getByRole('button',{name:'Cancel',exact:true}).click();await modal.waitFor({state:'detached'});
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  await toggle.click({position:{x:2,y:6}});assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  await toggle.hover();assert.ok(await page.getByRole('tooltip',{name:'Expand details',exact:true}).isVisible());
  await toggle.focus();await page.keyboard.press('Enter');assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await page.getByRole('tab',{name:/^Exceptions/}).click();
  await page.getByRole('button',{name:'Edit Christmas hours',exact:true}).click();
  const hours=page.locator('#exception-summary-hours');
  assert.equal(await hours.evaluate(n=>getComputedStyle(n).padding),'16px');
  assert.equal(await page.locator('#exception-summary-name').evaluate(n=>getComputedStyle(n).borderTopWidth),'1px');
  assert.equal(await hours.locator('.workspace-disclosure__count').innerText(),'3 dates · 4 time ranges');
  await hours.locator('img[src$="disclosure.svg"]').evaluate(n=>n.decode());
  assert.deepEqual(await hours.locator('img[src$="disclosure.svg"]').evaluate(n=>({width:n.getBoundingClientRect().width,height:n.getBoundingClientRect().height})),{width:20,height:20});
  await hours.locator('.workspace-disclosure__toggle').hover({position:{x:100,y:25}});
  await page.screenshot({path:'/tmp/exception-header-counts-right.png'});
  await hours.locator('.workspace-disclosure__edit-target').hover({position:{x:48,y:6}});
  assert.ok(await page.getByRole('tooltip',{name:'Edit dates & hours',exact:true}).isVisible());
  assert.equal(await hours.locator('.workspace-disclosure__badge').evaluate(n=>getComputedStyle(n).height),'26px');
  await hours.locator('.workspace-disclosure__toggle').click();
  await hours.locator('.workspace-disclosure__edit-target').hover({position:{x:48,y:6}});
  const editTip=page.getByRole('tooltip',{name:'Edit dates & hours',exact:true});await editTip.waitFor();
  assert.ok(await editTip.evaluate(n=>n.parentElement===document.body));
  const cardBox=await hours.boundingBox(),editTipBox=await editTip.boundingBox();
  assert.ok(editTipBox.y+editTipBox.height>cardBox.y+cardBox.height,'Tooltip extends past the collapsed card without clipping');
  await page.screenshot({path:'/tmp/tooltip-unclipped-collapsed.png'});
  await page.keyboard.press('Escape');assert.equal(await page.getByRole('tooltip').count(),0);
  assert.ok(await page.locator('.workspace-exception-editor').isVisible());
  assert.deepEqual(errors,[]);
  console.log('PASS: right-aligned arrows, meaningful counts, equal 26px controls, full-height adjacent click areas, isolated hover/tooltips, expand/collapse and independent editing.');
} finally {await browser.close();}
