#!/usr/bin/env node
/** Render the first-visit landscape from the same Afterglow drawing as the cover. */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from './lib/screenshots.mjs';

/* global Image, document -- run in Chromium */
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const kit = resolve(process.env.RFS_BRAND_ROOT || join(root, '../rfs-brand'));

const browser = await launchBrowser();
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  for (const theme of ['dark', 'light']) {
    const name = 'afterglow-' + theme;
    const source = await readFile(join(kit, 'docs/assets', name + '.svg'), 'utf8');
    const group = '<g class="birds"';
    if (source.split(group).length !== 2 || !source.includes('viewBox="0 0 1600 800"')) {
      throw new Error('Check the flock and opening board against the new Afterglow drawing');
    }
    // The opening board covers the right hillside. Keep all five silhouettes over
    // the upper half of the sun, above the stripes, in phone and desktop crops.
    const art = source
      .replace(/<style>[\s\S]*?<\/style>/, '')
      .replace(group, group + ' transform="translate(-290 46)"');
    const encoded = await page.evaluate(
      async (url) => {
        const image = new Image();
        image.src = url;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = 1200;
        canvas.height = 600;
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/webp', 0.86).split(',')[1];
      },
      'data:image/svg+xml;base64,' + Buffer.from(art).toString('base64'),
    );
    const file = join(root, 'src/features/home', name + '.webp');
    await writeFile(file, Buffer.from(encoded, 'base64'));
    console.log('[ok] ' + name + '.webp');
  }
} finally {
  await browser.close();
}
