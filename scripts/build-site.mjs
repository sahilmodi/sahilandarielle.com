import { cpSync, mkdirSync, rmSync } from 'node:fs';

// Publish only the website. Keep tooling, local files and GitHub Pages settings out.
const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
const publicPaths = [
  'index.html', 'assets', 'images', 'engagement', 'save-the-date', 'wedding', 'rsvp', 'LICENSE.txt',
];

rmSync(output, { recursive: true, force: true });
mkdirSync(output);
for (const path of publicPaths) {
  cpSync(new URL(path, root), new URL(path, output), {
    recursive: true,
    filter: source => !source.split('/').pop().startsWith('.'),
  });
}
