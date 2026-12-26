import { expect, type Locator, type Page, test } from '@playwright/test';

// Size the document text independently of the viewport, as a reader can do in
// browser settings. The app scrolls under a fixed header, not on the window.
test.use({ serviceWorkers: 'block', viewport: { width: 320, height: 760 } });

async function open(page: Page, path: string) {
  await page.addInitScript(() => {
    localStorage.setItem(
      'open-file:progress',
      JSON.stringify({ state: { onboarded: true, puzzleRating: 1200 }, version: 6 }),
    );
  });
  await page.goto(path);
  await expect(page.locator('main h1').first()).toBeVisible();
  if (path === '/puzzles') {
    await expect(page.locator('.puzzle-status')).toContainText(/Your move/i, { timeout: 20_000 });
  }
  await page.addStyleTag({ content: 'html {font-size: 200% !important}' });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

async function bounds(group: Locator) {
  return group.evaluate(async (el) => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    return [el, ...el.querySelectorAll('button')].map((item) => {
      const { x, y, width, height } = item.getBoundingClientRect();
      return [x, y, width, height, getComputedStyle(item).borderRadius];
    });
  });
}

for (const path of ['/learn', '/classics', '/puzzles', '/settings']) {
  test(`${path} keeps the enlarged selector under the pointer`, async ({ page }) => {
    await open(page, path);
    const settings = path === '/settings';
    const group = page.getByRole(settings ? 'tablist' : 'radiogroup').first();
    await group.evaluate((el) => {
      const region = el.closest('.shell__scroll');
      if (!region) throw new Error('The selector is outside the page scroll region');
      region.scrollTop += el.getBoundingClientRect().top - region.getBoundingClientRect().top - 40;
    });
    const original = await bounds(group);
    const buttons = group.getByRole(settings ? 'tab' : 'radio');
    for (const index of [1, 0]) {
      const button = buttons.nth(index);
      await button.click();
      await expect(button).toHaveAttribute(settings ? 'aria-selected' : 'aria-checked', 'true');
      await expect(button).toBeFocused();
      expect(await bounds(group)).toEqual(original);
      const excess = await page
        .locator('.shell__scroll')
        .evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(excess).toBeLessThanOrEqual(1);
    }
  });
}

test('short and long choices share a single footprint at double text size', async ({ page }) => {
  await open(page, '/games');
  const speed = page.getByRole('combobox', { name: 'Time control' });
  await speed.scrollIntoViewIfNeeded();
  const original = await bounds(speed);
  for (const value of ['blitz', 'correspondence', 'all']) {
    await speed.selectOption(value);
    await expect(speed).toHaveValue(value);
    expect(await bounds(speed)).toEqual(original);
  }
});

test('keyboard moves reveal any puzzle row hidden by the fixed navigation', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 360 });
  await open(page, '/puzzles');
  const modes = page.getByRole('radiogroup', { name: 'Puzzle mode' });
  await modes.getByRole('radio', { name: 'Rated' }).focus();
  for (const [key, name] of [
    ['End', 'Woodpecker'],
    ['ArrowLeft', 'Mine'],
    ['Home', 'Rated'],
    ['ArrowRight', 'Daily'],
  ] as const) {
    await page.keyboard.press(key);
    const active = modes.getByRole('radio', { name });
    await expect(active).toHaveAttribute('aria-checked', 'true');
    await expect(active).toBeFocused();
    await bounds(modes);
    await expect(active).toBeInViewport({ ratio: 1 });
  }
});

test('the Appearance tab keeps its last letter on the line at phone widths', async ({ page }) => {
  await page.goto('/settings');
  const label = page.getByRole('tab', { name: 'Appearance' }).locator('span');
  await expect(label).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  for (const width of [320, 390, 400, 408, 412]) {
    await page.setViewportSize({ width, height: 760 });
    const lines = await label.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getClientRects().length;
    });
    expect(lines, `${width}px`).toBe(1);
  }
});

test('the home page stays put when its fonts arrive on a first visit', async ({ page }) => {
  // The fonts come well after the text, as on a slow line: until then a font of the device stands
  // in for each (src/styles/fonts.css), as wide as the one to come.
  await page.route('**/*.woff2', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_000));
    await route.continue();
  });
  await page.addInitScript(() => {
    const seen = { shift: 0 };
    Object.assign(window, { seen });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        seen.shift += (entry as unknown as { value: number }).value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto('/');
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toBeVisible();
  const before = await title.boundingBox();
  await page.waitForFunction(() => document.fonts.check("800 40px 'Big Shoulders Stencil'"));
  await page.waitForLoadState('networkidle');
  expect((await title.boundingBox())?.height).toBe(before?.height);
  const shift = await page.evaluate(
    () => (window as unknown as { seen: { shift: number } }).seen.shift,
  );
  expect(shift).toBeLessThan(0.02);
});
