// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmdirSync, symlinkSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/** Runs a file of the repository through a link to the checkout, as from a linked folder. */
describe('a script started through a linked folder', () => {
  let folder: string;
  let link: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'open-file-link-'));
    link = join(folder, 'checkout');
    // A junction on Windows, where a symbolic link needs special rights; a symlink elsewhere.
    symlinkSync(process.cwd(), link, 'junction');
  });

  afterEach(() => {
    // The link alone, never what it points at.
    unlinkSync(link);
    rmdirSync(folder);
  });

  const run = (script: string, ...args: string[]) =>
    spawnSync(process.execPath, [join(link, script), ...args], { encoding: 'utf8' });

  it('runs a build script', () => {
    const { status, stdout } = run('scripts/ci-changes.mjs', 'HEAD');
    expect(stdout).toMatch(/^\w+=(true|false)$/m);
    expect(status).toBe(0);
  });

  it('starts the relay', () => {
    const { status, stderr } = run('relay/src/server.mjs', '--port', 'none');
    expect(stderr).toContain('--port takes a whole number');
    expect(status).toBe(2);
  });
});
