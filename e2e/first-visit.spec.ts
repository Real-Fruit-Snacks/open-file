import { expect, type Page, test } from '@playwright/test';

// The home page before the app's fonts have arrived: until then a font of the device stands in for
// each, drawn as wide and as tall as the one to come (src/styles/fonts.css).

// The fonts are held back until the test lets them go; a service worker would fetch them past it.
test.use({ serviceWorkers: 'block' });

// A phone and a tablet on which no line is close to breaking elsewhere: the same font comes out a
// little wider or narrower on another system.
const SCREENS = [
  { width: 390, height: 844 },
  { width: 820, height: 1180 },
];

const FONTS = ['Albert Sans', 'Big Shoulders Stencil'];
const STAND_INS = [
  'Albert Stand-in 400 599',
  'Albert Stand-in 600 700',
  'Big Shoulders Stand-in 700 900',
];

/** The fonts that are ready to draw with, each with its weights. */
async function ready(page: Page) {
  const fonts = await page.evaluate(() =>
    [...document.fonts]
      .filter((font) => font.status === 'loaded')
      .map((font) => `${font.family.replaceAll('"', '')} ${font.weight}`),
  );
  return fonts.sort();
}

/** The app's own fonts that have arrived, by name. */
async function arrived(page: Page) {
  const fonts = await ready(page);
  return FONTS.filter((name) => fonts.some((font) => font.startsWith(`${name} `)));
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

/** How wide the first paragraph is on a single line. */
async function lineWidth(page: Page) {
  return page.locator('.hero__lead').evaluate((lead) => {
    lead.style.cssText = 'max-width: none; width: max-content; white-space: nowrap';
    const { width } = lead.getBoundingClientRect();
    lead.style.cssText = '';
    return width;
  });
}

for (const viewport of SCREENS) {
  test(`the home page stays put when its fonts arrive, ${viewport.width} px wide`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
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
    // Every stand-in is there, and none of the app's own fonts.
    await expect.poll(() => ready(page)).toEqual(STAND_INS);
    const before = await places(page);
    const widthBefore = await lineWidth(page);
    expect(await arrived(page)).toEqual([]);

    held = false;
    for (const letGo of waiting) letGo();
    await expect.poll(() => arrived(page)).toEqual(FONTS);
    expect(await places(page)).toEqual(before);
    // The lines above leave some room, so the width is compared too.
    expect(Math.abs((await lineWidth(page)) / widthBefore - 1)).toBeLessThan(0.02);
    const shift = await page.evaluate(
      () => (window as unknown as { seen: { shift: number } }).seen.shift,
    );
    expect(shift).toBeLessThan(0.02);
  });
}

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
