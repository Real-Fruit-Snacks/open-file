// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { bundledPackages, packageLicences, postbuild } from './postbuild.mjs';

const work = mkdtempSync(join(tmpdir(), 'postbuild-test-'));
afterAll(() => rmSync(work, { recursive: true, force: true }));

describe('postbuild', () => {
  it('ships the licence and notices, adds the Pages files and moves the source maps out', async () => {
    const dist = join(work, 'dist');
    const maps = join(work, 'sourcemaps');
    mkdirSync(join(dist, 'assets'), { recursive: true });
    writeFileSync(join(dist, 'index.html'), '<!doctype html><title>app</title>');
    writeFileSync(join(dist, 'assets', 'index-abc.js'), 'console.log(1);');
    writeFileSync(
      join(dist, 'assets', 'index-abc.js.map'),
      JSON.stringify({
        version: 3,
        sources: [
          '../../src/main.tsx',
          '../../node_modules/chess.js/dist/esm/chess.js',
          '../../node_modules/onnxruntime-web/dist/ort.wasm.min.mjs',
        ],
      }),
    );
    writeFileSync(join(dist, 'sw.js.map'), '{"version":3}');
    // A stale map from an earlier build must not survive.
    mkdirSync(maps);
    writeFileSync(join(maps, 'stale.js.map'), '{}');

    const result = await postbuild({ dist, maps, root: process.cwd() });

    expect(readFileSync(join(dist, '404.html'), 'utf8')).toBe('<!doctype html><title>app</title>');
    expect(existsSync(join(dist, '.nojekyll'))).toBe(true);
    expect(readFileSync(join(dist, 'licence.txt'), 'utf8')).toBe(readFileSync('LICENSE', 'utf8'));
    expect(readFileSync(join(dist, 'licence.txt'), 'utf8')).toContain('GNU GENERAL PUBLIC LICENSE');
    // The human-like opponent's model is AGPL-3.0: its licence ships too.
    expect(readFileSync(join(dist, 'licence-agpl.txt'), 'utf8')).toContain(
      'GNU AFFERO GENERAL PUBLIC LICENSE',
    );
    // The Chessnut piece set is Apache-2.0, which asks for its licence to travel with it.
    expect(readFileSync(join(dist, 'licence-apache.txt'), 'utf8')).toContain(
      'Apache License\n                           Version 2.0',
    );
    // So are the bundled Cyclorama Dawn fonts under the SIL Open Font License.
    expect(readFileSync(join(dist, 'licence-ofl.txt'), 'utf8')).toContain(
      'SIL OPEN FONT LICENSE Version 1.1',
    );
    expect(readFileSync(join(dist, 'notices.txt'), 'utf8')).toContain('Colin M.L. Burnett');
    expect(readFileSync(join(dist, 'notices.txt'), 'utf8')).toContain('Albert Sans');
    expect(readFileSync(join(dist, 'notices.txt'), 'utf8')).toContain('Maia-3');
    expect(readFileSync(join(dist, 'notices.txt'), 'utf8')).toContain('CC BY-NC-SA 4.0');
    // ONNX Runtime's WebAssembly build contains other people's code, whose notices ship with it.
    expect(readFileSync(join(dist, 'licence-onnxruntime.txt'), 'utf8')).toContain(
      'THIRD PARTY SOFTWARE NOTICES AND INFORMATION',
    );
    // MIT and BSD ask for their text in copies, which minifying strips from the code.
    const packages = readFileSync(join(dist, 'licence-packages.txt'), 'utf8');
    expect(packages).toMatch(/^chess\.js \S+ \(BSD-2-Clause\)$/m);
    expect(packages).toContain('Redistributions in binary form must reproduce the above copyright');
    expect(packages).toMatch(/^onnxruntime-web \S+ \(MIT\)$/m);
    expect(packages).toContain('Copyright (c) Microsoft Corporation');
    expect(result.licences).toEqual([
      'licence.txt',
      'licence-agpl.txt',
      'licence-apache.txt',
      'licence-ofl.txt',
      'licence-onnxruntime.txt',
      'notices.txt',
      'licence-packages.txt',
    ]);

    expect(result.maps.sort()).toEqual([join('assets', 'index-abc.js.map'), 'sw.js.map']);
    expect(existsSync(join(dist, 'assets', 'index-abc.js.map'))).toBe(false);
    expect(existsSync(join(maps, 'assets', 'index-abc.js.map'))).toBe(true);
    expect(existsSync(join(maps, 'stale.js.map'))).toBe(false);
    expect(existsSync(join(dist, 'assets', 'index-abc.js'))).toBe(true);
  });

  it('gives Pages routes an HTML index and leaves the data and portable paths intact', async () => {
    const dist = join(work, 'site');
    const maps = join(work, 'site-maps');
    const shell = '<script type="module" src="/open-file/assets/main.js"></script>';
    for (const route of ['puzzles', 'openings']) mkdirSync(join(dist, route), { recursive: true });
    writeFileSync(join(dist, 'index.html'), shell);
    const data = join(dist, 'puzzles', 'index.json');
    writeFileSync(data, '{"count":48000}');

    await postbuild({ dist, maps });
    expect(existsSync(join(dist, 'puzzles', 'index.html'))).toBe(false);
    expect(existsSync(join(dist, 'openings', 'index.html'))).toBe(false);

    await postbuild({ dist, maps, pages: true });
    for (const route of ['puzzles', 'openings']) {
      expect(readFileSync(join(dist, route, 'index.html'), 'utf8')).toBe(shell);
    }
    expect(readFileSync(data, 'utf8')).toBe('{"count":48000}');
  });

  it('names the packages a build bundled, scoped and nested ones too', () => {
    expect(
      bundledPackages([
        {
          sources: [
            '../../node_modules/zustand/esm/index.mjs',
            '../../node_modules/@badrap/result/dist/index.mjs',
            '../../node_modules/zustand/esm/middleware.mjs',
            '../../src/lib/node_modules.ts',
          ],
        },
        { sources: ['..\\node_modules\\a\\node_modules\\@b\\c\\index.js'] },
        {},
      ]),
    ).toEqual(['@badrap/result', 'a/node_modules/@b/c', 'zustand']);
  });

  it('stops when a bundled package has no licence text', async () => {
    const root = join(work, 'root');
    mkdirSync(join(root, 'node_modules', 'bare'), { recursive: true });
    writeFileSync(
      join(root, 'node_modules', 'bare', 'package.json'),
      '{"name":"bare","version":"1.0.0","license":"MIT"}',
    );
    await expect(packageLicences(['bare'], root)).rejects.toThrow(/bare is bundled but has no/);
  });

  it('refuses to run before a build', async () => {
    await expect(postbuild({ dist: join(work, 'nothing'), maps: join(work, 'm') })).rejects.toThrow(
      /run `vite build` first/,
    );
  });
});
