import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  await page.goto(`${process.env.BASE_URL || 'http://127.0.0.1:5173'}/alarm-rules`);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Alarm rules & Exceptions', exact: true }).click();
  await page.getByRole('button', { name: 'New Alarm Rule', exact: true }).click();
  await page.getByRole('button', { name: /Add schedule/ }).click();
  await page.waitForTimeout(600);
  const bar = page.locator('.schedule-sheet__bar').first();
  const dialog = page.locator('.range-dialog__panel');
  const r = await bar.boundingBox();
  const x = minutes => r.x + 12 + (r.width - 24) * minutes / 1440;
  async function draw(start, end) {
    await page.mouse.move(x(start), r.y + 19); await page.mouse.down();
    await page.mouse.move(x(end), r.y + 19, { steps: 8 }); await page.mouse.up();
    await dialog.waitFor();
  }
  await draw(480, 720);
  await dialog.getByRole('button', { name: /^Add (new )?time range$/ }).click();
  await dialog.waitFor({ state: 'detached' });
  await draw(960, 1080);
  await dialog.getByRole('button', { name: /^Add (new )?time range$/ }).click();
  await dialog.waitFor({ state: 'detached' });
  const read = async () => Promise.all(['Start time hour', 'Start time minute', 'End time hour', 'End time minute'].map(name => dialog.getByLabel(name, { exact: true }).inputValue()));
  for (const [minute, bounds, fields] of [
    [200, [0, 480], ['12', '00', '8', '00']],
    [850, [720, 960], ['12', '00', '4', '00']],
    [1300, [1080, 1440], ['6', '00', '12', '00']],
  ]) {
    await page.mouse.move(x(minute), r.y + 19);
    const highlight = bar.locator('.is-gap.is-hot');
    assert.deepEqual(await highlight.evaluate(n => [+n.dataset.start, +n.dataset.end]), bounds);
    await page.mouse.click(x(minute), r.y + 19); await dialog.waitFor();
    assert.deepEqual(await read(), fields);
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  }
  // Existing ranges still open for editing and dragging still uses drawn endpoints.
  await page.mouse.click(x(600), r.y + 19); await dialog.waitFor();
  assert.equal(await dialog.locator('h2').innerText(), 'Edit time range');
  assert.deepEqual(await read(), ['8', '00', '12', '00']);
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await draw(780, 900);
  assert.deepEqual(await read(), ['1', '00', '3', '00']);
  console.log('✓ Leading, middle and trailing gap clicks match highlighted boundaries; existing range editing and custom dragging stay intact.');
} finally { await browser.close(); }
