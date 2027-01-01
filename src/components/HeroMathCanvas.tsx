/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from "react";
import { useReducedMotion } from "../hooks/useReducedMotion";

export const MATH_FORM_COUNT = 4;
export const MATH_FORM_LABELS = ["I", "II", "III", "IV"] as const;
export const MATH_FORM_NAMES = [
  "Topographic ridge",
  "Alpine erosion",
  "Contour terrace",
  "Wave interference",
] as const;

const MAX_DPR = 2;
const MOBILE_FRAME_MS = 1000 / 30;
const POINTER_LERP = 0.07;
const MORPH_SPRING = 0.075;
const GRADIENT_STOPS = 18;

export interface HeroScrollState {
  progress: number;
  centerX: number;
  centerY: number;
}

interface TerrainBuffers {
  /** Base crisp sculpted heightfield derived directly from "Razan Azizieh" glyphs (0..1) */
  base: Float32Array;
  /** Raw crisp glyph mask (0..1) used to keep sunlit letter crests instantly legible */
  mask: Float32Array;
  /** Precomputed terrain variations for modes I–IV, all formed by the name itself */
  modes: [Float32Array, Float32Array, Float32Array, Float32Array];
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

/** Deterministic 2D hash for crisp engraved rock texture */
function hash2(ix: number, iy: number, seed: number): number {
  let n = ix * 374761393 + iy * 668265263 + seed * 2147483647;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function valueNoise2D(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += (valueNoise2D(x * freq, y * freq, seed + i * 19) * 2 - 1) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.05;
  }
  return sum / norm;
}

function ridgedFbm(x: number, y: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.52;
  let freq = 1;
  let weight = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = valueNoise2D(x * freq, y * freq, seed + i * 31) * 2 - 1;
    let signal = 1 - Math.abs(n);
    signal = signal * signal * weight;
    weight = Math.min(1, Math.max(0.22, signal * 1.8));
    sum += signal * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.15;
  }
  return clamp01(sum / Math.max(0.0001, norm));
}

/** Fast separable box blur pass to sculpt smooth mountain bevel flanks from crisp glyphs */
function blurField(
  src: Float32Array,
  w: number,
  h: number,
  radius: number
): Float32Array {
  const tmp = new Float32Array(src.length);
  const dst = new Float32Array(src.length);
  const win = radius * 2 + 1;

  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      const cx = Math.min(w - 1, Math.max(0, k));
      sum += src[row + cx];
    }
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum / win;
      const xOut = Math.min(w - 1, Math.max(0, x - radius));
      const xIn = Math.min(w - 1, Math.max(0, x + radius + 1));
      sum += src[row + xIn] - src[row + xOut];
    }
  }

  // Vertical pass
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      const cy = Math.min(h - 1, Math.max(0, k));
      sum += tmp[cy * w + x];
    }
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = sum / win;
      const yOut = Math.min(h - 1, Math.max(0, y - radius));
      const yIn = Math.min(h - 1, Math.max(0, y + radius + 1));
      sum += tmp[yIn * w + x] - tmp[yOut * w + x];
    }
  }

  return dst;
}

/**
 * Renders "Razan Azizieh" onto an offscreen canvas and bakes a 3D multi-scale topographic
 * heightfield where the name itself forms the sculpted mountain ridges and cliff walls.
 */
