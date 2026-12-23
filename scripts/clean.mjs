// Removes the build output, so that deleted sources never reach the package.
import { rmSync } from 'node:fs';

rmSync(new URL('../out', import.meta.url), { recursive: true, force: true });
