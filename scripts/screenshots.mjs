// Captures README screenshots from a running, seeded stack: `node scripts/screenshots.mjs`
// (THEME=dark for the dark set). Re-seed first for clean demo data.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { generateSync } from 'otplib';

const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:3070';
const OUT = fileURLToPath(new URL('../docs/screenshots/', import.meta.url));
const SECRET = 'JBSWY3DPEHPK3PXPCLINICDESKDEMO22';
const theme = process.env.THEME ?? 'light';
const suffix = theme === 'dark' ? '-dark' : '';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const errors = [];
const used = new Map();

async function session(viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  await context.addInitScript((t) => localStorage.setItem('theme', t), theme);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  return page;
}

const settle = async (page) => {
  // Not networkidle: some pages poll (dev TOTP helper, messages).
  await page.waitForLoadState('load');
  await page.waitForTimeout(1200);
};
const shot = async (page, name, opts = {}) => {
  await settle(page);
  await page.screenshot({ path: `${OUT}${name}${suffix}.png`, ...opts });
  console.log('saved', name + suffix);
};

async function login(page, email) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('Demo1234!');
  await page.getByRole('button', { name: 'Continue' }).click();
  if (email.startsWith('patient')) return page.waitForURL(/portal/);
  for (let i = 0; i < 4; i++) {
    const step = Math.max(Math.floor(Date.now() / 30000), (used.get(email) ?? -1) + 1);
    if (step > Math.floor(Date.now() / 30000) + 1) await page.waitForTimeout(30000);
    used.set(email, step);
    await page.getByLabel('Verification code').fill(generateSync({ secret: SECRET, epoch: step * 30 }));
    await page.getByRole('button', { name: 'Verify' }).click();
    try {
      await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 6000 });
      return;
    } catch {
      /* code already used by an earlier run: next step */
    }
  }
  throw new Error(`could not sign in ${email}`);
}

// ---------- public ----------
let page = await session();
await page.goto(`${BASE}/`);
await shot(page, 'landing');
await page.goto(`${BASE}/login`);
await shot(page, 'login');
await page.getByLabel('Email').fill('doctor@clinicdesk.dev');
await page.getByLabel('Password').fill('Demo1234!');
await page.getByRole('button', { name: 'Continue' }).click();
await page.getByLabel('Verification code').waitFor();
await shot(page, 'login-mfa');
await page.context().close();

// ---------- patient ----------
page = await session();
await login(page, 'patient@clinicdesk.dev');
await shot(page, 'portal-home');
await page.goto(`${BASE}/portal/book`);
await page.getByRole('button', { name: /Follow-up visit/ }).click();
await page.getByRole('button', { name: 'Video visit' }).click();
await page.getByRole('button', { name: /Dr\. Maya Patel/ }).click();
await page.getByRole('tabpanel').getByRole('button').first().waitFor();
await shot(page, 'portal-book-slots');
await page.goto(`${BASE}/portal/appointments`);
await shot(page, 'portal-appointments');
const intakeLink = page.getByRole('link', { name: /Complete forms|Review forms/ }).first();
if (await intakeLink.count()) {
  await intakeLink.click();
  await page.getByRole('heading', { name: 'Before your visit' }).waitFor();
  await shot(page, 'portal-intake', { fullPage: true });
}
await page.goto(`${BASE}/portal/summaries`);
await page.locator('main').getByRole('link').first().click();
await page.getByTestId('summary-content').waitFor();
await shot(page, 'portal-summary');
await page.goto(`${BASE}/portal/messages`);
await page.getByRole('list', { name: 'Conversations' }).getByRole('link').first().click();
await page.getByRole('list', { name: 'Messages' }).waitFor();
await shot(page, 'portal-messages');
await page.goto(`${BASE}/portal/documents`);
await shot(page, 'portal-documents');
await page.goto(`${BASE}/portal/privacy`);
await page.getByTestId('access-history').waitFor();
await shot(page, 'portal-access-history');
await page.context().close();

// Mobile portal
page = await session({ width: 390, height: 844 });
await login(page, 'patient@clinicdesk.dev');
await shot(page, 'mobile-portal-home');
await page.goto(`${BASE}/portal/book`);
await page.getByRole('button', { name: /Sick visit/ }).click();
await page.getByRole('button', { name: 'In person' }).click();
await page.getByRole('button', { name: /First available/ }).click();
await page.getByRole('tabpanel').getByRole('button').first().waitFor();
await shot(page, 'mobile-portal-book');
await page.goto(`${BASE}/portal/privacy`);
await shot(page, 'mobile-portal-privacy');
await page.context().close();

// ---------- provider ----------
page = await session();
await login(page, 'doctor@clinicdesk.dev');
await page.locator('.fc-event').first().waitFor();
await shot(page, 'staff-calendar-provider');
await page.goto(`${BASE}/staff/patients`);
await page.getByLabel('Search patients').fill('Rivera');
await page.getByRole('link', { name: 'Rivera, Jordan' }).click();
await page.getByRole('heading', { name: 'Jordan Rivera' }).waitFor();
const jordanUrl = page.url();
await shot(page, 'chart-overview');
await page.getByRole('tab', { name: 'Intake' }).click();
await shot(page, 'chart-intake');
await page.getByRole('tab', { name: 'Notes' }).click();
await page.getByRole('link').filter({ hasText: /Signed/ }).first().click();
await page.getByRole('heading', { name: 'Visit note' }).waitFor();
await shot(page, 'encounter-signed', { fullPage: true });
await page.context().close();

// Break-glass: a provider without a care relationship opens the same chart.
page = await session();
await login(page, 'brooks@clinicdesk.dev');
await page.goto(jordanUrl);
await page.getByRole('heading', { name: 'No care relationship' }).waitFor();
await shot(page, 'chart-break-glass');
await page.context().close();

// ---------- front desk ----------
page = await session();
await login(page, 'frontdesk@clinicdesk.dev');
await page.locator('.fc-event').first().waitFor();
await shot(page, 'staff-calendar');
await page.locator('.fc-event').first().click();
await page.getByRole('dialog').getByRole('link', { name: 'Open chart' }).waitFor();
await shot(page, 'staff-appointment-panel');
await page.keyboard.press('Escape');
await page.goto(`${BASE}/staff/patients`);
await shot(page, 'staff-patients');
await page.goto(`${BASE}/staff/recalls`);
await shot(page, 'staff-recalls');
await page.goto(`${BASE}/staff/waitlist`);
await shot(page, 'staff-waitlist');
await page.goto(`${BASE}/staff/messages`);
await page.getByRole('list', { name: 'Conversations' }).getByRole('link').first().click();
await page.getByRole('list', { name: 'Messages' }).waitFor();
await shot(page, 'staff-messages');
await page.context().close();

// ---------- admin ----------
page = await session();
await login(page, 'admin@clinicdesk.dev');
await page.getByTestId('audit-table').waitFor();
await page.getByRole('button', { name: 'Verify chain' }).click();
await page.getByText(/Chain intact/).waitFor();
await shot(page, 'admin-audit');
await page.getByRole('button', { name: 'Break-glass only' }).click();
await shot(page, 'admin-audit-break-glass');
for (const p of ['analytics', 'staff', 'services', 'forms', 'requests', 'settings']) {
  await page.goto(`${BASE}/admin/${p}`);
  await shot(page, `admin-${p}`);
}
await page.context().close();

await browser.close();
if (errors.length) {
  console.error('Page errors:', errors);
  process.exit(1);
}
