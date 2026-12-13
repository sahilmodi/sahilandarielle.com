import { cpSync, lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Publish only the website. Keep tooling, local files and GitHub Pages settings out.
const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'dist');
const publicPaths = [
  'index.html', 'engagement', 'save-the-date', 'wedding', 'rsvp', 'LICENSE.txt',
  'images', 'assets/css', 'assets/js', 'assets/webfonts',
  'assets/data/rsvp-data.json', 'assets/data/photo-groups.json',
];

function isPublicFile(source) {
  // Never publish a raw guest list, hidden files or links outside this checkout.
  const file = lstatSync(source);
  if (file.isSymbolicLink() || basename(source).startsWith('.')) return false;
  return file.isDirectory() || !['.csv', '.xlsx'].includes(extname(source).toLowerCase());
}

// A manual build can overlap a Wrangler rebuild. Only swap in a finished copy.
const work = mkdtempSync(join(root, '.site-build-'));
const next = join(work, 'next');
try {
  mkdirSync(next);
  for (const path of publicPaths) {
    cpSync(join(root, path), join(next, path), { recursive: true, filter: isPublicFile });
  }
  try {
    renameSync(output, join(work, 'previous'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  try {
    renameSync(next, output);
  } catch (error) {
    // Another build finished between the two renames.
    if (!['EEXIST', 'ENOTEMPTY'].includes(error.code)) throw error;
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
