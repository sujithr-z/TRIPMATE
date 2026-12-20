// Copies Three.js Draco GLTF decoder files into public/draco/ for offline/self-hosted .glb decompression.
// Runs via postinstall and before `npm run dev` / `npm run build`.
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const srcDir = join(root, 'node_modules', 'three', 'examples', 'jsm', 'libs', 'draco', 'gltf');
const destDir = join(root, 'public', 'draco');

if (!existsSync(srcDir)) {
  console.warn('[sync-draco] Three.js draco folder not found at', srcDir);
  process.exit(0);
}

mkdirSync(destDir, { recursive: true });
cpSync(srcDir, destDir, { recursive: true, force: true });
console.log('[sync-draco] synced Draco GLTF decoder to public/draco');
