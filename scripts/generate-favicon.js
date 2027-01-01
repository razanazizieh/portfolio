#!/usr/bin/env node

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import opentype from 'opentype.js';
import { Font } from 'fonteditor-core';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const publicDir = path.join(rootDir, 'public');

/**
 * Single-letter configuration:
 * Can be changed to 'A' or any letter in one line.
 */
export const FAVICON_LETTER = 'R';

function parseFontBuffer(buffer) {
  const ab = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  return opentype.parse(ab);
}

export function loadInterTight500() {
  const localWoff500 = path.join(__dirname, 'fonts', 'inter-tight-latin-500-normal.woff');
  if (fs.existsSync(localWoff500)) {
    const buf = fs.readFileSync(localWoff500);
    return parseFontBuffer(buf);
  }

  const localWoff600 = path.join(__dirname, 'fonts', 'inter-tight-latin-600-normal.woff');
  if (fs.existsSync(localWoff600)) {
    const buf = fs.readFileSync(localWoff600);
    return parseFontBuffer(buf);
  }

  const woff2Path = path.join(
    rootDir,
    'node_modules',
    '@fontsource-variable',
    'inter-tight',
    'files',
    'inter-tight-latin-wght-normal.woff2'
  );
  if (fs.existsSync(woff2Path)) {
    const woff2Buf = fs.readFileSync(woff2Path);
    const fontEditor = Font.create(woff2Buf, { type: 'woff2' });
    const ttfBuf = Buffer.from(fontEditor.toBuffer({ type: 'ttf' }));
    return parseFontBuffer(ttfBuf);
  }

  throw new Error('Could not find Inter Tight font source.');
}

export function loadInstrumentSerifItalic() {
  const woffPath = path.join(
    rootDir,
    'node_modules',
    '@fontsource',
    'instrument-serif',
    'files',
    'instrument-serif-latin-400-italic.woff'
  );
  if (fs.existsSync(woffPath)) {
    const buf = fs.readFileSync(woffPath);
    return parseFontBuffer(buf);
  }

  const woff2Path = path.join(
    rootDir,
    'node_modules',
    '@fontsource',
    'instrument-serif',
    'files',
    'instrument-serif-latin-400-italic.woff2'
  );
  if (fs.existsSync(woff2Path)) {
    const woff2Buf = fs.readFileSync(woff2Path);
    const fontEditor = Font.create(woff2Buf, { type: 'woff2' });
    const ttfBuf = Buffer.from(fontEditor.toBuffer({ type: 'ttf' }));
    return parseFontBuffer(ttfBuf);
  }

  throw new Error('Could not find Instrument Serif italic font source.');
}

/**
 * Creates the single-letter favicon SVG adhering to a high-end editorial Swiss design language:
 * - Single letter in Instrument Serif italic.
 * - Negative space & scale: fillRatio around 0.52 so the glyph floats comfortably with generous breathing room.
 * - Clean typography (no stroke): pure native vector path with natural high-contrast stroke variation (strokeWidth: 0).
 * - Optical centering: centered both horizontally and vertically by its ink bounding box, balancing italic slant.
 * - Rounded container: background rectangle with rx="14" for a sleek modern aesthetic.
 */
