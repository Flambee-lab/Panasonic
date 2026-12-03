import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
const bar = page.locator('.schedule-sheet__bar').first();
const dialog = page.locator('.range-dialog__panel');
async function start() {
  const box = await bar.boundingBox();
  await page.mouse.move(box.x + box.width * .25, box.y + 19);
  await page.mouse.down();
  return box;
}
async function closeEditor() {
  assert.equal(await dialog.count(), 0);
  assert.equal(await page.locator('.schedule-sheet__drag').count(), 0);
  const range = bar.locator('.is-range');
  await range.waitFor();
  const saved = await range.getAttribute('style');
  await page.mouse.move(20, 20);
  assert.equal(await range.getAttribute('style'), saved);
  await range.click();
  await dialog.waitFor();
  assert.equal(await dialog.locator('h2').innerText(), 'Edit time range');
  assert.equal(await dialog.evaluate(n => n === document.activeElement), true);
  await dialog.getByRole('button', { name: 'Remove', exact: true }).click();
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await range.count(), 0);
}
async function expectCanceled() {
  await page.mouse.up();
  await page.mouse.move(800, 400);
  assert.equal(await dialog.count(), 0);
  assert.equal(await page.locator('.schedule-sheet__drag').count(), 0);
}
try {
  await page.goto(`${base}/alarm-rules`);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Alarm rules & Exceptions', exact: true }).click();
  await page.getByRole('button', { name: 'New Alarm Rule', exact: true }).click();
  await page.getByRole('button', { name: /Add schedule/ }).click();
  await page.waitForTimeout(600);
  // Normal, fast and backwards drags all finish once on release.
  for (const ratio of [.75, .1, .6]) {
    const box = await start();
    await page.mouse.move(box.x + box.width * ratio, box.y + 19, { steps: ratio === .6 ? 1 : 8 });
    await page.mouse.up();
    await closeEditor();
  }
  // Pointer capture keeps release reliable outside the original row.
  let box = await start();
  await page.mouse.move(box.x + box.width * .8, box.y - 80, { steps: 8 });
  await page.mouse.up();
  await closeEditor();
  // Recover a missed pointerup when a new move reports no pressed button.
  box = await start();
  await page.mouse.move(box.x + box.width * .6, box.y + 19);
  await page.evaluate(({ x, y }) => window.dispatchEvent(new PointerEvent('pointermove', {
    pointerId: 1, pointerType: 'mouse', buttons: 0, clientX: x, clientY: y,
  })), { x: box.x + box.width * .6, y: box.y + 19 });
  await page.mouse.up();
  await closeEditor();
  // Capture loss, focus loss, cancellation and Escape discard the gesture.
  for (const reason of ['capture', 'blur', 'cancel', 'escape']) {
    box = await start();
    await page.mouse.move(box.x + box.width * .7, box.y + 19);
    if (reason === 'capture') await bar.evaluate(n => n.releasePointerCapture(1));
    if (reason === 'blur') await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    if (reason === 'cancel') await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1 })));
    if (reason === 'escape') await page.keyboard.press('Escape');
    await expectCanceled();
  }
  // A clean new gesture still works after every cancellation path.
  box = await start();
  await page.mouse.move(box.x + box.width * .5, box.y + 19);
  await page.mouse.up();
  await closeEditor();
  assert.deepEqual(errors, []);
  console.log('✓ Normal/fast/reverse/outside release and missed-up recovery apply the range once without a popup; capture loss, blur, pointercancel and Escape clear drag state; next drag works.');
} finally {
  await browser.close();
}
