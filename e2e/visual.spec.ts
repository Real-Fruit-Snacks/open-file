import { expect, type Page, test } from '@playwright/test';

/**
 * Visual regression: pixel snapshots of the pages that do not depend on the
 * date, the engine or random content, so a CSS change that moves things
 * around is caught before it ships. Baselines live next to this file
 * (`visual.spec.ts-snapshots/`); regenerate them on purpose with
 * `npm run e2e:visual -- --update-snapshots=all` on Linux after a deliberate design
 * change and commit the result.
 */
const PAGES: { path: string; name: string; mask?: string[] }[] = [
  { path: '/', name: 'home' },
  { path: '/settings', name: 'settings', mask: ['.faint'] },
  { path: '/arcade', name: 'arcade' },
  { path: '/drills', name: 'drills' },
  { path: '/learn', name: 'learn' },
  { path: '/reference', name: 'reference' },
];

async function seed(page: Page, scheme: 'dark' | 'light') {
  await page.clock.setFixedTime(new Date('2026-06-01T12:00:00Z'));
  await page.addInitScript((colorScheme) => {
    // Keep Home on the first-visit introduction. Other screens skip onboarding.
    if (location.pathname !== '/') {
      localStorage.setItem(
        'open-file:progress',
        JSON.stringify({ state: { onboarded: true, puzzleRating: 1200 }, version: 6 }),
      );
    }
    // Colour scheme pinned, animations off: a snapshot must not depend on the machine.
    localStorage.setItem(
      'open-file:settings',
      JSON.stringify({ state: { colorScheme, animations: false }, version: 3 }),
    );
  }, scheme);
}

test.describe('visual snapshots', () => {
  // No service worker: its "ready to work offline" toast arrives whenever the
  // precache finishes, which must not decide what a snapshot shows.
  test.use({ serviceWorkers: 'block' });

  for (const scheme of ['dark', 'light'] as const) {
    for (const { path, name, mask } of PAGES) {
      test(`${name} looks as it did in ${scheme} mode`, async ({ page }) => {
        await seed(page, scheme);
        await page.goto(path);
        await expect(page.locator('main h1').first()).toBeVisible();
        if (path === '/') await expect(page.locator('.hero__art')).toBeVisible();
        // Let fonts and lazy content settle.
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        await page.waitForTimeout(1000);
        // The first screen only, at CSS pixels: enough to catch a layout change,
        // small enough to keep in the repository.
        await expect(page).toHaveScreenshot(`${name}${scheme === 'dark' ? '-dark' : ''}.png`, {
          animations: 'disabled',
          caret: 'hide',
          scale: 'css',
          maxDiffPixelRatio: 0.02,
          mask: (mask ?? []).map((selector) => page.locator(selector)),
        });
      });
    }
  }
});
