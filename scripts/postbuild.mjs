#!/usr/bin/env node
/**
 * Post-build steps for GitHub Pages.
 *
 * 1. `404.html` — Pages serves this file for any unknown path. Making it a copy
 *    of `index.html` lets deep links such as /learn/forks boot the SPA.
 *    Routes that share a directory with data need their own HTML index.
 * 2. `.nojekyll` — tells Pages not to run Jekyll, which would otherwise ignore
 *    files and folders that start with an underscore (Vite's asset hashes can
 *    produce those) and slow down deployments.
 * 3. `licence.txt`, `licence-agpl.txt`, `licence-apache.txt`, `licence-ofl.txt` and `notices.txt`
 *    — the project's licence (`LICENSE`), the licence of the human-like opponent's model (Maia-3,
 *    AGPL-3.0: `LICENSES/AGPL-3.0.txt`), the licence of the Chessnut piece set (Apache-2.0:
 *    `LICENSES/Apache-2.0.txt`), the fonts' (Cyclorama Dawn variable fonts, OFL-1.1: `LICENSES/OFL-1.1.txt`, which
 *    asks for its licence to travel with the fonts) and the third-party notices (`THIRD_PARTY_NOTICES.md`) ship
 *    with the site, and the footer links to them (the Apache licence while Chessnut is chosen). They are not precached:
 *    they are small and rarely opened, and the service worker leaves them to the
 *    network.
 * 4. `licence-packages.txt` — the licence of every npm package in the app's JavaScript, which MIT,
 *    BSD and ISC ask to travel with it and minifying strips. The packages are read from the source
 *    maps, so the list is what the build bundled; one without a licence text stops the build.
 *    `licence-onnxruntime.txt` covers what ONNX Runtime's WebAssembly build contains.
 * 5. Source maps — the build writes hidden maps (no `sourceMappingURL` comment);
 *    they are moved out of `dist/` into `sourcemaps/`, so they are never deployed
 *    or precached. CI keeps them as an artifact for reading crash-report stacks.
 *
 * Usage:  node scripts/postbuild.mjs
 */
import { copyFile, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Files copied from the repository into the site, as [source, published name]. */
export const LICENCE_FILES = [
  ['LICENSE', 'licence.txt'],
  ['LICENSES/AGPL-3.0.txt', 'licence-agpl.txt'],
  ['LICENSES/Apache-2.0.txt', 'licence-apache.txt'],
  ['LICENSES/OFL-1.1.txt', 'licence-ofl.txt'],
  ['LICENSES/ONNX-Runtime-ThirdPartyNotices.txt', 'licence-onnxruntime.txt'],
  ['THIRD_PARTY_NOTICES.md', 'notices.txt'],
];

/** The licences of the bundled npm packages, written by the build. */
export const PACKAGE_LICENCES = 'licence-packages.txt';

/** Licence texts for packages that are published without one, from the repository they come from. */
const LICENCES_NOT_IN_PACKAGE = { 'onnxruntime-web': 'LICENSES/ONNX-Runtime.txt' };

/**
 * The npm packages whose modules went into a build, from the sources its maps name: their folders
 * below node_modules/, a package's own copy of another included (`a/node_modules/b`).
 * @param {{ sources?: string[] }[]} maps
 */
export function bundledPackages(maps) {
  const names = new Set();
  for (const source of maps.flatMap((map) => map.sources ?? [])) {
    const folder = /\/node_modules\/((?:.*\/node_modules\/)?(?:@[^/]+\/)?[^/]+)/.exec(
      source.replaceAll('\\', '/'),
    )?.[1];
    if (folder) names.add(folder);
  }
  return [...names].sort();
}

/**
 * One text with each package's name, version and licence.
 * @param {string[]} folders
 * @param {string} root
 */
export async function packageLicences(folders, root) {
  const parts = [
    'The npm packages in the JavaScript of Open File, each with its licence.\n' +
      'notices.txt says what they do and names everything else the app is built on.\n',
  ];
  for (const folder of folders) {
    const dir = join(root, 'node_modules', folder);
    const { name, version, license } = JSON.parse(
      await readFile(join(dir, 'package.json'), 'utf8'),
    );
    const own = (await readdir(dir)).find((file) => /^(licen[cs]e|copying)(\.\w+)?$/i.test(file));
    const file = own ? join(dir, own) : LICENCES_NOT_IN_PACKAGE[name];
    if (!file) {
      throw new Error(
        `${name} is bundled but has no licence file: add its text to LICENSES/ and name it in scripts/postbuild.mjs.`,
      );
    }
    const text = await readFile(own ? file : join(root, file), 'utf8');
    parts.push(`${name} ${version} (${license})\n\n${text.replaceAll('\r\n', '\n').trim()}\n`);
  }
  return parts.join(`\n${'-'.repeat(80)}\n\n`);
}

/** Every file below `dir`, as paths relative to it. */
async function filesBelow(dir) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)));
}

/**
 * Runs the post-build steps on `dist` and returns what it did.
 * @param {{ dist?: string, root?: string, maps?: string, pages?: boolean }} [options]
 */
export async function postbuild({
  dist = join(ROOT, 'dist'),
  root = ROOT,
  maps = join(ROOT, 'sourcemaps'),
  pages = false,
} = {}) {
  try {
    await stat(join(dist, 'index.html'));
  } catch {
    throw new Error(`${join(dist, 'index.html')} not found — run \`vite build\` first.`);
  }

  await copyFile(join(dist, 'index.html'), join(dist, '404.html'));
  // Pages resolves /puzzles/ to index.json before considering 404.html.
  // Give both data directories that are also routes the same built app shell.
  if (pages) {
    for (const route of ['puzzles', 'openings']) {
      await copyFile(join(dist, 'index.html'), join(dist, route, 'index.html'));
    }
  }
  await writeFile(join(dist, '.nojekyll'), '');
  for (const [source, target] of LICENCE_FILES) {
    await copyFile(join(root, source), join(dist, target));
  }

  const mapFiles = (await filesBelow(dist)).filter((file) => file.endsWith('.map'));
  const contents = await Promise.all(
    mapFiles.map(async (file) => JSON.parse(await readFile(join(dist, file), 'utf8'))),
  );
  await writeFile(
    join(dist, PACKAGE_LICENCES),
    await packageLicences(bundledPackages(contents), root),
  );

  await rm(maps, { recursive: true, force: true });
  const moved = [];
  for (const file of mapFiles) {
    await mkdir(dirname(join(maps, file)), { recursive: true });
    await rename(join(dist, file), join(maps, file));
    moved.push(file);
  }
  return {
    licences: [...LICENCE_FILES.map(([, target]) => target), PACKAGE_LICENCES],
    maps: moved,
  };
}

const invokedDirectly =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  // configure-pages also sets GITHUB_PAGES for sites hosted at the root.
  const pages = process.env.GITHUB_PAGES === 'true' || (process.env.VITE_BASE_PATH || '/') !== '/';
  postbuild({ pages })
    .then(({ licences, maps }) => {
      console.log(
        `postbuild: wrote dist/404.html, dist/.nojekyll, ${licences.map((f) => `dist/${f}`).join(', ')}` +
          `; moved ${maps.length} source map${maps.length === 1 ? '' : 's'} to sourcemaps/`,
      );
    })
    .catch((err) => {
      console.error(err instanceof Error ? err.message : err);
      process.exit(1);
    });
}