export function createLetterSvg({
  letter = FAVICON_LETTER,
  canvasSize = 64,
  fillRatio = 0.52,
  strokeWidth = 0,
  colorScheme = 'adaptive',
  cornerRadius = 14,
} = {}) {
  const font = loadInstrumentSerifItalic();
  const glyph = font.charToGlyph(letter);
  const bbox = glyph.getBoundingBox();

  const glyphH = bbox.y2 - bbox.y1;
  const glyphW = bbox.x2 - bbox.x1;

  // Scale so the larger ink dimension occupies fillRatio of canvasSize
  const maxDimUnits = Math.max(glyphH, glyphW);
  const targetDimension = canvasSize * fillRatio;
  const fontSize = targetDimension / (maxDimUnits / font.unitsPerEm);

  // Measure path bounding box at (0, 0)
  const testPath = glyph.getPath(0, 0, fontSize);
  const bb0 = testPath.getBoundingBox();
  const inkW = bb0.x2 - bb0.x1;
  const inkH = bb0.y2 - bb0.y1;

  // Optically center by ink bounding box (accounts for italic slant and letter bounds)
  const px = (canvasSize - inkW) / 2 - bb0.x1;
  const py = (canvasSize - inkH) / 2 - bb0.y1;

  const placedPath = glyph.getPath(px, py, fontSize);
  const pathData = placedPath.toPathData(2);

  // Scale corner radius proportionally with canvasSize (14 at 64x64)
  const scaledRx = Math.round((cornerRadius / 64) * canvasSize);

  // Clean typography: strokeWidth = 0 (no stroke, pure native vector fill)
  const strokeDecl = strokeWidth > 0 ? ` stroke: currentColor; stroke-width: ${strokeWidth}; stroke-linejoin: round;` : '';

  let styleBlock = '';
  if (colorScheme === 'light') {
    // Light variant: #141414 letter on #F5F4F0 background
    styleBlock = `  <style>
    .bg { fill: #F5F4F0; }
    .glyph { fill: #141414;${strokeDecl ? ' stroke: #141414; stroke-width: ' + strokeWidth + '; stroke-linejoin: round;' : ''} }
  </style>`;
  } else if (colorScheme === 'dark') {
    // Dark variant: #F5F4F0 letter on #141414 background
    styleBlock = `  <style>
    .bg { fill: #141414; }
    .glyph { fill: #F5F4F0;${strokeDecl ? ' stroke: #F5F4F0; stroke-width: ' + strokeWidth + '; stroke-linejoin: round;' : ''} }
  </style>`;
  } else {
    // Adaptive SVG:
    // Light mode: #141414 on #F5F4F0
    // Dark mode: #F5F4F0 on #141414 (prefers-color-scheme: dark)
    styleBlock = `  <style>
    .bg { fill: #F5F4F0; }
    .glyph { fill: #141414;${strokeDecl ? ' stroke: #141414; stroke-width: ' + strokeWidth + '; stroke-linejoin: round;' : ''} }
    @media (prefers-color-scheme: dark) {
      .bg { fill: #141414; }
      .glyph { fill: #F5F4F0;${strokeDecl ? ' stroke: #F5F4F0;' : ''} }
    }
  </style>`;
  }

  const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvasSize} ${canvasSize}">
${styleBlock}
  <rect class="bg" width="${canvasSize}" height="${canvasSize}" rx="${scaledRx}" />
  <path class="glyph" d="${pathData}" />
</svg>
`;

  return {
    svgContent,
    letter,
    canvasSize,
    fontSize,
    inkW,
    inkH,
    strokeWidth,
    cornerRadius: scaledRx,
    pathData,
    finalBbox: placedPath.getBoundingBox(),
  };
}

// Backwards-compatibility alias if referenced elsewhere
export const createMonogramSvg = createLetterSvg;

export function buildFaviconSvg() {
  const result = createLetterSvg({
    letter: FAVICON_LETTER,
    canvasSize: 64,
    fillRatio: 0.52,
    strokeWidth: 0,
    colorScheme: 'adaptive',
    cornerRadius: 14,
  });

  const destPath = path.join(publicDir, 'favicon.svg');
  fs.writeFileSync(destPath, result.svgContent, 'utf-8');

  console.log('✓ Generated public/favicon.svg (Swiss editorial aesthetic)');
  console.log(`  - Letter: "${result.letter}" (Instrument Serif italic)`);
  console.log(`  - Negative space / fillRatio: 0.52 (ink size: ${result.inkW.toFixed(2)}x${result.inkH.toFixed(2)} on ${result.canvasSize}x${result.canvasSize})`);
  console.log(`  - Stroke: 0 (pure native vector outline with organic contrast)`);
  console.log(`  - Optical center: x=${((result.finalBbox.x1 + result.finalBbox.x2) / 2).toFixed(2)}, y=${((result.finalBbox.y1 + result.finalBbox.y2) / 2).toFixed(2)}`);
  console.log(`  - Container: rx="${result.cornerRadius}" rounded rectangle`);
  console.log(`  - Dark variant: #F5F4F0 on #141414, Light variant: #141414 on #F5F4F0`);

  return result;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    buildFaviconSvg();
  } catch (err) {
    console.error('Error generating favicon.svg:', err);
    process.exit(1);
  }
}
