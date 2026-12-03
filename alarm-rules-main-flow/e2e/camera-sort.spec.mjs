import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {sortCameras} from '../../shared/utils/camera-sort.js';
const fixture=[{id:'2',name:'Camera 2',modifiedAt:'2026-11-24'},{id:'1',name:'Camera 1'},{id:'3',name:'Camera 10',modifiedAt:'2026-11-25'}];
assert.deepEqual(sortCameras(fixture).map(c=>c.id),['1','2','3']);
assert.deepEqual(sortCameras(fixture,{field:'modified',direction:'desc'}).map(c=>c.id),['3','2','1']);
assert.deepEqual(sortCameras(fixture,{field:'modified',direction:'asc'}).map(c=>c.id),['2','3','1']);
assert.deepEqual(fixture.map(c=>c.id),['2','1','3']);
const browser=await chromium.launch();
try {
 const page=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`${process.env.BASE_URL||'http://127.0.0.1:5173'}/alarm-rules`);
 await page.evaluate(async()=>{
  const {default:React}=await import('/node_modules/.vite/deps/react.js');
  const {default:ReactDOM}=await import('/node_modules/.vite/deps/react-dom_client.js');
  const {default:CameraSheet}=await import('/src/components/CameraSheet.jsx');
  const {CAMERAS}=await import('/src/data/alarm-cameras.js');
  window.cameraCatalog=CAMERAS;
  document.getElementById('root')?.remove();
  const host=document.createElement('div');document.body.append(host);
  window.sortRoot=ReactDOM.createRoot(host);
  window.sortRoot.render(React.createElement(CameraSheet,{initialIds:['cam-1','cam-2','cam-3','cam-5'],onClose:()=>window.sortSheetClosed=true,onAssign:ids=>window.savedIds=ids}));
 });
 const sheet=page.locator('.camera-sheet'),left=sheet.getByRole('region',{name:'Unassigned cameras',exact:true}),right=sheet.getByRole('region',{name:'Assigned cameras',exact:true});
 await right.locator('[data-camera-id]').first().waitFor();
 const trigger=sheet.getByRole('button',{name:'Sort cameras',exact:true});
 const menu=page.getByRole('menu',{name:'Sort cameras',exact:true});
 const option=name=>menu.getByRole('menuitemradio',{name,exact:true});
 const ids=region=>region.locator('[data-camera-id]').evaluateAll(nodes=>nodes.map(n=>n.dataset.cameraId));
 const checkOrder=async(field,direction)=>{
  for(const region of [left,right]) {
   const visibleIds=await ids(region);
   const expected=await page.evaluate(({visibleIds,field,direction})=>{
    const names=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
    return visibleIds.map(id=>window.cameraCatalog.find(c=>c.id===id)).sort((a,b)=>{
     const diff=field==='modified'?Date.parse(a.modifiedAt)-Date.parse(b.modifiedAt):names.compare(a.name,b.name);
     return diff*(direction==='desc'?-1:1)||(field==='modified'?names.compare(a.name,b.name):0);
    }).map(c=>c.id);
   },{visibleIds,field,direction});
   assert.deepEqual(visibleIds,expected);
  }
 };
 await checkOrder('name','asc');
 const pendingId=await left.locator('[data-camera-id]').first().getAttribute('data-camera-id');
 await left.locator(`[data-camera-id="${pendingId}"]`).click();
 await trigger.click();assert.equal(await option('Name').getAttribute('aria-checked'),'true');assert.equal(await option('A to Z').getAttribute('aria-checked'),'true');
 await option('Z to A').click();await checkOrder('name','desc');
 assert.equal(await left.locator(`[data-camera-id="${pendingId}"]`).getAttribute('aria-pressed'),'true');
 await option('Date modified').click();assert.equal(await option('Newest first').getAttribute('aria-checked'),'true');await checkOrder('modified','desc');
 await option('Oldest first').click();await checkOrder('modified','asc');
 assert.equal(await right.locator('[data-camera-id]').count(),4);
 await page.screenshot({path:'/tmp/panasonic-camera-sort-expanded.png'});
 await page.keyboard.press('Escape');assert.equal(await menu.count(),0);assert.equal(await page.evaluate(()=>window.sortSheetClosed),undefined);assert.ok(await trigger.evaluate(n=>n===document.activeElement));
 await page.keyboard.press('ArrowDown');assert.ok(await option('Oldest first').evaluate(n=>n===document.activeElement));
 await page.keyboard.press('End');assert.ok(await option('Date modified').evaluate(n=>n===document.activeElement));
 await page.keyboard.press('Escape');
 await sheet.getByRole('textbox',{name:'Search cameras',exact:true}).fill('Dahua');assert.equal(await right.locator('[data-camera-id]').count(),4);
 await sheet.getByRole('button',{name:'Collapse Assigned',exact:true}).click();
 await trigger.click();
 const verifyBounds=async()=>{const r=await menu.boundingBox();const size=page.viewportSize();assert.ok(r.x>=0&&r.y>=0&&r.x+r.width<=size.width&&r.y+r.height<=size.height);assert.ok(await option('Date modified').evaluate(n=>{const r=n.getBoundingClientRect();return n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));};
 await verifyBounds();await page.screenshot({path:'/tmp/panasonic-camera-sort-collapsed.png'});
 await sheet.getByRole('heading').first().click();assert.equal(await menu.count(),0);
 await page.setViewportSize({width:390,height:844});await trigger.click();await verifyBounds();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.screenshot({path:'/tmp/panasonic-camera-sort-mobile.png'});
 assert.deepEqual(errors,[]);console.log('PASS: sorting both columns, stable selections, field defaults, keyboard, collapsed and mobile menu');
} finally {await browser.close();}
