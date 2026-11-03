import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('unknown URLs get the branded 404 page', async ({ page }) => {
  const res = await page.goto('/no-such-page');
  expect(res?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'We can’t find that page' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to ClinicDesk' }).click();
  await expect(page).toHaveURL('/');
});

test('a failed request shows an error with retry, never an empty state', async ({ page }) => {
  await login(page, 'patient@clinicdesk.dev');
  let fail = true;
  await page.route('**/api/v1/me/documents', (route) =>
    fail
      ? route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ code: 'UNAVAILABLE', message: 'Service temporarily unavailable' }),
        })
      : route.fallback(),
  );
  await page.goto('/portal/documents');
  const alert = page.getByRole('alert').filter({ hasText: 'Couldn’t load your documents' });
  await expect(alert).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Nothing shared yet')).toHaveCount(0);

  fail = false;
  await alert.getByRole('button', { name: 'Try again' }).click();
  await expect(alert).toHaveCount(0);
  await expect(page.getByRole('heading', { name: /Shared by your care team/ })).toBeVisible();
});
