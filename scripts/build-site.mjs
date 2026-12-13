import { cpSync, lstatSync, mkdirSync, rmSync } from 'node:fs';
import { basename, extname } from 'node:path';

// Publish only the website. Keep tooling, local files and GitHub Pages settings out.
const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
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

rmSync(output, { recursive: true, force: true });
mkdirSync(output);
for (const path of publicPaths) {
  cpSync(new URL(path, root), new URL(path, output), {
    recursive: true,
    filter: isPublicFile,
  });
}
