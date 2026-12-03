import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch();
try {
 const page=await browser.newPage({viewport:{width:1366,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`${process.env.BASE_URL||'http://127.0.0.1:5173'}/alarm-rules`);
 await page.getByRole('button',{name:'Settings',exact:true}).click();
 await page.getByRole('menuitem',{name:'Alarm rules & Exceptions',exact:true}).click();
 await page.getByRole('button',{name:'New Alarm Rule',exact:true}).click();
 await page.getByRole('button',{name:/Add cameras/}).click();
 const sheet=page.locator('.camera-sheet');
 await sheet.getByRole('button',{name:'All alarm rules',exact:true}).click();
 const labels=await sheet.getByRole('listbox',{name:'Alarm rules',exact:true}).getByRole('option').allTextContents();
 for(const name of ['All alarm rules','After hours','Midday lunch hours']) assert.ok(labels.includes(name));
 assert.ok(!labels.includes('On this rule')&&!labels.includes('Not on this rule'));
 await sheet.getByRole('option',{name:'After hours',exact:true}).click();
 await sheet.getByRole('button',{name:'Alarm rules: 1 selected',exact:true}).click();
 assert.equal(await sheet.locator('.camera-sheet__row').count(),12);
 await sheet.getByRole('button',{name:'Alarm rules: 1 selected',exact:true}).click();
 await sheet.getByRole('option',{name:'Midday lunch hours',exact:true}).click();
 await sheet.getByRole('button',{name:'Alarm rules: 2 selected',exact:true}).click();
 // Both current sample rules contain twelve available cameras.
 assert.equal(await sheet.locator('.camera-sheet__row').count(),24);
 await sheet.getByRole('button',{name:'Clear filters',exact:true}).click();
 // Exercise live rule changes with the same camera component and real catalog.
 await page.evaluate(async()=>{
  const {default:React}=await import('/node_modules/.vite/deps/react.js');
  const {default:ReactDOM}=await import('/node_modules/.vite/deps/react-dom_client.js');
  const {default:CameraSheet}=await import('/src/components/CameraSheet.jsx');
  const host=document.createElement('div');document.body.append(host);
  window.filterRoot=ReactDOM.createRoot(host);
  window.renderFilter=(rules,currentRuleId='editing')=>window.filterRoot.render(React.createElement(CameraSheet,{rules,currentRuleId,onClose:()=>{},onAssign:()=>{}}));
  for(const child of document.body.children) if(child!==host) child.style.display='none';
  window.renderFilter([{id:'editing',name:'Current rule',cameraIds:['cam-3']},{id:'existing',name:'Existing rule',cameraIds:['cam-1']}]);
 });
 const active=page.locator('.camera-sheet:visible');
 await active.getByRole('button',{name:'All alarm rules',exact:true}).click();
 assert.equal(await active.getByRole('option',{name:'Current rule',exact:true}).count(),0);
 await active.getByRole('option',{name:'Existing rule',exact:true}).click();
 assert.equal(await active.locator('.camera-sheet__row').count(),1);
 await page.evaluate(()=>window.renderFilter([{id:'editing',name:'Current rule',cameraIds:['cam-3']},{id:'existing',name:'Renamed rule',cameraIds:['cam-2']},{id:'new',name:'Newly created rule',cameraIds:['cam-4']} ]));
 await active.getByRole('option',{name:'Newly created rule',exact:true}).waitFor();
 assert.equal(await active.getByRole('option',{name:'Renamed rule',exact:true}).getAttribute('aria-selected'),'true');
 assert.match(await active.locator('.camera-sheet__row').innerText(),/Axis P5635-E 0002/);
 await active.getByRole('option',{name:'Newly created rule',exact:true}).click();
 assert.equal(await active.locator('.camera-sheet__row').count(),2);
 await page.evaluate(()=>window.renderFilter([{id:'editing',name:'Current rule',cameraIds:['cam-3']}]));
 await active.getByRole('button',{name:'All alarm rules',exact:true}).waitFor();
 assert.equal(await active.getByRole('option',{name:'Newly created rule',exact:true}).count(),0);
 assert.ok(await active.locator('.camera-sheet__row').count()>2);
 assert.deepEqual(errors,[]);
 console.log('✓ Actual rule names, camera membership, multi-selection, current-rule exclusion, live creation/rename/membership/deletion updates.');
}finally{await browser.close();}
