import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const browser=await chromium.launch();
try {
  const page=await browser.newPage({viewport:{width:1366,height:900}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`${process.env.BASE_URL||'http://localhost:5173'}/alarm-rules?section=exceptions`);
  await page.getByRole('button',{name:'New exception',exact:true}).click();
  await page.getByRole('button',{name:/Assign rules/}).click();
  const picker=page.getByRole('dialog',{name:'Select affected rules',exact:true});
  const row=picker.locator('.workspace-assignment').filter({hasText:'After hours'}),check=row.getByRole('checkbox');
  assert.equal(await picker.locator('.workspace-assignment').last().evaluate(n=>getComputedStyle(n).borderBottomWidth),'0px');
  assert.equal(await row.evaluate(n=>getComputedStyle(n).borderBottomWidth),'1px');
  const search=picker.getByRole('searchbox',{name:'Search alarm rules',exact:true});
  await search.fill('After hours');
  assert.equal(await row.evaluate(n=>getComputedStyle(n).borderBottomWidth),'0px');
  await search.fill('');
  const rect=await row.boundingBox();
  await row.hover({position:{x:rect.width-4,y:6}});
  assert.equal(await row.evaluate(n=>getComputedStyle(n).cursor),'pointer');
  assert.equal(await check.evaluate(n=>getComputedStyle(n).borderTopColor),'rgb(130, 138, 236)');
  // Padding, title, metadata and checkbox each toggle once.
  await row.click({position:{x:rect.width-4,y:6}});assert.ok(await check.isChecked());
  assert.ok((await row.getAttribute('class')).includes('is-selected'));
  await row.getByText('After hours',{exact:true}).click();assert.equal(await check.isChecked(),false);
  await row.getByText('12 Cameras',{exact:true}).click();assert.ok(await check.isChecked());
  await check.click();assert.equal(await check.isChecked(),false);
  await check.focus();await page.keyboard.press('Space');assert.ok(await check.isChecked());
  assert.equal(await row.evaluate(n=>getComputedStyle(n).outlineWidth),'2px');
  await page.screenshot({path:'/tmp/assignment-row-selected-hover.png'});
  assert.equal(await picker.locator('.workspace-assignment.is-locked').count(),0);
  assert.ok(await picker.getByRole('button',{name:'Assign (1)',exact:true}).isVisible());
  await picker.getByRole('button',{name:'Cancel',exact:true}).click();await picker.waitFor({state:'detached'});
  await page.getByRole('button',{name:/Assign rules/}).click();
  assert.equal(await picker.getByRole('checkbox',{checked:true}).count(),0);
  await row.click({position:{x:rect.width-4,y:6}});
  await picker.getByRole('button',{name:'Assign (1)',exact:true}).click();await picker.waitFor({state:'detached'});
  await page.getByRole('button',{name:'Edit affected rules',exact:true}).click();
  assert.ok(await check.isChecked());
  assert.deepEqual(errors,[]);
  console.log('PASS: full-row padding/title/count/checkbox clicks, no double toggles, selected/hover/focus affordances, Space, Cancel and assignment persistence.');
} finally {await browser.close();}
