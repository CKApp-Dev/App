import { execFileSync } from 'node:child_process';
import path from 'node:path';

import { test } from '@jest/globals';

// Fails with the reason (run yarn build:notes) when the canvas engine changed
// and assets/notes/ was not built again.
test('the bundled pages are up to date', () => {
  execFileSync(process.execPath, [path.join(__dirname, '../../../../tools/build-notes-engine.mjs'), '--check'], { stdio: 'pipe' });
}, 60_000);
