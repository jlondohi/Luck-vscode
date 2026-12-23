import { readdirSync } from 'node:fs';
import * as path from 'node:path';
import Mocha from 'mocha';

/** Entry point that VS Code calls inside the Extension Development Host. */
export async function run(): Promise<void> {
  const mocha = new Mocha({ timeout: 30_000, forbidOnly: true });
  for (const name of readdirSync(__dirname).filter((file) => file.endsWith('.test.js'))) {
    mocha.addFile(path.join(__dirname, name));
  }
  await new Promise<void>((resolve, reject) => {
    mocha.run((failures) => {
      if (failures > 0) {
        reject(new Error(`${failures} extension tests failed`));
      } else {
        resolve();
      }
    });
  });
}
