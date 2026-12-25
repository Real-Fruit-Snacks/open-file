import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup, configure } from '@testing-library/react';

// A screen that loads on demand is compiled the first time a test opens it, which can take more
// than the usual second when the machine is busy. Waits still end as soon as the screen is there.
configure({ asyncUtilTimeout: 5_000 });

afterEach(() => {
  cleanup();
  // The build scripts' tests run under `@vitest-environment node`, which has no storage.
  if (typeof localStorage !== 'undefined') localStorage.clear();
});
