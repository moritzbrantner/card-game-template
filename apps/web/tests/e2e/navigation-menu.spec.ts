import { expect, test } from '@playwright/test';
import {
  getSeededUser,
  gotoAndWaitForHydration,
  loginWithCredentials,
} from '@/tests/e2e/helpers';

test('home page exposes a direct phase 10 entry point', async ({ page }) => {
  await gotoAndWaitForHydration(page, '/en');

  await page.getByRole('link', { name: 'Play Phase 10-style' }).click();

  await expect(page).toHaveURL(/\/en\/phase-10(?:\?.*)?$/);
  await expect(
    page.getByRole('heading', { name: 'Phase 10-style' }),
  ).toBeVisible();
});

test('navbar groups destinations into categories and reveals submenu links on click', async ({
  page,
}) => {
  await gotoAndWaitForHydration(page, '/en');
  const discoverSubmenu = page.locator('#navigation-submenu-discover');

  await expect(page.getByRole('button', { name: 'Discover' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Workspace' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'About' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Discover' }).click();
  await expect(
    discoverSubmenu.getByRole('link', { name: 'About' }),
  ).toBeVisible();
  await discoverSubmenu.getByRole('link', { name: 'Poker' }).click();

  await expect(page).toHaveURL('/en/poker');
  await expect(discoverSubmenu).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Texas Hold’em matches' }),
  ).toBeVisible();
});

test('signed-in users also get the pages of their workspace', async ({
  page,
}) => {
  const user = getSeededUser('user@example.com');
  await loginWithCredentials(page, user.email, user.password);

  await page.getByRole('button', { name: 'Workspace' }).click();
  await page
    .locator('#navigation-submenu-workspace')
    .getByRole('link', { name: 'Notifications' })
    .click();

  await expect(page).toHaveURL('/en/notifications');
  await expect(page.getByRole('button', { name: 'Admin' })).toHaveCount(0);
});

test('the header fits on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const user = getSeededUser('admin@example.com');

  for (const signedIn of [false, true]) {
    if (signedIn) {
      await loginWithCredentials(page, user.email, user.password);
    }

    await gotoAndWaitForHydration(page, '/en');
    await expect(
      page.getByRole('group', { name: 'Language selector' }),
    ).toBeVisible();
    const pageWidth = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(pageWidth).toBeLessThanOrEqual(360);
  }
});
