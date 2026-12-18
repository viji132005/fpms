import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import * as xlsx from 'xlsx';
import assert from 'node:assert/strict';
import { fixture, owner, secret } from './fixture.mjs';
import { proxy } from './proxy.mjs';

const site = await fixture();
const https = await proxy(site.dir, site.port);
const url = 'https://127.0.0.1:' + https.address().port;
let browser;
try {
  await site.start(url);
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome' });
  const page = await browser.newPage({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(7500);
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  page.on('response', response => {
    const path = new URL(response.url()).pathname;
    if (response.status() >= 400 && !(path === '/api/auth/me' && response.status() === 401)) {
      failures.push(path + ' ' + response.status());
    }
  });
  const click = name => page.getByRole('button', { name, exact: true }).first().click();
  const fill = (label, value) => page.getByLabel(label, { exact: true }).fill(value);
  async function signIn(email, password) {
    await fill('Institutional email', email);
    await page.locator('#password').fill(password);
    await click('Sign in');
  }
  async function check(label) {
    await page.waitForLoadState('networkidle');
    await page.locator('main').waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), label + ' page overflow');
    assert.equal(await page.locator('main').getByText('Loading page…').count(), 0);
    assert.ok((await page.locator('main').innerText()).trim().length > 15);
    assert.deepEqual(failures, []);
    console.log('PASS', label);
  }
  async function navigate(value) {
    await page.getByLabel('Go to page').selectOption(value);
    await page.waitForTimeout(250);
    await check(value);
  }
  await page.goto(url);
  await click('Sign In to FPMS');
  await click('Show password');
  assert.equal(await page.locator('#password').getAttribute('type'), 'text');
  await click('Hide password');
  await signIn(owner, site.password);
  await click('Add Department');
  await fill('Department name', 'Testing and Engineering');
  await fill('Department code', 'TEST');
  await fill('Administrator name', 'Demo Admin');
  await fill('Administrator email', 'admin@example.test');
  await click('Create department');
  await page.getByTestId('temporary-password').waitFor();
  await click('Done');
  await click('Reset admin access');
  await fill('Administrator email', 'team@example.test');
  await click('Reset access');
  const pass = await page.getByTestId('temporary-password').innerText();
  await click('Done');
  await page.reload();
  await page.getByText('team@example.test', { exact: true }).first().waitFor();
  assert.ok(!(await page.locator('body').innerText()).includes(pass));
  await check('mobile provisioning, reset and refresh');
  for (const key of ['academic-year','notifications','audit-logs','settings','security']) await navigate(key);
  await click('Sign Out');
  await page.getByRole('button', { name: 'Sign In to FPMS' }).or(page.locator('#password')).first().waitFor();
  if (await page.getByRole('button', { name: 'Sign In to FPMS' }).count()) await click('Sign In to FPMS');
  await signIn('team@example.test', pass);
  await fill('Current password', pass);
  const next = secret();
  await fill('New password', next);
  await fill('Confirm password', next);
  await click('Update Password');
  await page.getByLabel('Go to page').waitFor();
  await check('first sign-in and password rotation');
  await navigate('staff');
  await click('Add Faculty Member');
  const form = page.locator('form').filter({ has: page.locator('input[type=email]') }).first();
  await form.locator('input[type=text]').first().fill('Demo Faculty');
  await form.locator('input[type=email]').fill('faculty@example.test');
  await form.locator('input[type=tel]').fill('9000000000');
  await click('Save & Create Account');
  const staffPass = await page.locator('section[role=status] code').innerText();
  assert.ok(staffPass.length >= 12);
  await click('Dismiss');
  await navigate('students');
  await page.getByRole('button', { name: /^Add Student/ }).first().click();
  const student = page.locator('form').filter({ has: page.locator('input[type=email]') }).first();
  await student.locator('input[type=text]').nth(0).fill('4MH25TE001');
  await student.locator('input[type=text]').nth(1).fill('Demo Student');
  await student.locator('input[type=email]').fill('student@example.test');
  await student.locator('input[type=tel]').nth(0).fill('9000000001');
  await student.locator('input[type=tel]').nth(1).fill('9000000002');
  await click('Save Student');
  await page.getByText('Demo Student', { exact: true }).first().waitFor();
  await check('staff and student entry');
  for (const [option, action, type] of [
    ['Excel (.xlsx)', 'Download Excel (.xlsx)', 'xlsx'],
    ['Official College Circular (.pdf)', 'Download Official Circular (.pdf)', 'pdf'],
  ]) {
    await click('Export Student Records');
    await page.getByText(option, { exact: true }).click();
    const pending = page.waitForEvent('download');
    await click(action);
    const download = await pending;
    const bytes = readFileSync(await download.path());
    if (type === 'pdf') {
      assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
      assert.ok(bytes.length > 1000);
    } else {
      const book = xlsx.read(bytes, { type: 'buffer' });
      assert.ok(book.SheetNames.some(name => xlsx.utils.sheet_to_csv(book.Sheets[name]).includes('4MH25TE001')));
    }
    console.log('PASS student export', type);
  }
  for (const key of ['section-allocation','mentor-allocation','portfolio','timetables','feed','notifications','security','dashboard']) await navigate(key);
  await page.setViewportSize({ width: 1366, height: 820 });
  await click('Academic Portfolio');
  await page.getByText('Demo Faculty', { exact: true }).first().click();
  await click('Generate report');
  await page.getByText('No activities recorded for this academic year.').waitFor();
  await check('department report preview');
  await click('Staff Management');
  await page.getByText('Demo Faculty', { exact: true }).first().waitFor();
  await check('desktop staff directory');
  await click('Sign Out');
  await page.getByRole('button', { name: 'Sign In to FPMS' }).or(page.locator('#password')).first().waitFor();
  if (await page.getByRole('button', { name: 'Sign In to FPMS' }).count()) await click('Sign In to FPMS');
  await signIn('faculty@example.test', staffPass);
  await fill('Current password', staffPass);
  const newStaffPass = secret();
  await fill('New password', newStaffPass);
  await fill('Confirm password', newStaffPass);
  await click('Update Password');
  await page.locator('aside').waitFor();
  await check('faculty dashboard');
  assert.equal(await page.getByRole('button', { name: 'Staff Management' }).count(), 0);
  await click('Complete & Register Profile');
  await click('Academic Portfolio');
  await click('Open My Dossier Folder');
  await click('Add Academic Contribution');
  await page.getByPlaceholder('e.g. Distributed Consensus in Cloud-Edge Environments').fill('Teaching workshop');
  await click('Upload to Portfolio');
  await page.getByText('Teaching workshop', { exact: true }).first().waitFor();
  await click('Generate report');
  await page.locator('#annual-report').getByText(/Teaching workshop/).waitFor();
  const pdf = await page.pdf({ format: 'A4' });
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  await check('faculty registration, contribution and printable report');
} finally {
  await browser?.close();
  https.close();
  await site.close();
}
