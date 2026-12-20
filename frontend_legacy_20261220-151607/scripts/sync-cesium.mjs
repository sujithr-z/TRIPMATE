// Copies CesiumJS static assets (Workers, Assets, Widgets, ThirdParty) into public/cesium/.
// Runs via postinstall and before `npm run dev` / `npm run build`.
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const srcBase = join(root, 'node_modules', 'cesium', 'Build', 'Cesium');
const destBase = join(root, 'public', 'cesium');

const dirs = ['Workers', 'Assets', 'Widgets', 'ThirdParty'];

if (!existsSync(srcBase)) {
  console.warn('[sync-cesium] Cesium build folder not found at', srcBase);
  process.exit(0);
}

mkdirSync(destBase, { recursive: true });

for (const dir of dirs) {
  const from = join(srcBase, dir);
  const to = join(destBase, dir);
  if (!existsSync(from)) continue;
  cpSync(from, to, { recursive: true, force: true });
  console.log('[sync-cesium] synced', dir);
}
