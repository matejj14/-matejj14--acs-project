/** Fix test imports by removing .js extensions */
import { readFileSync, writeFileSync } from 'fs';
import { glob } from 'glob';

const files = await glob('tests/**/*.test.ts');
for (const f of files) {
  let c = readFileSync(f, 'utf-8');
  // Replace imports like from '../../src/game/puzzle.js' to without .js
  c = c.replace(/from\s+['"]([^'"]*)\.js['"]/g, 'from "$1"');
  writeFileSync(f, c, 'utf-8');
  console.log(`Fixed: ${f}`);
}
