import { expect, test } from '@playwright/test';
import { login } from './helpers';

const ROUTES: Record<string, { email: string; pages: [string, RegExp][] }> = {
  patient: {
    email: 'patient@clinicdesk.dev',
    pages: [
      ['/portal', /Hello, Jordan/],
      ['/portal/appointments', /My visits/],
      ['/portal/documents', /Documents/],
      ['/portal/messages', /Messages/],
      ['/portal/summaries', /Visit summaries/],
      ['/portal/privacy', /Privacy/],
      ['/portal/profile', /My profile/],
    ],
  },
  admin: {
    email: 'admin@clinicdesk.dev',
    pages: [
      ['/admin/audit', /Audit log/],
      ['/admin/staff', /Staff/],
      ['/admin/services', /Services/],
      ['/admin/forms', /Intake forms/],
      ['/admin/analytics', /Analytics/],
      ['/admin/requests', /deletion requests/i],
      ['/admin/settings', /Clinic policies/],
      ['/staff/calendar', /Clinic calendar/],
      ['/staff/patients', /Patients/],
      ['/staff/recalls', /Recalls/],
      ['/staff/waitlist', /Waitlist/],
    ],
  },
};

for (const [role, { email, pages }] of Object.entries(ROUTES)) {
  test(`${role}: every page renders without errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await login(page, email);
    for (const [path, heading] of pages) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
}

test('admin verifies the audit hash chain in the UI', async ({ page }) => {
  await login(page, 'admin@clinicdesk.dev');
  await page.goto('/admin/audit');
  await page.getByRole('button', { name: 'Verify chain' }).click();
  await expect(page.getByText(/Chain intact: [\d,]+ events verified/)).toBeVisible();
  await page.getByRole('button', { name: 'Break-glass only' }).click();
  await expect(page.getByTestId('audit-table').getByText('BREAK_GLASS').first()).toBeVisible();
});

test('patients are kept out of the staff workspace', async ({ page }) => {
  await login(page, 'patient@clinicdesk.dev');
  await page.goto('/staff/patients');
  await expect(page).toHaveURL(/\/portal$/);
});