function bakeNameTerrains(
  sliceCount: number,
  segCount: number,
  portrait: boolean
): TerrainBuffers {
  const bakeW = portrait ? 640 : 1024;
  const bakeH = portrait ? 520 : 384;

  const off = document.createElement("canvas");
  off.width = bakeW;
  off.height = bakeH;
  const octx = off.getContext("2d", { willReadFrequently: true });

  const total = sliceCount * segCount;
  const mask = new Float32Array(total);
  const base = new Float32Array(total);
  const m0 = new Float32Array(total);
  const m1 = new Float32Array(total);
  const m2 = new Float32Array(total);
  const m3 = new Float32Array(total);

  if (octx) {
    octx.fillStyle = "#000000";
    octx.fillRect(0, 0, bakeW, bakeH);
    octx.fillStyle = "#FFFFFF";
    octx.strokeStyle = "#FFFFFF";
    octx.textBaseline = "middle";
    octx.textAlign = "left";
    octx.lineJoin = "round";

    if (portrait) {
      // Mobile portrait: two bold stacked mountain ridges ("Razan" above, "Azizieh" below)
      const sansSize = 186;
      const serifSize = 188;

      octx.font = `700 ${sansSize}px "Inter Tight Variable", "Inter Tight", system-ui, sans-serif`;
      const w1 = octx.measureText("Razan").width;
      const x1 = (bakeW - w1) * 0.5;
      const y1 = bakeH * 0.31;
      octx.lineWidth = 4;
      octx.strokeText("Razan", x1, y1);
      octx.fillText("Razan", x1, y1);

      octx.font = `italic 400 ${serifSize}px "Instrument Serif", Georgia, serif`;
      const w2 = octx.measureText("Azizieh").width;
      const x2 = (bakeW - w2) * 0.5;
      const y2 = bakeH * 0.67;
      // Subtle stroke reinforcement so italic Instrument Serif thin hairlines carve continuous readable ridges
      octx.lineWidth = 7.5;
      octx.strokeText("Azizieh", x2, y2);
      octx.fillText("Azizieh", x2, y2);
    } else {
      // Desktop / landscape: monumental single sweeping range "Razan Azizieh" spanning the viewport
      const sansSize = 152;
      const serifSize = 172;
      const gap = 46;

      octx.font = `700 ${sansSize}px "Inter Tight Variable", "Inter Tight", system-ui, sans-serif`;
      const w1 = octx.measureText("Razan").width;

      octx.font = `italic 400 ${serifSize}px "Instrument Serif", Georgia, serif`;
      const w2 = octx.measureText("Azizieh").width;

      const totalW = w1 + gap + w2;
      const scaleFit = Math.min(1, (bakeW * 0.88) / Math.max(1, totalW));
      const drawX = (bakeW - totalW * scaleFit) * 0.5;
      const centerY = bakeH * 0.51;

      octx.save();
      octx.translate(drawX, centerY);
      octx.scale(scaleFit, scaleFit);

      octx.font = `700 ${sansSize}px "Inter Tight Variable", "Inter Tight", system-ui, sans-serif`;
      octx.lineWidth = 3.5;
      octx.strokeText("Razan", 0, 0);
      octx.fillText("Razan", 0, 0);

      octx.font = `italic 400 ${serifSize}px "Instrument Serif", Georgia, serif`;
      // Subtle stroke thickness ensures delicate serif hairlines rise into strong sunlit mountain ridges
      octx.lineWidth = 7.0;
      octx.strokeText("Azizieh", w1 + gap, 2);
      octx.fillText("Azizieh", w1 + gap, 2);
      octx.restore();
    }

    const img = octx.getImageData(0, 0, bakeW, bakeH).data;

    // Sample the crisp glyph bitmap into the exact (sliceCount x segCount) terrain grid
    const rawGrid = new Float32Array(total);
    for (let s = 0; s < sliceCount; s++) {
      // Leave calm flat topographic margin at far back (top) and far front (bottom)
      const v = s / Math.max(1, sliceCount - 1);
      const yFrac = (v - 0.14) / 0.72;
      const py = Math.floor(yFrac * (bakeH - 1));

      for (let j = 0; j < segCount; j++) {
        const u = j / Math.max(1, segCount - 1);
        const xFrac = (u - 0.04) / 0.92;
        const px = Math.floor(xFrac * (bakeW - 1));
        const idx = s * segCount + j;

        if (py >= 0 && py < bakeH && px >= 0 && px < bakeW) {
          // Box-sample 3x3 neighborhood so thin vertical strokes never alias between columns
          let sum = 0;
          let maxV = 0;
          let cnt = 0;
          for (let oy = -1; oy <= 1; oy++) {
            const sy = py + oy;
            if (sy < 0 || sy >= bakeH) continue;
            for (let ox = -1; ox <= 1; ox++) {
              const sx = px + ox;
              if (sx < 0 || sx >= bakeW) continue;
              const val = img[(sy * bakeW + sx) * 4] / 255;
              sum += val;
              if (val > maxV) maxV = val;
              cnt++;
            }
          }
          const avg = cnt > 0 ? sum / cnt : 0;
          rawGrid[idx] = maxV * 0.58 + avg * 0.42;
        }
      }
    }

    // Multi-radius separable blur builds a true sculptural 3D mountain bevel around every letter
    const tightSlope = blurField(rawGrid, segCount, sliceCount, 1);
    const midSlope = blurField(tightSlope, segCount, sliceCount, portrait ? 3 : 3);
    const apronSlope = blurField(midSlope, segCount, sliceCount, portrait ? 5 : 6);

    for (let s = 0; s < sliceCount; s++) {
      const d = s / Math.max(1, sliceCount - 1);
      for (let j = 0; j < segCount; j++) {
        const idx = s * segCount + j;
        const u = j / Math.max(1, segCount - 1);
        const wx = (u - 0.5) * 4.2;
        const wy = (d - 0.5) * 3.0;

        const m = rawGrid[idx];
        mask[idx] = m;

        // Sharp peak crest + sculpted flanks + wide foothills apron
        const bevel = clamp01(m * 0.62 + tightSlope[idx] * 0.34 + midSlope[idx] * 0.28 + apronSlope[idx] * 0.16);
        base[idx] = bevel;

        // Soft ambient alpine horizon swells outside the letters (quiet, echoes the reference foreground)
        const ambientSwell =
          (0.055 * Math.sin(wx * 2.1 + d * 4.6) + 0.035 * Math.cos(wx * 3.6 - d * 5.2)) *
          (0.35 + d * 0.85);
        const rockLow = fbm(wx * 1.8 + 1.2, wy * 1.8 + 0.4, 3, 17);
        const ridged = ridgedFbm(wx * 2.9 - 0.7, wy * 2.6 + 1.1, 4, 29);

        // Mode I: Topographic ridge — cleanest, sharpest carved "Razan Azizieh" mountain range
        m0[idx] = Math.max(
          -0.04,
          bevel * (0.94 + ridged * 0.16) +
            ambientSwell * (1 - clamp01(m * 1.5)) +
            rockLow * 0.035 * (0.4 + apronSlope[idx])
        );

        // Mode II: Alpine erosion — dramatic jagged multifractal peaks erupting from the letterforms
        const crag = ridgedFbm(wx * 3.7 + 2.3, wy * 3.2 - 1.4, 5, 61);
        m1[idx] = Math.max(
          -0.05,
          Math.pow(bevel, 0.92) * (0.76 + crag * 0.54) +
            apronSlope[idx] * crag * 0.26 +
            ambientSwell * 1.15
        );

        // Mode III: Contour terrace — stepped mathematical elevation plateaus shaped as the name
        const stepped = Math.round(bevel * 5.5) / 5.5;
        const blendedStep = bevel * 0.28 + stepped * 0.72;
        m2[idx] = Math.max(
          -0.03,
          blendedStep * 1.05 + ambientSwell * 0.55
        );

        // Mode IV: Wave interference — radial harmonic ripples emanating from the sculpted name
        const distC = Math.hypot((u - 0.5) * 2.2, (d - 0.5) * 1.4);
        const ripples =
          Math.sin(distC * 19.0) * 0.08 * (1 - clamp01(m * 0.85)) * Math.exp(-distC * 0.55) +
          Math.sin(wx * 5.2 + d * 6.4) * 0.035;
        m3[idx] = Math.max(
          -0.05,
          bevel * (0.95 + Math.sin(distC * 16.0) * 0.12) + ripples
        );
      }
    }
  }

  return {
    base,
    mask,
    modes: [m0, m1, m2, m3],
  };
}

