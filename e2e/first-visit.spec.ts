import { expect, type Page, test } from '@playwright/test';

// The home page before the app's fonts have arrived: until then a font of the device stands in for
// each, drawn as wide and as tall as the one to come (src/styles/fonts.css).

// The fonts are held back until the test lets them go; a service worker would fetch them past it.
// On a narrow phone a text a little too wide breaks into another line.
test.use({ serviceWorkers: 'block', viewport: { width: 320, height: 760 } });

const FONTS = ['Albert Sans', 'Big Shoulders Stencil'];

/** The app's own fonts that have arrived, by name. */
async function arrived(page: Page) {
  const names = await page.evaluate(() =>
    [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family),
  );
  return FONTS.filter((name) => names.some((family) => family.replaceAll('"', '') === name));
}

/** Where the first view's text and buttons are, in whole pixels. */
async function places(page: Page) {
  return page.locator('.hero__text > *, .hero__text .btn').evaluateAll(async (items) => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    return items.map((item) => {
      const { top, height } = item.getBoundingClientRect();
      return `${item.className} at ${Math.round(top)}, ${Math.round(height)} high`;
    });
  });
}

test('the home page stays put when its fonts arrive', async ({ page }) => {
  const waiting: (() => void)[] = [];
  let held = true;
  await page.route('**/*.woff2', async (route) => {
    if (held) await new Promise<void>((resolve) => waiting.push(resolve));
    await route.continue();
  });
  await page.addInitScript(() => {
    const seen = { shift: 0 };
    Object.assign(window, { seen });
    // Only Chromium reports these; the other browsers have the places to compare.
    if (!PerformanceObserver.supportedEntryTypes.includes('layout-shift')) return;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        seen.shift += (entry as unknown as { value: number }).value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.hero__text').getByRole('heading', { level: 1 })).toBeVisible();
  // The brand kit's buttons have a font list of their own.
  const buttons = page.locator('.hero__text .btn');
  await expect(buttons).toHaveCount(2);
  for (const button of await buttons.all())
    await expect(button).toHaveCSS('font-family', /Stand-in/);
  const before = await places(page);
  expect(await arrived(page)).toEqual([]);

  held = false;
  for (const letGo of waiting) letGo();
  await expect.poll(() => arrived(page)).toEqual(FONTS);
  expect(await places(page)).toEqual(before);
  const shift = await page.evaluate(
    () => (window as unknown as { seen: { shift: number } }).seen.shift,
  );
  expect(shift).toBeLessThan(0.02);
});

test('a device without a font to stand in reports no error', async ({ page }) => {
  await page.addInitScript(() => {
    const load = document.fonts.load.bind(document.fonts);
    const refused: string[] = [];
    Object.assign(window, { refused });
    document.fonts.load = (font, text) => {
      if (!font.includes('Stand-in')) return load(font, text);
      refused.push(font);
      return Promise.reject(new DOMException('A network error occurred.', 'NetworkError'));
    };
  });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const refused = await page.evaluate(() => (window as unknown as { refused: string[] }).refused);
  expect(refused).toHaveLength(3);
  expect(errors).toEqual([]);
});
