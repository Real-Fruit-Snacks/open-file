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
// Texts of the first view, each with its own font and the one that stands in for it.
const TEXTS = [
  { text: '.hero__title', own: 'Big Shoulders Stencil', standIn: 'Big Shoulders Stand-in' },
  { text: '.hero__lead', own: 'Albert Sans', standIn: 'Albert Stand-in' },
  // The brand kit's buttons have a font list of their own.
  { text: '.hero__text .btn >> nth=0', own: 'Albert Sans', standIn: 'Albert Stand-in' },
  { text: '.hero__text .btn >> nth=1', own: 'Albert Sans', standIn: 'Albert Stand-in' },
] as const;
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

/** How wide a text is on a single line and how far down its letters stand, as it is drawn or in `font`. */
async function measure(page: Page, text: string, font = '') {
  return page.locator(text).evaluate((element, family) => {
    const { style } = element;
    const { cssText } = style;
    const line = {
      // In large letters: Chromium on Linux may round the width of each one to a whole pixel.
      'font-size': '200px',
      'line-height': '1',
      'white-space': 'nowrap',
      display: 'inline-block',
      width: 'max-content',
      'max-width': 'none',
      transition: 'none',
      ...(family && { 'font-family': family }),
    };
    for (const [name, value] of Object.entries(line)) style.setProperty(name, value, 'important');
    // Without a text of its own its lower edge is on the line that the letters stand on.
    const mark = document.createElement('span');
    mark.style.display = 'inline-block';
    element.prepend(mark);
    const { width, top } = element.getBoundingClientRect();
    const baseline = mark.getBoundingClientRect().bottom - top;
    mark.remove();
    style.cssText = cssText;
    return { width, baseline };
  }, font);
}

/**
 * Where the texts are and what each measures, once all are drawn in their own fonts or in the
 * stand-ins. In its first seconds Firefox lists the device's fonts anew and lets go of a stand-in
 * until something asks for it by name. That comes last here, so a text that lost its font on the
 * way does not match, and the next try starts with it back. On a busy computer a fresh Firefox can
 * stand still for twenty seconds meanwhile, so the time is ample.
 */
async function firstView(page: Page, font: 'own' | 'standIn') {
  type Measures = Awaited<ReturnType<typeof measure>>;
  const view = { places: [] as string[], drawn: [] as Measures[] };
  await expect(async () => {
    view.places = await places(page);
    view.drawn = [];
    for (const { text } of TEXTS) view.drawn.push(await measure(page, text));
    const wanted: Measures[] = [];
    for (const each of TEXTS) wanted.push(await measure(page, each.text, `'${each[font]}'`));
    expect(view.drawn).toEqual(wanted);
    // The widths say nothing about a text that is as wide in any font.
    for (const [index, { text }] of TEXTS.entries())
      expect((await measure(page, text, 'monospace')).width).not.toBe(wanted[index].width);
    // A font that came or went before the widths can have moved something.
    expect(await places(page)).toEqual(view.places);
  }).toPass({ timeout: 45_000 });
  return view;
}

for (const viewport of SCREENS) {
  test(`the home page stays put when its fonts arrive, ${viewport.width} px wide`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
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
    await expect(page.locator('.hero__text .btn')).toHaveCount(2);
    // Every stand-in is there, and none of the app's own fonts.
    await expect.poll(() => ready(page)).toEqual(STAND_INS);
    const before = await firstView(page, 'standIn');
    expect(await arrived(page)).toEqual([]);
    // With another setting the stand-ins are measured as well, but nobody sees them.
    const shown = await page.evaluate(() => [
      ...new Set(
        [...document.fonts].filter(({ status }) => status !== 'loaded').map((font) => font.display),
      ),
    ]);
    expect(shown).toEqual(['swap']);

    held = false;
    for (const letGo of waiting) letGo();
    await expect.poll(() => arrived(page)).toEqual(FONTS);
    const after = await firstView(page, 'own');
    expect(after.places).toEqual(before.places);
    // The boxes leave some room, so what is in them is compared too.
    for (const [index, { text }] of TEXTS.entries()) {
      const [first, last] = [before.drawn[index], after.drawn[index]];
      // In hundredths of the letters' size.
      expect(Math.abs(last.baseline - first.baseline) / 2, text).toBeLessThan(2);
      // Not the title's width: its lines end where the page says, and WebKit can stand in for it
      // with a wider font.
      if (index) expect(Math.abs(last.width / first.width - 1), text).toBeLessThan(0.03);
    }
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
