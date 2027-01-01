#!/usr/bin/env node

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';
import { createLetterSvg, FAVICON_BG } from './build-favicon.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const publicDir = path.join(rootDir, 'public');

async function generateIcons() {
  console.log(`Generating circular obsidian "R" icons (#F5F4F0 on ${FAVICON_BG})...`);

  const artworkResult = createLetterSvg({
    canvasSize: 64,
    fillRatioW: 0.50,
    fillRatioH: 0.54,
    cornerRadius: 32,
  });
  const artworkBuffer = Buffer.from(artworkResult.svgContent);

  // 1. Standalone 96x96 favicon (16, 32, 48 are embedded directly inside favicon.ico)
  await sharp(artworkBuffer, { density: 300 })
    .resize(96, 96)
    .png()
    .toFile(path.join(publicDir, 'favicon-96x96.png'));
  console.log('✓ Generated favicon-96x96.png (96x96)');

  // 2. Large PWA icons (icon-192.png, icon-512.png)
  await sharp(artworkBuffer, { density: 300 })
    .resize(192, 192)
    .png()
    .toFile(path.join(publicDir, 'icon-192.png'));
  console.log('✓ Generated icon-192.png (192x192)');

  await sharp(artworkBuffer, { density: 600 })
    .resize(512, 512)
    .png()
    .toFile(path.join(publicDir, 'icon-512.png'));
  console.log('✓ Generated icon-512.png (512x512)');

  // 3. apple-touch-icon.png (180x180, opaque solid obsidian — iOS applies its own mask)
  const appleTouchResult = createLetterSvg({
    canvasSize: 64,
    fillRatioW: 0.44,
    fillRatioH: 0.48,
    cornerRadius: 0,
  });
  await sharp(Buffer.from(appleTouchResult.svgContent), { density: 300 })
    .resize(180, 180)
    .flatten({ background: FAVICON_BG })
    .png()
    .toFile(path.join(publicDir, 'apple-touch-icon.png'));
  console.log(`✓ Generated apple-touch-icon.png (180x180, opaque ${FAVICON_BG})`);

  // 4. icon-maskable-512.png (safe-zone R centered on solid obsidian)
  const maskableResult = createLetterSvg({
    canvasSize: 64,
    fillRatioW: 0.36,
    fillRatioH: 0.40,
    cornerRadius: 0,
  });
  await sharp(Buffer.from(maskableResult.svgContent), { density: 600 })
    .resize(512, 512)
    .flatten({ background: FAVICON_BG })
    .png()
    .toFile(path.join(publicDir, 'icon-maskable-512.png'));
  console.log(`✓ Generated icon-maskable-512.png (512x512, solid ${FAVICON_BG})`);

  // 5. favicon.ico with 16, 32 and 48
  const [ico16, ico32, ico48] = await Promise.all([
    sharp(artworkBuffer, { density: 300 }).resize(16, 16).png().toBuffer(),
    sharp(artworkBuffer, { density: 300 }).resize(32, 32).png().toBuffer(),
    sharp(artworkBuffer, { density: 300 }).resize(48, 48).png().toBuffer(),
  ]);

  const icoBuffer = await pngToIco([ico16, ico32, ico48]);
  fs.writeFileSync(path.join(publicDir, 'favicon.ico'), icoBuffer);
  console.log('✓ Generated favicon.ico (16, 32, 48)');

  console.log('\nAll icons successfully generated in public/ directory.');
}

generateIcons().catch((err) => {
  console.error('Error generating icons:', err);
  process.exit(1);
});
