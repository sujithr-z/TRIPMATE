// Single source of truth for the theme: copies ../app/css/*.css into app/prototype/.
// Runs automatically before `npm run dev` and `npm run build`.
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const from = join(here, '..', '..', 'app', 'css');
const to = join(here, '..', 'app', 'prototype');
mkdirSync(to, { recursive: true });
for (const f of readdirSync(from).filter((n) => n.endsWith('.css') && n !== 'web.css')) {
  copyFileSync(join(from, f), join(to, f));
  console.log('synced', f);
}