export interface HeroMathCanvasProps {
  activeForm: number;
  morphPulse: number;
  unfoldRef?: React.RefObject<number>;
  textMaskRef?: React.RefObject<HTMLElement | null>;
  scrollStateRef?: React.RefObject<HeroScrollState>;
}

/**
 * Sculpted Topographic Name Engine (pure high-DPI 2D Canvas, zero external dependencies).
 * - Renders "Razan Azizieh" itself as the carved monochrome alpine mountain massif using
 *   back-to-front hidden-line occlusion (destination-out), directional sunlit crest lighting,
 *   and delicate engraved flank striations inspired directly by the user's reference artwork.
 * - Unfolds seamlessly on the exact same canvas from a quiet flat contour field into the
 *   sculpted name range as fonts & assets finish loading.
 * - Four morphing terrain styles (I–IV) all keep "Razan Azizieh" as the physical sculpture.
 * - DPR cap 2, reduced density & 30fps on mobile, off-screen/tab pause, static frame for reduced motion.
 */
export function HeroMathCanvas({
  activeForm,
  morphPulse,
  unfoldRef,
  scrollStateRef,
}: HeroMathCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeFormRef = useRef(activeForm);
  const unfoldPropRef = useRef(unfoldRef);
  const scrollStatePropRef = useRef(scrollStateRef);
  const triggerShockRef = useRef<(() => void) | null>(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    activeFormRef.current = activeForm % MATH_FORM_COUNT;
  }, [activeForm]);

  useEffect(() => {
    if (morphPulse > 0) {
      triggerShockRef.current?.();
    }
  }, [morphPulse]);

  useEffect(() => {
    unfoldPropRef.current = unfoldRef;
  }, [unfoldRef]);

  useEffect(() => {
    scrollStatePropRef.current = scrollStateRef;
  }, [scrollStateRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const touchQuery = window.matchMedia("(hover: none), (pointer: coarse)");
    let width = Math.max(1, window.innerWidth);
    let height = Math.max(1, window.innerHeight);
    let isMobile = touchQuery.matches || width < 768;
    let portrait = height > width * 1.05;

    // Dense slices so every curve & serif terminal of "Razan Azizieh" reads unmistakably crisp
    const SLICE_COUNT = isMobile ? 54 : 84;
    const SEG_COUNT = isMobile ? 120 : 210;
    const TOTAL = SLICE_COUNT * SEG_COUNT;

    let terrain = bakeNameTerrains(SLICE_COUNT, SEG_COUNT, portrait);

    // Live spring-morphed heightfield
    const curH = new Float32Array(TOTAL);
    const velH = new Float32Array(TOTAL);
    const startMode = activeFormRef.current % MATH_FORM_COUNT;
    curH.set(terrain.modes[startMode]);

    // Reusable projected buffers (zero per-frame allocations)
    const projX = new Float32Array(SEG_COUNT);
    const projY = new Float32Array(SEG_COUNT);
    const prevX = new Float32Array(SEG_COUNT);
    const prevY = new Float32Array(SEG_COUNT);
    const segSlope = new Float32Array(SEG_COUNT);

    let dpr = 1;
    let rafId: number | null = null;
    let lastDrawTime = 0;
    let lastTick = performance.now();
    let time = 0;
    let isInView = true;
    let isTabVisible = !document.hidden;
    let shock = 0;

    const pointerTarget = { x: -9999, y: -9999, nx: 0, ny: 0, active: 0 };
    const pointerSmooth = { x: 0, y: 0, nx: 0, ny: 0, active: 0 };

    const rebakeIfNeeded = (nextPortrait: boolean) => {
      portrait = nextPortrait;
      terrain = bakeNameTerrains(SLICE_COUNT, SEG_COUNT, portrait);
      if (shouldReduceMotion) {
        curH.set(terrain.modes[activeFormRef.current % MATH_FORM_COUNT]);
      }
    };

    triggerShockRef.current = () => {
      if (shouldReduceMotion) return;
      shock = 1;
      for (let s = 0; s < SLICE_COUNT; s++) {
        for (let j = 0; j < SEG_COUNT; j++) {
          const idx = s * SEG_COUNT + j;
          const boost = 0.015 + terrain.mask[idx] * 0.025;
          velH[idx] += boost;
        }
      }
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      isMobile = touchQuery.matches || width < 768;

      const nextPortrait = height > width * 1.05;
      if (nextPortrait !== portrait) {
        rebakeIfNeeded(nextPortrait);
      }

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      if (scrollStatePropRef.current?.current) {
        scrollStatePropRef.current.current.centerX = width * 0.5;
        scrollStatePropRef.current.current.centerY = height * 0.54;
      }

      if (pointerSmooth.x === 0 && pointerSmooth.y === 0) {
        pointerSmooth.x = width * 0.5;
        pointerSmooth.y = height * 0.54;
      }
    };

    const drawFrame = (_now: number, dt: number) => {
      ctx.clearRect(0, 0, width, height);

      const scrollState = scrollStatePropRef.current?.current;
      const rawSp = scrollState && !shouldReduceMotion ? Math.max(0, scrollState.progress) : 0;
      const sp = clamp01(rawSp);

      if (scrollState) {
        scrollState.centerX = width * 0.5;
        scrollState.centerY = height * 0.54;
      }

      const rawUnfold = shouldReduceMotion ? 1 : unfoldPropRef.current?.current ?? 1;
      const unfold = clamp01(rawUnfold);

      const activeMode = activeFormRef.current % MATH_FORM_COUNT;
      const target = terrain.modes[activeMode];
      const dtFactor = Math.min(dt * 60, 2.0);
      const spring = 1 - Math.pow(1 - MORPH_SPRING, dtFactor);
      const damp = Math.pow(0.80, dtFactor);

      if (shock > 0.002) {
        shock *= Math.pow(0.92, dtFactor);
      } else {
        shock = 0;
      }

      // Fade out smoothly at the very end of the pinned diagonal light-sweep scroll exit
      const fadeT = clamp01((rawSp - 0.68) / 0.28);
      const frameFade = 1 - fadeT * fadeT * (3 - 2 * fadeT);
      if (frameFade <= 0.005) return;

      // Photochemical ink inversion synced strictly with Hero's diagonal light sweep (#F5F4F0 -> #111111)
      const inkT = clamp01((sp - 0.14) / 0.44);
      const inkMix = inkT * inkT * (3 - 2 * inkT);
      const rgbR = Math.round(245 - (245 - 17) * inkMix);
      const rgbG = Math.round(244 - (244 - 17) * inkMix);
      const rgbB = Math.round(240 - (240 - 17) * inkMix);

      // Spring-morph the sculpted heightfield when switching modes I–IV
      if (!shouldReduceMotion) {
        for (let i = 0; i < TOTAL; i++) {
          const dh = target[i] - curH[i];
          velH[i] = (velH[i] + dh * spring) * damp;
          curH[i] += velH[i];
        }
      }

      // Framing: generous calm dark sky above, colossal sculpted "Razan Azizieh" massif in heart of viewport,
      // sweeping quiet contours trailing softly below
      const topY = height * (portrait ? 0.25 : 0.30) + sp * height * 0.10;
      const botY = height * (portrait ? 0.88 : 0.86) + sp * height * 0.18;
      const bandWidth = width * (portrait ? 1.06 : 1.08) * (1 + sp * 0.22);

      // Peak elevation gives sculpted 3D cliff relief while keeping letters cleanly upright & instantly readable
      const elevAmp =
        (portrait
          ? Math.min(height * 0.068, width * 0.145)
          : Math.min(height * 0.105, width * 0.068)) *
        (1 - sp * 0.28);

      // Perspective camera sway driven gently by mouse position
      const camTiltX = shouldReduceMotion ? 0 : pointerSmooth.nx * width * 0.022;
      const camTiltY = shouldReduceMotion ? 0 : pointerSmooth.ny * height * 0.015;
      const wakeActive = shouldReduceMotion ? 0 : pointerSmooth.active * (1 - sp);
      const pxCur = pointerSmooth.x;
      const pyCur = pointerSmooth.y;
      const wakeRadius = isMobile ? 105 : 165;
      const wakeRadiusSq = wakeRadius * wakeRadius;

      let hasPrev = false;

      // Single horizon line baseline during first frame of unfolding splash
      const midBaselineY = (topY + botY) * 0.54;
      const isCenterSlice = Math.floor(SLICE_COUNT * 0.5);

      for (let s = 0; s < SLICE_COUNT; s++) {
        const d = s / Math.max(1, SLICE_COUNT - 1);
        const rowOffset = s * SEG_COUNT;

        // Gentle perspective fan so closer slices widen subtly toward the bottom corners
        const persp = 0.88 + d * 0.24;
        const rowW = bandWidth * persp;
        const startX = width * 0.5 - rowW * 0.5 + camTiltX * (d - 0.45) * 1.4;
        const baseY = topY + (botY - topY) * Math.pow(d, 1.06) + camTiltY * (d - 0.5);

        // Staggered intro unfolding: flat single horizon line opens up into the carved name massif
        const openAlpha = shouldReduceMotion
          ? 1
          : unfold < 0.05
            ? s === isCenterSlice
              ? 1
              : 0
            : easeOutCubic(clamp01((unfold - Math.abs(d - 0.5) * 0.48) / 0.42));

        if (openAlpha <= 0.008) {
          hasPrev = false;
          continue;
        }

        // Compute row vertices left-to-right
        for (let j = 0; j < SEG_COUNT; j++) {
          const u = j / Math.max(1, SEG_COUNT - 1);
          const idx = rowOffset + j;
          const sx = startX + u * rowW;

          // Letters rise cleanly from left -> right during the intro unfold
          const letterStagger = u * 0.34 + 0.14;
          const riseP = shouldReduceMotion
            ? 1
            : easeOutCubic(clamp01((unfold - letterStagger) / (1 - letterStagger)));

          // Quiet breathing pulse along the living terrain
          const breathe = shouldReduceMotion
            ? 0
            : Math.sin(time * 0.72 + u * Math.PI * 2.4 - d * 3.0) * 0.018;

          const hVal = Math.max(-0.06, (curH[idx] + breathe) * riseP);
          const flatY = midBaselineY + (baseY - midBaselineY) * easeOutCubic(clamp01(unfold * 1.35));
          let sy = flatY - hVal * elevAmp;

          // Interactive cursor elevation ripple across the sculpted letters
          if (wakeActive > 0.01 && unfold > 0.45) {
            const dx = sx - pxCur;
            const dy = sy - pyCur;
            const dSq = dx * dx + dy * dy;
            if (dSq < wakeRadiusSq) {
              const dist = Math.sqrt(dSq);
              const w = 1 - dist / wakeRadius;
              const falloff = w * w * (3 - 2 * w);
              sy -= falloff * 18 * wakeActive;
            }
          }

          projX[j] = sx;
          projY[j] = sy;
        }

        // Local slope for crisp directional sunlit facet shading
        for (let j = 0; j < SEG_COUNT; j++) {
          const jL = j > 0 ? j - 1 : j;
          const jR = j < SEG_COUNT - 1 ? j + 1 : j;
          segSlope[j] = (projY[jR] - projY[jL]) / Math.max(1, projX[jR] - projX[jL]);
        }

        // 1. Back-to-front hidden-line occlusion via destination-out (preserves seamless diagonal light sweep!)
        if (s > 0 && unfold > 0.05) {
          ctx.save();
          ctx.globalCompositeOperation = "destination-out";
          ctx.fillStyle = `rgba(0, 0, 0, ${clamp01(openAlpha * 1.35).toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(projX[0] - 8, projY[0]);
          for (let j = 1; j < SEG_COUNT - 1; j++) {
            const midX = (projX[j] + projX[j + 1]) * 0.5;
            const midY = (projY[j] + projY[j + 1]) * 0.5;
            ctx.quadraticCurveTo(projX[j], projY[j], midX, midY);
          }
          ctx.lineTo(projX[SEG_COUNT - 1] + 8, projY[SEG_COUNT - 1]);
          ctx.lineTo(projX[SEG_COUNT - 1] + 8, height + 8);
          ctx.lineTo(projX[0] - 8, height + 8);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // 2. Delicate vertical woodcut striations strictly on the steep letter walls (reference-image craft!)
        if (hasPrev && unfold > 0.35 && frameFade > 0.05 && activeMode !== 2) {
          const hatchStep = isMobile ? 3 : 2;
          ctx.beginPath();
          ctx.lineWidth = 0.45;
          let drewHatch = false;
          for (let j = 2; j < SEG_COUNT - 2; j += hatchStep) {
            const idx = rowOffset + j;
            const m = terrain.mask[idx];
            if (m < 0.28) continue;
            const span = projY[j] - prevY[j];
            if (span < 0.8 || span > 34) continue;
            ctx.moveTo(prevX[j], prevY[j]);
            ctx.lineTo(projX[j], projY[j]);
            drewHatch = true;
          }
          if (drewHatch) {
            const hAlpha = (0.20 + shock * 0.1) * openAlpha * frameFade * clamp01((unfold - 0.35) / 0.45);
            ctx.strokeStyle = `rgba(${rgbR}, ${rgbG}, ${rgbB}, ${Math.min(0.42, hAlpha).toFixed(3)})`;
            ctx.stroke();
          }
        }

        // 3. Primary contour line: luminous chalk crests where the name rises, quiet delicate hairlines in the void
        const grad = ctx.createLinearGradient(projX[0], 0, projX[SEG_COUNT - 1], 0);
        const avgRowMask = computeRowPeakAlpha(terrain.mask, rowOffset, SEG_COUNT);
        const isFirstIntro = unfold < 0.05 && s === isCenterSlice;

        for (let k = 0; k <= GRADIENT_STOPS; k++) {
          const frac = k / GRADIENT_STOPS;
          const jMid = Math.min(SEG_COUNT - 1, Math.round(frac * (SEG_COUNT - 1)));
          // Take local max mask across small window so thin letter strokes stay bright and continuous
          let localMask = 0;
          let localH = 0;
          const win = 3;
          for (let o = -win; o <= win; o++) {
            const jS = Math.min(SEG_COUNT - 1, Math.max(0, jMid + o));
            const idxS = rowOffset + jS;
            if (terrain.mask[idxS] > localMask) localMask = terrain.mask[idxS];
            if (curH[idxS] > localH) localH = curH[idxS];
          }
          const edgeFade = smoothstep(frac / 0.06) * smoothstep((1 - frac) / 0.06);
          const slopeLit = clamp01(0.48 + Math.max(-0.25, Math.min(0.45, segSlope[jMid] * 0.6)));

          // Clear figure-ground tension: quiet valley lines (0.10–0.16) vs blazing white letter ridges (0.85–0.98)
          const valleyAlpha = 0.09 + d * 0.07;
          const letterAlpha = localMask * 0.72 + localH * 0.28 + slopeLit * 0.14;
          const rawAlpha = isFirstIntro
            ? 0.58 * edgeFade
            : Math.min(0.98, (valleyAlpha + letterAlpha * 0.76 + shock * 0.12) * edgeFade);

          grad.addColorStop(
            frac,
            `rgba(${rgbR}, ${rgbG}, ${rgbB}, ${(rawAlpha * openAlpha * frameFade).toFixed(3)})`
          );
        }

        ctx.beginPath();
        ctx.moveTo(projX[0], projY[0]);
        for (let j = 1; j < SEG_COUNT - 1; j++) {
          const midX = (projX[j] + projX[j + 1]) * 0.5;
          const midY = (projY[j] + projY[j + 1]) * 0.5;
          ctx.quadraticCurveTo(projX[j], projY[j], midX, midY);
        }
        ctx.lineTo(projX[SEG_COUNT - 1], projY[SEG_COUNT - 1]);

        ctx.lineWidth = (0.58 + avgRowMask * 0.65 + (d > 0.78 ? 0.18 : 0) + sp * 0.22) * (isMobile ? 0.92 : 1);
        ctx.strokeStyle = grad;
        ctx.stroke();

        // Extra crisp razor rim pass strictly over the letter crest segments so "Razan Azizieh" reads instantly
        if (unfold > 0.22 && avgRowMask > 0.08 && frameFade > 0.05) {
          ctx.beginPath();
          let drawing = false;
          for (let j = 1; j < SEG_COUNT - 1; j++) {
            const m = terrain.mask[rowOffset + j];
            if (m > 0.22) {
              if (!drawing) {
                ctx.moveTo(projX[j - 1], projY[j - 1]);
                drawing = true;
              }
              const midX = (projX[j] + projX[j + 1]) * 0.5;
              const midY = (projY[j] + projY[j + 1]) * 0.5;
              ctx.quadraticCurveTo(projX[j], projY[j], midX, midY);
            } else {
              drawing = false;
            }
          }
          const crestFade = clamp01((unfold - 0.22) / 0.45) * openAlpha * frameFade;
          ctx.lineWidth = isMobile ? 1.15 : 1.32;
          ctx.strokeStyle = `rgba(${rgbR}, ${rgbG}, ${rgbB}, ${Math.min(0.98, 0.92 * crestFade).toFixed(3)})`;
          ctx.stroke();
        }

        prevX.set(projX);
        prevY.set(projY);
        hasPrev = true;
      }
    };

    const tick = (now: number) => {
      if (shouldReduceMotion || !isInView || !isTabVisible) {
        rafId = null;
        return;
      }

      const mobileNow = touchQuery.matches || width < 768;
      if (mobileNow && now - lastDrawTime < MOBILE_FRAME_MS) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min((now - lastTick) / 1000, 0.034);
      lastTick = now;
      lastDrawTime = now;
      time += dt;

      const alpha = 1 - Math.pow(1 - POINTER_LERP, dt * 60);
      pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * alpha;
      pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * alpha;
      pointerSmooth.nx += (pointerTarget.nx - pointerSmooth.nx) * alpha;
      pointerSmooth.ny += (pointerTarget.ny - pointerSmooth.ny) * alpha;
      pointerSmooth.active += (pointerTarget.active - pointerSmooth.active) * alpha;

      drawFrame(now, dt);
      rafId = requestAnimationFrame(tick);
    };

    const ensureLoop = () => {
      if (shouldReduceMotion) return;
      if (isInView && isTabVisible && rafId === null) {
        lastTick = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (touchQuery.matches || width < 768) return;
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      pointerTarget.x = px;
      pointerTarget.y = py;
      pointerTarget.nx = clamp01(px / Math.max(1, width)) * 2 - 1;
      pointerTarget.ny = clamp01(py / Math.max(1, height)) * 2 - 1;
      pointerTarget.active = 1;
    };

    const handlePointerLeave = () => {
      pointerTarget.active = 0;
      pointerTarget.nx = 0;
      pointerTarget.ny = 0;
    };

    const handleVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible) ensureLoop();
      else stopLoop();
    };

    const handleResize = () => {
      resize();
      if (shouldReduceMotion) drawFrame(performance.now(), 0.016);
    };

    resize();
    drawFrame(performance.now(), 0.016);

    // Re-bake the sculpted name heightfield once Inter Tight Variable & Instrument Serif finish loading
    let fontsCancelled = false;
    if (document.fonts && typeof document.fonts.ready !== "undefined") {
      Promise.allSettled([
        document.fonts.load('700 1em "Inter Tight Variable"'),
        document.fonts.load('italic 400 1em "Instrument Serif"'),
        document.fonts.ready,
      ]).then(() => {
        if (fontsCancelled) return;
        rebakeIfNeeded(height > width * 1.05);
        if (shouldReduceMotion) drawFrame(performance.now(), 0.016);
      });
    }

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && canvas.parentElement) {
      ro = new ResizeObserver(handleResize);
      ro.observe(canvas.parentElement);
    }
    window.addEventListener("resize", handleResize, { passive: true });

    let io: IntersectionObserver | null = null;
    if (!shouldReduceMotion && typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          isInView = Boolean(entries[0]?.isIntersecting);
          if (isInView) ensureLoop();
          else stopLoop();
        },
        { threshold: 0 }
      );
      io.observe(canvas.parentElement || canvas);
    }

    if (!shouldReduceMotion) {
      window.addEventListener("pointermove", handlePointerMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", handlePointerLeave);
      document.addEventListener("visibilitychange", handleVisibilityChange);
      ensureLoop();
    }

    return () => {
      fontsCancelled = true;
      triggerShockRef.current = null;
      stopLoop();
      ro?.disconnect();
      io?.disconnect();
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", handlePointerMove);
      document.documentElement.removeEventListener("pointerleave", handlePointerLeave);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [shouldReduceMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 w-full h-full z-0"
    />
  );
}

function computeRowPeakAlpha(mask: Float32Array, rowOffset: number, segCount: number): number {
  let maxVal = 0;
  for (let j = 0; j < segCount; j += 2) {
    const v = mask[rowOffset + j];
    if (v > maxVal) maxVal = v;
  }
  return maxVal;
}

export default HeroMathCanvas;
