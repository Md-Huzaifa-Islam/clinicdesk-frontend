import { expect, type Page } from '@playwright/test';
import { generateSync } from 'otplib';

export const PASSWORD = 'Demo1234!';
/** The seeded staff accounts' dev-only TOTP secret (backend README). */
export const DEMO_TOTP_SECRET = 'JBSWY3DPEHPK3PXPCLINICDESKDEMO22';

/**
 * Codes are single-use per 30-second step and account (replay protection). The verifier also
 * accepts the next step, so each sign-in of an account takes a later step, waiting if needed.
 */
const lastStep = new Map<string, number>();
async function nextCode(email: string) {
  for (;;) {
    const now = Math.floor(Date.now() / 1000);
    const step = Math.floor(now / 30);
    const want = Math.max(step, (lastStep.get(email) ?? -1) + 1);
    if (want <= step + 1) {
      lastStep.set(email, want);
      return generateSync({ secret: DEMO_TOTP_SECRET, epoch: want * 30 });
    }
    await new Promise((r) => setTimeout(r, (want - 1) * 30_000 - Date.now() + 500));
  }
}

export async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Continue' }).click();
  if (!email.startsWith('patient')) {
    await expect(page.getByRole('heading', { name: 'Two-step verification' })).toBeVisible();
    // A code from a step an earlier run already used is refused (replay protection): move on.
    for (let attempt = 0; attempt < 4; attempt++) {
      await page.getByLabel('Verification code').fill(await nextCode(email));
      await page.getByRole('button', { name: 'Verify' }).click();
      const outcome = await Promise.race([
        page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 8_000 }).then(() => 'ok'),
        page.getByRole('alert').filter({ hasText: /already used|not valid/ }).waitFor({ timeout: 8_000 }).then(() => 'retry'),
      ]).catch(() => 'retry');
      if (outcome === 'ok') break;
    }
  }
  await expect(page).not.toHaveURL(/\/login/);
}

export async function logout(page: Page) {
  await page.getByRole('button', { name: /^Sign out/ }).first().click();
  await expect(page).toHaveURL(/\/login/);
}

/** Draws a short stroke on a signature canvas. */
export async function sign(page: Page, canvasId: string) {
  const box = (await page.locator(`#${canvasId}`).boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(box.x + 30 + i * 25, box.y + box.height / 2 + (i % 2 ? -15 : 15));
  await page.mouse.up();
}
