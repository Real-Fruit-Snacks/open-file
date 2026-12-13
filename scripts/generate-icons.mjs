#!/usr/bin/env node
/** npm run icons:generate. Only artwork builds need the neighbouring RFS kit. */
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const kit = resolve(process.env.RFS_BRAND_ROOT || join(root, '../rfs-brand'));
const source = join(root, 'public/favicon.svg');
const out = join(root, 'public/icons');
const shortcuts = {
  puzzles:
    '<path fill="#74b8e8" d="M10 18h14a8 8 0 1 1 16 0h10v10a8 8 0 1 1 0 16v10H36a8 8 0 1 0-16 0H10V40a8 8 0 1 0 0-16z"/><path fill="#f4f5f8" d="m24 32 8-8 8 8-8 8z"/>',
  play: '<path fill="#f06e2b" d="M16 10v44l36-22z"/><path fill="#74b8e8" d="M16 54V42l36-10z"/>',
  learn:
    '<path fill="#f4f5f8" d="M10 13h11l9 5v35l-9-5H10zm44 0H43l-9 5v35l9-5h11z"/><path fill="#74b8e8" d="M10 40h11l9 5v8l-9-5H10zm44 0H43l-9 5v8l9-5h11z"/>',
};

async function generate() {
  const svg = await readFile(source, 'utf8');
  const symbol = svg.match(/<g id="app-sym-open-file">([\s\S]*?)<\/g>/);
  if (!symbol) throw new Error('Missing app-sym-open-file in public/favicon.svg');
  await mkdir(out, { recursive: true });
  const work = await mkdtemp(join(tmpdir(), 'open-file-icons-'));
  try {
    execFileSync(
      process.env.PYTHON || 'python',
      [
        '-X',
        'utf8',
        join(kit, 'tools/make-app-icon.py'),
        '--svg',
        source,
        '--out',
        work,
        '--icons-subdir',
        'icons',
      ],
      { stdio: 'inherit' },
    );
    await copyFile(join(work, 'favicon.ico'), join(root, 'public/favicon.ico'));
    for (const file of [
      'icon-192.png',
      'icon-512.png',
      'apple-touch-icon.png',
      'icon-maskable-512.png',
    ]) {
      await copyFile(join(work, 'icons', file), join(out, file));
    }
  } finally {
    await rm(work, { recursive: true, force: true });
  }
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined,
  });
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 });
    const render = async (file, content, size) => {
      await page.setViewportSize({ width: size, height: size });
      await page.setContent(
        '<style>body{margin:0}svg{display:block;width:100%;height:100%}</style>' + content,
      );
      await page.screenshot({ path: join(out, file), omitBackground: true });
      console.log('[ok] ' + file + ' · ' + size + ' px');
    };
    const mono =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
      symbol[1].replace(/fill="[^"]+"/g, 'fill="#ffffff"') +
      '</svg>';
    await render('icon-monochrome-512.png', mono, 512);
    for (const [key, glyph] of Object.entries(shortcuts)) {
      await render('shortcut-' + key + '.png', svg.replace(symbol[0], glyph), 96);
    }
  } finally {
    await browser.close();
  }
}
generate().catch((error) => {
  console.error('[x] ' + error.message);
  process.exitCode = 1;
});
