import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Use the same SVG renderer shipped with this project's Next image pipeline.
const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve('next/package.json'))('sharp');
const icons = new URL('../public/icons/', import.meta.url);
const mark = await readFile(new URL('daily-fuel.svg', icons), 'utf8');
// The OS supplies its own silhouette for these two assets. Keep every edge opaque.
const fullBleed = mark.replace(' rx="29"', '');
for (const [file, size, source] of [
  ['favicon-32.png', 32, mark],
  ['apple-touch-icon.png', 180, fullBleed],
  ['icon-192.png', 192, mark],
  ['icon-512.png', 512, mark],
  ['icon-maskable-512.png', 512, fullBleed],
]) {
  await sharp(Buffer.from(source), { density: 288 })
    .resize(size, size)
    .png()
    .toFile(fileURLToPath(new URL(file, icons)));
}
