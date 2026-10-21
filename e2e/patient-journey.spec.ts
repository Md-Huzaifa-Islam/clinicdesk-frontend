import { expect, test } from '@playwright/test';
import { login, logout, sign } from './helpers';

/**
 * Spec §10: patient books → completes intake with signature → doctor sees chart → signs note →
 * shares summary → patient reads it → patient views access history.
 * Runs against the seeded Docker stack (backend compose + `pnpm seed`, then this repo's compose).
 */
test('patient books a video visit, the doctor documents it, and the patient sees who accessed the record', async ({ page }) => {
  test.setTimeout(150_000);
  const reason = `Follow-up on blood pressure ${Date.now()}`;
  const summary = `Your blood pressure is improving. Keep the home log for two more weeks. (${Date.now()})`;

  // 1. Patient books a telehealth follow-up with Dr. Patel.
  await login(page, 'patient@clinicdesk.dev');
  await expect(page.getByRole('heading', { name: /Hello, Jordan/ })).toBeVisible();
  await page.getByRole('navigation', { name: 'Portal' }).first().getByRole('link', { name: 'Book' }).click();
  await page.getByRole('button', { name: /Follow-up visit/ }).click();
  await page.getByRole('button', { name: 'Video visit' }).click();
  await page.getByRole('button', { name: /Dr\. Maya Patel/ }).click();
  const slot = page.getByRole('tabpanel').getByRole('button').first();
  await expect(slot).toBeVisible();
  await slot.click();
  await page.getByLabel('Reason for the visit (optional)').fill(reason);
  await page.getByRole('button', { name: 'Confirm booking' }).click();
  await expect(page.getByRole('heading', { name: "You're booked" })).toBeVisible();
  // e.g. "Fri, Oct 23, 10:15 AM" — identifies this run's visit on the chart later.
  const when = (await page.getByText(/· Video visit/).innerText()).split(' · ')[0]!.split('\n').pop()!.trim();

  // 2. Intake: medical history, consent with a drawn signature, telehealth consent.
  await page.getByRole('link', { name: 'Complete your forms now' }).click();
  await expect(page.getByRole('heading', { name: 'Before your visit' })).toBeVisible();
  await page.locator('#medical-history-reason').fill(reason);
  await page.locator('#medical-history-allergies').fill('Penicillin');
  await page.locator('#medical-history-smoking').selectOption('Never');
  await page.locator('form').filter({ has: page.locator('#medical-history-reason') }).getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByText('Medical history saved')).toBeVisible();

  await page.locator('#consent-to-treat-consent').check();
  await page.locator('#consent-to-treat-privacy').check();
  await sign(page, 'consent-to-treat-signature');
  await page.locator('form').filter({ has: page.locator('#consent-to-treat-consent') }).getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByText('Consent to treatment saved')).toBeVisible();

  await page.locator('#telehealth-consent-location').fill('New York');
  await page.locator('#telehealth-consent-private').check();
  await sign(page, 'telehealth-consent-signature');
  await page.locator('form').filter({ has: page.locator('#telehealth-consent-location') }).getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByText(/All set/)).toBeVisible();
  await logout(page);

  // 3. Doctor opens the chart and sees the answers.
  await login(page, 'doctor@clinicdesk.dev');
  await page.getByRole('link', { name: 'Patients' }).first().click();
  await page.getByLabel('Search patients').fill('Rivera');
  await page.getByRole('link', { name: 'Rivera, Jordan' }).click();
  await expect(page.getByRole('heading', { name: 'Jordan Rivera' })).toBeVisible();
  await page.getByRole('tab', { name: 'Intake' }).click();
  await expect(page.getByText(reason).first()).toBeVisible();

  // 4. Writes and signs the SOAP note for the new visit, then shares a summary.
  await page.getByRole('tab', { name: 'Visits' }).click();
  const card = page.locator('div.rounded-xl').filter({ hasText: `${when} –` }).filter({ hasText: 'Booked' }).first();
  await card.getByRole('button', { name: 'Visit note' }).click();
  await expect(page.getByRole('heading', { name: 'Visit note' })).toBeVisible();
  await page.getByLabel('Subjective').fill('Home BP log averages 132/84. No headaches.');
  await page.getByLabel('Objective').fill('BP 130/82 on video, appears well.');
  await page.getByLabel('Assessment').fill('Hypertension, improving.');
  await page.getByLabel('Plan').fill('Continue lisinopril 10 mg. Recheck in 2 weeks.');
  await expect(page.getByText('All changes saved')).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Sign note' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Sign' }).click();
  await expect(page.getByText('Note signed and locked')).toBeVisible();
  await expect(page.getByLabel('Plan')).toHaveAttribute('readonly', '');
  await page.getByLabel('Summary').fill(summary);
  await page.getByRole('button', { name: 'Share with patient' }).click();
  await expect(page.getByText('Summary shared with the patient')).toBeVisible();
  await logout(page);

  // 5. Patient reads the summary.
  await login(page, 'patient@clinicdesk.dev');
  await page.goto('/portal/summaries');
  await page.getByRole('link').filter({ hasText: 'New' }).first().click();
  await expect(page.getByTestId('summary-content')).toHaveText(summary);

  // 6. …and sees Dr. Patel in their access history.
  await page.goto('/portal/privacy');
  const history = page.getByTestId('access-history');
  await expect(history).toBeVisible();
  await expect(history.getByText('Dr. Maya Patel').first()).toBeVisible();
  await expect(history.getByText(/Visit notes/).first()).toBeVisible();
});
