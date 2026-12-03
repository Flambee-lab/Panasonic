import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const browser=await chromium.launch();
const base=process.env.BASE_URL||'http://localhost:5173';
try {
  for(const editing of [false,true]) {
    const page=await browser.newPage({viewport:{width:1366,height:900}});
    await page.goto(`${base}/alarm-rules?section=rules`);
    await page.getByRole('button',{name:editing?'Edit After hours':'New Alarm Rule',exact:true}).click();
    if(!editing) {
      await page.evaluate(async()=>{
        const {WORKSPACE_RULES}=await import('/src/data/alarm-workspace.js');
        const r=WORKSPACE_RULES[0];
        for(const [key,value] of Object.entries({savedCameraIds:r.cameraIds,eventTypeIds:r.eventTypeIds,savedPeopleIds:r.peopleIds,savedSchedule:r.schedule,savedExceptions:r.exceptions}))
          sessionStorage.setItem(`panasonic-review:v1:/alarm-rules:NewAlarmRule:${key}`,JSON.stringify(value));
      });
      await page.reload();
    }
    const events=page.locator('#alarm-section-events');
    await events.getByRole('button',{name:'Edit event types',exact:true}).click();
    const eventSheet=page.getByRole('dialog',{name:'Event Types',exact:true});
    await eventSheet.getByRole('button',{name:'Remove all 3',exact:true}).click();
    await eventSheet.getByRole('button',{name:'Save event types',exact:true}).click();
    await eventSheet.waitFor({state:'detached'});
    assert.ok(await events.getByRole('button',{name:/Add event types/}).isVisible());
    assert.equal(await events.locator('.workspace-disclosure').count(),0);

    const cameras=page.locator('#alarm-section-cameras');
    await cameras.getByRole('button',{name:'Edit cameras',exact:true}).click();
    const cameraSheet=page.locator('.camera-sheet');
    await cameraSheet.getByRole('button',{name:'Remove all assigned cameras',exact:true}).click();
    await cameraSheet.getByRole('button',{name:'Assign (0)',exact:true}).click();
    assert.ok(await cameraSheet.isVisible());
    assert.ok(await cameraSheet.getByRole('alert').isVisible());
    await cameraSheet.getByRole('button',{name:'Cancel',exact:true}).click();
    await cameraSheet.waitFor({state:'detached'});
    assert.ok(await cameras.getByRole('button',{name:'Edit cameras',exact:true}).isVisible());

    const exceptions=page.locator('#alarm-section-exceptions');
    await exceptions.getByRole('button',{name:'Edit exceptions',exact:true}).click();
    const sheet=page.getByRole('dialog',{name:'Exceptions (3)',exact:true});
    for(const name of ['Christmas hours','New Year’s Day','Early closing'])
      await page.locator('.exception-sheet').getByRole('button',{name:`Remove ${name}`,exact:true}).click();
    await page.locator('.exception-sheet').getByRole('button',{name:'Save & continue',exact:true}).click();
    await sheet.waitFor({state:'detached'});
    assert.ok(await exceptions.getByRole('button',{name:/Add exceptions/}).isVisible());
    assert.equal(await exceptions.locator('.workspace-disclosure').count(),0);
    await page.close();
  }
  for(const editing of [false,true]) {
    const page=await browser.newPage({viewport:{width:1366,height:900}});
    await page.goto(`${base}/alarm-rules?section=exceptions`);
    await page.getByRole('button',{name:editing?'Edit Christmas hours':'New exception',exact:true}).click();
    if(!editing){
      await page.evaluate(()=>sessionStorage.setItem('panasonic-review:v1:/alarm-rules:WorkspaceExceptionEditor:ids',JSON.stringify(['after-hours','midday'])));
      await page.reload();
    }
    const rules=page.locator('#exception-summary-rules');
    await rules.getByRole('button',{name:'Edit affected rules',exact:true}).click();
    const picker=page.getByRole('dialog',{name:'Select affected rules',exact:true});
    while(await picker.getByRole('checkbox',{checked:true}).count())await picker.getByRole('checkbox',{checked:true}).first().uncheck();
    await picker.getByRole('button',{name:'Assign (0)',exact:true}).click();
    await picker.waitFor({state:'detached'});
    assert.ok(await rules.getByRole('button',{name:/Assign rules/}).isVisible());
    assert.equal(await rules.locator('.workspace-disclosure').count(),0);
    await page.close();
  }
  console.log('PASS: optional selections restore empty states and required cameras reject empty assignments in both creation and editing.');
}finally{await browser.close();}
