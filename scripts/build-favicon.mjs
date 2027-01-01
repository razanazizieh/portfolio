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
 * Single-letter monochrome badge matching the portfolio's obsidian (#111111) + paper ink (#F5F4F0).
 */
export const FAVICON_LETTER = 'R';
export const FAVICON_BG = '#111111';
export const FAVICON_INK = '#F5F4F0';

function parseFontBuffer(buffer) {
  const ab = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  return opentype.parse(ab);
}

export function loadPortfolioDisplayFont() {
  const localWoff600 = path.join(__dirname, 'fonts', 'inter-tight-latin-600-normal.woff');
  if (fs.existsSync(localWoff600)) {
    const buf = fs.readFileSync(localWoff600);
    return { font: parseFontBuffer(buf), name: 'Inter Tight 600' };
  }

  const localWoff500 = path.join(__dirname, 'fonts', 'inter-tight-latin-500-normal.woff');
  if (fs.existsSync(localWoff500)) {
    const buf = fs.readFileSync(localWoff500);
    return { font: parseFontBuffer(buf), name: 'Inter Tight 500' };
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
    return { font: parseFontBuffer(ttfBuf), name: 'Inter Tight Variable' };
  }

  throw new Error('Could not find portfolio display font source.');
}

// Keep export alias for compatibility
export const loadInterTight500 = () => loadPortfolioDisplayFont().font;

/**
 * Creates the circular obsidian "R" badge SVG:
 * - Solid #111111 circle matching the portfolio's dark bookend worlds
 * - Optically centered bold upright uppercase "R" in Inter Tight in #F5F4F0
 */
export function createLetterSvg({
  canvasSize = 64,
  fillRatioW = 0.56,
  fillRatioH = 0.56,
  cornerRadius = 32,
  bgColor = FAVICON_BG,
  inkColor = FAVICON_INK,
} = {}) {
  const { font: displayFont, name: fontName } = loadPortfolioDisplayFont();
  const glyphR = displayFont.charToGlyph(FAVICON_LETTER);

  const pathR0 = glyphR.getPath(0, 0, 100);
  const bbR = pathR0.getBoundingBox();
  const rawW = Math.max(1, bbR.x2 - bbR.x1);
  const rawH = Math.max(1, bbR.y2 - bbR.y1);

  const s = Math.min((canvasSize * fillRatioW) / rawW, (canvasSize * fillRatioH) / rawH);
  const inkW = rawW * s;
  const inkH = rawH * s;
  // Subtle optical nudge balances Inter Tight upright R's vertical stem weight
  const ox = (canvasSize - inkW) / 2 - bbR.x1 * s + canvasSize * 0.012;
  const oy = (canvasSize - inkH) / 2 - bbR.y1 * s;

  const finalR = glyphR.getPath(ox, oy, 100 * s);
  const pathData = finalR.toPathData(2);

  const scaledRx = Math.round((cornerRadius / 64) * canvasSize);
  const shapeEl =
    scaledRx >= canvasSize / 2
      ? `<circle cx="${canvasSize / 2}" cy="${canvasSize / 2}" r="${canvasSize / 2}" fill="${bgColor}" />`
      : `<rect width="${canvasSize}" height="${canvasSize}"${scaledRx > 0 ? ` rx="${scaledRx}"` : ''} fill="${bgColor}" />`;

  const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvasSize} ${canvasSize}">
  ${shapeEl}
  <path fill="${inkColor}" d="${pathData}" />
</svg>
`;

  return {
    svgContent,
    letter: FAVICON_LETTER,
    fontName,
    canvasSize,
    inkW,
    inkH,
    cornerRadius: scaledRx,
    pathData,
    finalBbox: finalR.getBoundingBox(),
  };
}

// Backwards-compatibility alias if referenced elsewhere
export const createMonogramSvg = createLetterSvg;

export function buildFaviconSvg() {
  const result = createLetterSvg({
    canvasSize: 64,
    fillRatioW: 0.56,
    fillRatioH: 0.56,
    cornerRadius: 32,
  });

  const destPath = path.join(publicDir, 'favicon.svg');
  fs.writeFileSync(destPath, result.svgContent, 'utf-8');

  console.log(`✓ Generated public/favicon.svg (Circular #111111 badge with ${result.fontName} "R")`);
  console.log(`  - Ink size: ${result.inkW.toFixed(2)}x${result.inkH.toFixed(2)} on ${result.canvasSize}x${result.canvasSize}`);
  console.log(`  - Colors: ${FAVICON_INK} on ${FAVICON_BG}`);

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
