/** Copy dictionary from ../dictionary/slovar.txt to public/data/. */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '..', '..');
const sourceDict = join(projectRoot, 'dictionary', 'slovar.txt');
const destDir = join(__dirname, '..', 'public', 'data');

// Ensure destination directory exists
if (!existsSync(destDir)) {
  mkdirSync(destDir, { recursive: true });
}

// Check source dictionary exists
if (!existsSync(sourceDict)) {
  console.error(`Dictionary file not found: ${sourceDict}`);
  process.exit(1);
}

// Read and write the dictionary file
try {
  const content = readFileSync(sourceDict, 'utf-8');
  const destPath = join(destDir, 'slovar.txt');
  writeFileSync(destPath, content, 'utf-8');
  console.log(`Dictionary copied: ${sourceDict} -> ${destPath}`);
  console.log(`Lines: ${content.split('\n').filter((l) => l.trim().length > 0).length}`);
} catch (err) {
  console.error('Error copying dictionary:', err);
  process.exit(1);
}
