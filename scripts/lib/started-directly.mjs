import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Whether Node was started with this module (pass `import.meta.url`), rather than another module
 * importing it. Links are followed on both sides: Node gives a module its real path but keeps the
 * command as typed, so in a linked folder the two differ and the script would quietly do nothing.
 */
export function startedDirectly(moduleUrl) {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(moduleUrl));
  } catch {
    // No script on the command line, or not a file (`node -e`, `node -`).
    return false;
  }
}
