import fs from 'node:fs';

import { savedDir } from './helpers';

// Problems saved by an earlier run that stopped half way are not used.
// Playwright loads the default export.
// oxlint-disable-next-line import/no-default-export
export default function setup() {
  fs.rmSync(savedDir, { recursive: true, force: true });
}
