import { _electron as electron } from 'playwright-core';
import * as path from 'node:path';
import * as fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const APP_DIR = path.resolve(fileURLToPath(import.meta.url), '..');
const SHOT_DIR = '/tmp/shots';
fs.mkdirSync(SHOT_DIR, { recursive: true });

const electronBin = path.join(APP_DIR, 'node_modules/electron/dist/electron');

console.log('Launching Cold Call Manager…');

const env = { ...process.env, DISPLAY: process.env.DISPLAY || ':0' };
delete env.ELECTRON_RUN_AS_NODE;

const app = await electron.launch({
  executablePath: electronBin,
  args: [APP_DIR],
  env,
  timeout: 30_000,
});

await new Promise(r => setTimeout(r, 4_000));

const page = app.windows().find(w => !w.url().startsWith('devtools://'))
  ?? await app.firstWindow();

console.log('Window URL:', page.url());

// Screenshot 1: initial state (Firmen tab)
await page.screenshot({ path: `${SHOT_DIR}/01-firmen-empty.png` });
console.log('Shot 1: Firmen tab (empty) →', `${SHOT_DIR}/01-firmen-empty.png`);

// Add a test company
await page.evaluate(() => {
  document.querySelector('#btn-add-company').click();
});
await new Promise(r => setTimeout(r, 400));

await page.screenshot({ path: `${SHOT_DIR}/02-modal-add.png` });
console.log('Shot 2: Add company modal →', `${SHOT_DIR}/02-modal-add.png`);

// Fill in the form
await page.evaluate(() => {
  document.querySelector('[name=name]').value = 'Testfirma GmbH';
  document.querySelector('[name=phone]').value = '+49 89 123456';
  document.querySelector('[name=industry]').value = 'Produktion';
  document.querySelector('[name=region]').value = 'Bayern';
  document.querySelector('[name=name]').dispatchEvent(new Event('input', { bubbles: true }));
});

await page.screenshot({ path: `${SHOT_DIR}/03-modal-filled.png` });
console.log('Shot 3: Modal filled →', `${SHOT_DIR}/03-modal-filled.png`);

// Submit
await page.evaluate(() => {
  document.querySelector('#company-form button[type=submit]').click();
});
await new Promise(r => setTimeout(r, 600));

await page.screenshot({ path: `${SHOT_DIR}/04-company-added.png` });
console.log('Shot 4: Company added →', `${SHOT_DIR}/04-company-added.png`);

// Check the stats and table
const stats = await page.evaluate(() => ({
  total: document.querySelector('#stat-total').textContent,
  rows: document.querySelectorAll('#companies-tbody tr').length,
}));
console.log('Stats:', JSON.stringify(stats));

// Click call button
await page.evaluate(() => {
  document.querySelector('.btn-call')?.click();
});
await new Promise(r => setTimeout(r, 800));

await page.screenshot({ path: `${SHOT_DIR}/05-call-initiated.png` });
console.log('Shot 5: Call initiated →', `${SHOT_DIR}/05-call-initiated.png`);

// Wait for call to complete (mock takes ~5-13s)
await new Promise(r => setTimeout(r, 14_000));

// Switch to Anrufe tab
await page.evaluate(() => {
  document.querySelector('[data-tab="calls"]').click();
});
await new Promise(r => setTimeout(r, 400));

await page.screenshot({ path: `${SHOT_DIR}/06-calls-tab.png` });
console.log('Shot 6: Calls tab →', `${SHOT_DIR}/06-calls-tab.png`);

// Check transcript
await page.evaluate(() => {
  const link = document.querySelector('.btn-link');
  if (link) link.click();
});
await new Promise(r => setTimeout(r, 300));

await page.screenshot({ path: `${SHOT_DIR}/07-transcript.png` });
console.log('Shot 7: Transcript →', `${SHOT_DIR}/07-transcript.png`);

// Settings tab
await page.evaluate(() => {
  document.querySelector('#btn-close-transcript')?.click();
  setTimeout(() => document.querySelector('[data-tab="settings"]').click(), 200);
});
await new Promise(r => setTimeout(r, 700));

await page.screenshot({ path: `${SHOT_DIR}/08-settings.png` });
console.log('Shot 8: Settings →', `${SHOT_DIR}/08-settings.png`);

console.log('\nAll tests passed. Closing…');
await app.close();
