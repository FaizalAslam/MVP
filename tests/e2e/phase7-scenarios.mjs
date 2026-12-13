import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createApplication } from '../../apps/api/src/app.ts';

const origins = [];
const app = await createApplication({ databasePath: ':memory:', allowedOrigins: origins, seedDemoData: true, demoMode: true,
  demoOperatorKey: 'LocalScenarioTest', webDistPath: fileURLToPath(new URL('../../apps/web/dist/', import.meta.url)) });
const directory = fileURLToPath(new URL('../../.local/visual-phase7-scenarios/', import.meta.url));
mkdirSync(directory, { recursive: true });
const errors = [];
let browser;
const button = (page, name) => page.getByRole('button', { name, exact: true });
try {
  app.server.listen(0, '127.0.0.1'); await once(app.server, 'listening');
  const base = `http://127.0.0.1:${app.server.address().port}`; origins.push(base);
  browser = await chromium.launch({ headless: true });
  const d = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const c = await browser.newPage({ viewport: { width: 390, height: 844 } });
  for (const page of [c,d]) {
    page.setDefaultTimeout(12000);
    page.on('pageerror', error => errors.push(error.message));
  }
  await c.goto(base + '/customer/login');
  await c.getByLabel('Email address').fill('customer@uc.demo.test');
  await c.getByLabel('Password', { exact: true }).fill('CustomerDemo!2026');
  await button(c, 'Log in').click(); await c.waitForURL('**/uc');
  const detail = base + '/bookings/demo-upcoming';
  await c.goto(detail);
  await c.getByText('Updates connected', { exact: true }).waitFor();
  await d.goto(base + '/demo'); await d.getByLabel('Operator key').fill('LocalScenarioTest');
  await button(d, 'Open controls').click();
  const reset = async () => {
    await button(d, 'Reset demo').click();
    await button(d, 'Confirm reset').click();
    await d.getByText(/Demo reset. Select demo-upcoming/).waitFor();
    await c.waitForURL('**/bookings');
    await c.goto(detail); await c.getByText('Updates connected', { exact: true }).waitFor();
  };
  await reset();
  await d.getByLabel('Disconnect live updates').click();
  await c.getByText(/checking for updates every 5 seconds/).waitFor();
  await d.getByLabel('Disconnect live updates').click();
  await c.getByText('Updates connected', { exact: true }).waitFor();
  await d.getByLabel('Next simulated call').selectOption('answered');
  await button(d, 'S − 35 min').click();
  await d.getByText(/Human follow-up required/).waitFor();
  await d.getByLabel('Professional’s response').selectOption('delayed');
  await d.getByLabel('Audit reason').fill('Professional reported a ten-minute delay during follow-up.');
  await button(d, 'Record professional response').click();
  await c.getByText('Arrival delayed', { exact: true }).waitFor();
  await d.locator('#audit').getByText('operator response recorded', { exact: true }).waitFor();
  await d.locator('#scenarios').screenshot({ path: directory + 'scenarios.png' });
  await d.setViewportSize({ width: 390, height: 844 });
  assert.equal(await d.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await d.locator('#scenarios').screenshot({ path: directory + 'scenarios-mobile.png' });
  await reset();
  await button(d, 'S − 35 min').click();
  await button(d, 'Refresh replacement offers').click();
  await button(d, 'Accept as Imran Khan').click();
  await c.getByText('Your replacement professional', { exact: true }).waitFor();
  await button(c, 'Help').click();
  const dialog = c.getByRole('dialog');
  assert.equal(await button(dialog, 'Request reassignment').isDisabled(), true);
  await dialog.getByLabel(/I confirm that Rahul Sharma is here/).check();
  await button(dialog, 'Request reassignment').click();
  await dialog.getByText(/Reassignment requested/).waitFor();
  await dialog.screenshot({ path: directory + 'customer-request.png' });
  await button(d, 'Refresh operator state').click();
  await button(d, 'Restore original professional as requested').click();
  await dialog.getByText('Closed', { exact: true }).waitFor();
  await c.keyboard.press('Escape');
  await c.getByRole('heading', { name: 'Your professional has marked arrival' }).waitFor();
  assert.equal(await c.getByText('Your replacement professional', { exact: true }).count(), 0);
  assert.equal(app.db.prepare("SELECT lifecycle FROM bookings WHERE id = 'demo-upcoming'").get().lifecycle, 'confirmed');
  assert.equal(await c.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await c.getByRole('region', { name: 'Your professional has marked arrival' }).screenshot({ path: directory + 'restored.png' });
  assert.deepEqual(errors, []);
  console.log('PASS: scoped reset refresh, disconnect/reconnect, operator follow-up, mobile controls and customer-confirmed reconciliation.');
} catch (error) {
  for (const [index,context] of (browser?.contexts() ?? []).entries()) {
    const page = context.pages()[0];
    console.error(page.url(), await page.getByRole('alert').allTextContents());
    await page.screenshot({ path: directory + 'failure-' + index + '.png' });
  }
  throw error;
} finally {
  await browser?.close(); app.stopScheduler();
  if (app.server.listening) await new Promise(resolve => app.server.close(resolve));
  app.db.close();
}
