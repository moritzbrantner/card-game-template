import { expect, test, type Page } from '@playwright/test';

import { gotoAndWaitForHydration } from '@/tests/e2e/helpers';
import { ENGLISH_GAME_WORDS } from '@/tests/unit/english-game-words';

/** The consent banner is dismissed on an English page: the helper knows its English button. */
async function gotoGermanGame(page: Page, game: 'phase-10' | 'uno') {
  await gotoAndWaitForHydration(page, `/en/${game}`);
  await gotoAndWaitForHydration(page, `/de/${game}`, { consent: 'leave' });
}

/** Every text and accessible name of the page that uses an English game word. */
async function englishGameTexts(page: Page) {
  return page.locator('main').evaluate((main, words) => {
    const pattern = new RegExp(words, 'i');
    const texts = [
      ...Array.from(
        main.querySelectorAll('*:not(script):not(style)'),
        (element) =>
          Array.from(element.childNodes)
            .filter((node) => node.nodeType === Node.TEXT_NODE)
            .map((node) => node.textContent ?? '')
            .join(' '),
      ),
      ...Array.from(
        main.querySelectorAll('[aria-label]'),
        (element) => element.getAttribute('aria-label') ?? '',
      ),
    ];

    return [
      ...new Set(
        texts.map((text) => text.trim()).filter((text) => pattern.test(text)),
      ),
    ];
  }, ENGLISH_GAME_WORDS.source);
}

test.describe('German card game pages', () => {
  test('a UNO-style match shows no English game text', async ({ page }) => {
    await gotoGermanGame(page, 'uno');
    await expect(
      page.getByRole('heading', { exact: true, name: 'UNO-artig' }),
    ).toBeVisible();

    await page
      .locator('section[aria-labelledby="hand-heading"]')
      .getByRole('button', { disabled: false })
      .or(
        page.getByRole('button', {
          exact: true,
          name: 'Nachziehstapel',
          disabled: false,
        }),
      )
      .first()
      .click();

    await expect(
      page
        .getByRole('listitem')
        .filter({ hasText: /hat .+ (gelegt|gezogen)\./ })
        .first(),
    ).toBeVisible();
    expect(await englishGameTexts(page)).toEqual([]);
  });

  test('a Phase 10-style match shows no English game text', async ({
    page,
  }) => {
    await gotoGermanGame(page, 'phase-10');
    await expect(
      page.getByRole('heading', { name: 'Phase-10-artig' }),
    ).toBeVisible();

    await page
      .getByRole('button', { exact: true, name: 'Nachziehstapel' })
      .click();

    await expect(
      page
        .getByRole('listitem')
        .filter({ hasText: /vom Nachziehstapel genommen/ })
        .first(),
    ).toBeVisible();
    expect(await englishGameTexts(page)).toEqual([]);
  });
});
