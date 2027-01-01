/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from "react";
import { useReducedMotion } from "../hooks/useReducedMotion";

export type HeroWaveMode = "performance" | "creative" | "reliable";

interface WavePreset {
  timeSpeed: number;
  amp1: number;
  amp2: number;
  amp3: number;
  freq1: number;
  freq2: number;
  freq3: number;
  alpha: number;
}

interface ObstacleRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  cx: number;
  cy: number;
  halfW: number;
  halfH: number;
  mode: string | null;
}

interface RippleState {
  active: boolean;
  ox: number;
  oy: number;
  startTime: number;
  maxRadius: number;
  fromPreset: WavePreset;
  toPreset: WavePreset;
  fromTimeSpeed: number;
}

interface TangledSeed {
  phase1: number;
  phase2: number;
  phase3: number;
  freq1: number;
  freq2: number;
  freq3: number;
  dir: number;
  scale1: number;
  scale2: number;
  scale3: number;
}

const WAVE_PRESETS: Record<HeroWaveMode, WavePreset> = {
  // Fast, tight ripples: speed 5, amplitude 4px, frequency 0.05, 20% opacity
  performance: {
    timeSpeed: 5,
    amp1: 2.8,
    amp2: 1.2,
    amp3: 0,
    freq1: 0.05,
    freq2: 0.062,
    freq3: 0,
    alpha: 0.2,
  },
  // Large crossing swirls: speed 1, amplitude 60px, three overlapping frequencies, 16% opacity
  creative: {
    timeSpeed: 1,
    amp1: 26,
    amp2: 20,
    amp3: 14,
    freq1: 0.0031,
    freq2: 0.0059,
    freq3: 0.0103,
    alpha: 0.16,
  },
  // Perfectly straight, evenly spaced lines: amplitude 0, 30% opacity
  reliable: {
    timeSpeed: 0,
    amp1: 0,
    amp2: 0,
    amp3: 0,
    freq1: 0.0028,
    freq2: 0.0056,
    freq3: 0.009,
    alpha: 0.3,
  },
};

const DESKTOP_LINES = 48;
const MOBILE_LINES = 32;

const LIGHT_RADIUS = 220;
const INNER_LIGHT_RADIUS = 135;
const BASE_WIDTH = 1;
const OUTER_LIT_WIDTH = 1.28;
const LIT_WIDTH = 1.6;
const LIT_OPACITY = 0.85;
const TEXT_MAX_OPACITY = 0.4;
const BUMP_STRENGTH = 60;
const POINTER_LERP = 0.08;

const OBSTACLE_MAX_PUSH = 24;
const OBSTACLE_PAD_X = 28;
const OBSTACLE_PAD_Y = 22;
const TEXT_CAP_PAD_X = 6;
const TEXT_CAP_PAD_Y = 4;

const RIPPLE_DURATION = 1.2;
const RIPPLE_BLEND_DURATION = 0.8;
const RIPPLE_STRENGTH = 30;
const RIPPLE_HALF_BAND = 78;
const STATE_SOFT_BAND = 120;

const INTRO_DURATION = 2.2;
const INTRO_TANGLE_AMP = 90;

const MOBILE_FRAME_MS = 1000 / 30;
const MAX_DPR = 2;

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

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

// Deterministic seeded PRNG for consistent organic tangled intro phases
function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildTangledSeeds(count: number): TangledSeed[] {
  const rand = createSeededRandom(20261225);
  const seeds: TangledSeed[] = [];
  for (let i = 0; i < count; i++) {
    seeds.push({
      phase1: rand() * Math.PI * 2,
      phase2: rand() * Math.PI * 2,
      phase3: rand() * Math.PI * 2,
      freq1: 0.0028 + rand() * 0.0036,
      freq2: 0.0058 + rand() * 0.0055,
      freq3: 0.011 + rand() * 0.0085,
      dir: rand() > 0.5 ? 1 : -1,
      scale1: 0.42 + rand() * 0.16,
      scale2: 0.28 + rand() * 0.14,
      scale3: 0.16 + rand() * 0.12,
    });
  }
  return seeds;
}

const TANGLED_SEEDS = buildTangledSeeds(DESKTOP_LINES);

function measureOffsetRect(
  el: HTMLElement,
  ancestor: HTMLElement
): { left: number; top: number; right: number; bottom: number } {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = el;
  while (node && node !== ancestor) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  if (node !== ancestor) {
    const aRect = ancestor.getBoundingClientRect();
    const eRect = el.getBoundingClientRect();
    return {
      left: eRect.left - aRect.left,
      top: eRect.top - aRect.top,
      right: eRect.right - aRect.left,
      bottom: eRect.bottom - aRect.top,
    };
  }
  return {
    left: x,
    top: y,
    right: x + el.offsetWidth,
    bottom: y + el.offsetHeight,
  };
}

function evalWaveDisplacement(
  px: number,
  t: number,
  lineIdx: number,
  preset: WavePreset
): number {
  if (preset.amp1 <= 0.001 && preset.amp2 <= 0.001 && preset.amp3 <= 0.001) {
    return 0;
  }

  const lineScale = 0.86 + (lineIdx % 5) * 0.07;
  const dir = lineIdx % 2 === 0 ? 1 : -1;
  const freqScale1 = 0.92 + (lineIdx % 4) * 0.055;
  const freqScale2 = 1.07 - (lineIdx % 3) * 0.075;
  const freqScale3 = 0.88 + ((lineIdx * 7) % 5) * 0.08;
  const phase1 = lineIdx * 0.37;
  const phase2 = lineIdx * 0.71;
  const phase3 = lineIdx * 1.19;

  let y =
    Math.sin(px * preset.freq1 * freqScale1 + t + phase1) *
      preset.amp1 *
      lineScale +
    Math.sin(px * preset.freq2 * freqScale2 - t * 0.74 * dir + phase2) *
      preset.amp2 *
      lineScale;

  if (preset.amp3 > 0.001) {
    y +=
      Math.cos(
        px * preset.freq3 * freqScale3 +
          t * 0.58 * dir +
          phase3 +
          Math.sin(lineIdx * 0.52) * 1.8
      ) *
      preset.amp3 *
      (0.75 + ((lineIdx * 3) % 5) * 0.12) *
      dir;
  }

  return y;
}

/**
 * Appends a C1-smooth quadratic midpoint curve through (xs, ys)[startIdx..endIdx]
 * to eliminate sawtooth stepping on tight ripples and fast bends.
 */
function appendSmoothCurve(
  targetCtx: CanvasRenderingContext2D,
  xs: Float32Array,
  ys: Float32Array,
  startIdx: number,
  endIdx: number
): void {
  const len = endIdx - startIdx + 1;
  if (len < 2) return;
  targetCtx.moveTo(xs[startIdx], ys[startIdx]);
  if (len === 2) {
    targetCtx.lineTo(xs[endIdx], ys[endIdx]);
    return;
  }
  for (let j = startIdx + 1; j < endIdx; j++) {
    const midX = (xs[j] + xs[j + 1]) * 0.5;
    const midY = (ys[j] + ys[j + 1]) * 0.5;
    targetCtx.quadraticCurveTo(xs[j], ys[j], midX, midY);
  }
  targetCtx.lineTo(xs[endIdx], ys[endIdx]);
}

export interface HeroCanvasProps {
  mode?: HeroWaveMode;
  introActive?: boolean;
  obstacleContainerRef?: React.RefObject<HTMLElement | null>;
}

/**
 * Reactive Canvas 2D wave field behind the Hero headline.
 * - Uses batched quadratic midpoint curves + single-pass offscreen radial light
 *   so 48 desktop / 32 mobile lines render smoothly with zero gradient allocation stutter.
 * - Pointer light rises smoothly to 85% opacity and 1.6px width within 220px and pushes lines up to 60px.
 * - Desktop headline words deflect lines up to 24px and cap overlapping line opacity at 40%.
 * - Emits a 1.2s expanding ripple ring (up to 30px) on every word change, blending states over 0.8s behind the ring.
 * - Opens with a 2.2s untangle from 90px random-phase curves synced with the splash hand-off.
 */
export function HeroCanvas({
  mode = "performance",
  introActive = false,
  obstacleContainerRef,
}: HeroCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef<HeroWaveMode>(mode);
  const introActiveRef = useRef<boolean>(introActive);
  const obstacleContainerPropRef = useRef(obstacleContainerRef);
  const onModeChangeRef = useRef<((next: HeroWaveMode) => void) | null>(null);
  const onIntroStartRef = useRef<(() => void) | null>(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    obstacleContainerPropRef.current = obstacleContainerRef;
  }, [obstacleContainerRef]);

  useEffect(() => {
    if (modeRef.current !== mode) {
      modeRef.current = mode;
      onModeChangeRef.current?.(mode);
    }
  }, [mode]);

  useEffect(() => {
    if (introActive && !introActiveRef.current) {
      introActiveRef.current = true;
      onIntroStartRef.current?.();
    } else {
      introActiveRef.current = introActive;
    }
  }, [introActive]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Offscreen layer for the pointer light so text readability capping uses 1 fast clip
    const lightCanvas = document.createElement("canvas");
    const lightCtx = lightCanvas.getContext("2d");

    const touchQuery = window.matchMedia("(hover: none), (pointer: coarse)");
    const isMobileViewport = () =>
      touchQuery.matches || window.innerWidth < 768;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId: number | null = null;
    let lastDrawTime = 0;
    let isInView = true;
    let isTabVisible = !document.hidden;
    let lastTick = performance.now();

    let phaseTime = 0;
    let driftTime = 0;
    let currentTimeSpeed =
      WAVE_PRESETS[shouldReduceMotion ? "reliable" : modeRef.current].timeSpeed;

    // Intro untangle state (2.2s after splash hand-off)
    let introStarted = introActiveRef.current;
    let introStartTime = introStarted ? performance.now() : -1;
    let introComplete = shouldReduceMotion;

    // Active preset snapshot + transition ripple
    let settledPreset: WavePreset = {
      ...WAVE_PRESETS[shouldReduceMotion ? "reliable" : modeRef.current],
    };

    const ripple: RippleState = {
      active: false,
      ox: 0,
      oy: 0,
      startTime: 0,
      maxRadius: 1,
      fromPreset: { ...settledPreset },
      toPreset: { ...settledPreset },
      fromTimeSpeed: settledPreset.timeSpeed,
    };

    // Measured headline word obstacle rects (canvas-local)
    let obstacles: ObstacleRect[] = [];

    // Preallocated point buffers per line (reused across frames, zero GC)
    let bufCapacity = 0;
    let pxBuf = new Float32Array(0);
    let pyBuf = new Float32Array(0);

    // Preallocated 2D slice storage for the batched pointer light pass
    let storedLineCount = 0;
    let storedPointCount = 0;
    let litXs = new Float32Array(0);
    let litYs = new Float32Array(0);
    let litStarts = new Int32Array(DESKTOP_LINES);
    let litEnds = new Int32Array(DESKTOP_LINES);
    let litFlags = new Uint8Array(DESKTOP_LINES);

    const ensureBuffers = (pointCount: number, lineCount: number) => {
      if (pointCount > bufCapacity) {
        bufCapacity = pointCount + 16;
        pxBuf = new Float32Array(bufCapacity);
        pyBuf = new Float32Array(bufCapacity);
      }
      const total = lineCount * bufCapacity;
      if (total > litXs.length) {
        litXs = new Float32Array(total);
        litYs = new Float32Array(total);
      }
    };

    // Pointer light & displacement state (smoothly lerped)
    const pointerTarget = { x: -9999, y: -9999, active: 0 };
    const pointerSmooth = { x: 0, y: 0, active: 0 };

    const measureObstacles = () => {
      const card = canvas.parentElement;
      const container = obstacleContainerPropRef.current?.current;
      if (!card || !container || isMobileViewport()) {
        obstacles = [];
        return;
      }

      const nodes = container.querySelectorAll<HTMLElement>(
        "[data-obstacle-word]"
      );
      const next: ObstacleRect[] = [];
      nodes.forEach((el) => {
        const r = measureOffsetRect(el, card);
        if (r.right - r.left <= 0 || r.bottom - r.top <= 0) return;
        next.push({
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
          cx: (r.left + r.right) * 0.5,
          cy: (r.top + r.bottom) * 0.5,
          halfW: (r.right - r.left) * 0.5,
          halfH: (r.bottom - r.top) * 0.5,
          mode: el.getAttribute("data-wave-word"),
        });
      });
      obstacles = next;
    };

    const emitRipple = (nextMode: HeroWaveMode) => {
      if (shouldReduceMotion) return;
      const now = performance.now();
      const targetPreset = WAVE_PRESETS[nextMode];

      let fromSnapshot: WavePreset;
      if (ripple.active) {
        const elapsed = (now - ripple.startTime) / 1000;
        const mix = easeOutCubic(elapsed / RIPPLE_BLEND_DURATION);
        fromSnapshot = {
          timeSpeed: lerp(ripple.fromPreset.timeSpeed, ripple.toPreset.timeSpeed, mix),
          amp1: lerp(ripple.fromPreset.amp1, ripple.toPreset.amp1, mix),
          amp2: lerp(ripple.fromPreset.amp2, ripple.toPreset.amp2, mix),
          amp3: lerp(ripple.fromPreset.amp3, ripple.toPreset.amp3, mix),
          freq1: lerp(ripple.fromPreset.freq1, ripple.toPreset.freq1, mix),
          freq2: lerp(ripple.fromPreset.freq2, ripple.toPreset.freq2, mix),
          freq3: lerp(ripple.fromPreset.freq3, ripple.toPreset.freq3, mix),
          alpha: lerp(ripple.fromPreset.alpha, ripple.toPreset.alpha, mix),
        };
      } else {
        fromSnapshot = { ...settledPreset };
      }

      let ox = width * 0.5;
      let oy = height * 0.48;
      const match = obstacles.find((o) => o.mode === nextMode);
      if (match) {
        ox = match.cx;
        oy = match.cy;
      } else if (obstacleContainerPropRef.current?.current && canvas.parentElement) {
        const wordEl = obstacleContainerPropRef.current.current.querySelector<HTMLElement>(
          `[data-wave-word="${nextMode}"]`
        );
        if (wordEl) {
          const r = measureOffsetRect(wordEl, canvas.parentElement);
          ox = (r.left + r.right) * 0.5;
          oy = (r.top + r.bottom) * 0.5;
        }
      }

      const maxDx = Math.max(ox, width - ox);
      const maxDy = Math.max(oy, height - oy);

      ripple.active = true;
      ripple.ox = ox;
      ripple.oy = oy;
      ripple.startTime = now;
      ripple.maxRadius = Math.hypot(maxDx, maxDy) * 1.06;
      ripple.fromPreset = fromSnapshot;
      ripple.toPreset = { ...targetPreset };
      ripple.fromTimeSpeed = fromSnapshot.timeSpeed;
    };

    const startIntro = () => {
      if (shouldReduceMotion || introStarted) return;
      introStarted = true;
      introStartTime = performance.now();
      measureObstacles();
    };

    onModeChangeRef.current = emitRipple;
    onIntroStartRef.current = startIntro;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

      const cw = Math.round(width * dpr);
      const ch = Math.round(height * dpr);

      canvas.width = cw;
      canvas.height = ch;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      if (lightCtx) {
        lightCanvas.width = cw;
        lightCanvas.height = ch;
        lightCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        lightCtx.lineJoin = "round";
        lightCtx.lineCap = "round";
      }

      if (pointerSmooth.x === 0 && pointerSmooth.y === 0) {
        pointerSmooth.x = width * 0.5;
        pointerSmooth.y = height * 0.45;
      }

      measureObstacles();
    };

    const drawFrame = (now: number) => {
      ctx.clearRect(0, 0, width, height);

      const mobile = isMobileViewport();
      const lineCount = mobile ? MOBILE_LINES : DESKTOP_LINES;
      const stepX = mobile ? 7 : 5;
      const useObstacles = !mobile && !shouldReduceMotion && obstacles.length > 0;

      const sampleCount = Math.ceil(width / stepX) + 1;
      ensureBuffers(sampleCount, lineCount);
      storedLineCount = lineCount;

      const topPad = height * 0.035;
      const bottomPad = height * 0.035;
      const usableH = Math.max(1, height - topPad - bottomPad);
      const spacing = usableH / Math.max(1, lineCount - 1);

      // Intro untangle progress (1.0 -> 0.0 over 2.2s after splash hand-off)
      let tangleWeight = 0;
      if (!introComplete) {
        if (!introStarted || introStartTime < 0) {
          tangleWeight = 1;
        } else {
          const introElapsed = (now - introStartTime) / 1000;
          const p = clamp01(introElapsed / INTRO_DURATION);
          tangleWeight = 1 - easeOutCubic(p);
          if (p >= 1) {
            introComplete = true;
            tangleWeight = 0;
          }
        }
      }

      // Active ripple ring + 0.8s state blend parameters
      let rippleProgress = 0;
      let rippleRadius = 0;
      let rippleAmp = 0;
      let blendGlobal = 1;
      let stateBlendActive = false;

      if (ripple.active) {
        const elapsed = (now - ripple.startTime) / 1000;
        if (elapsed >= RIPPLE_DURATION) {
          ripple.active = false;
          settledPreset = { ...ripple.toPreset };
          currentTimeSpeed = settledPreset.timeSpeed;
        } else {
          rippleProgress = elapsed / RIPPLE_DURATION;
          rippleRadius = ripple.maxRadius * easeOutCubic(rippleProgress);
          const fadeIn = smoothstep(rippleProgress / 0.08);
          const fadeOut = 1 - rippleProgress;
          rippleAmp = RIPPLE_STRENGTH * fadeIn * fadeOut * fadeOut;

          blendGlobal = easeOutCubic(elapsed / RIPPLE_BLEND_DURATION);
          stateBlendActive = elapsed < RIPPLE_BLEND_DURATION;
          currentTimeSpeed = lerp(
            ripple.fromTimeSpeed,
            ripple.toPreset.timeSpeed,
            blendGlobal
          );
        }
      } else {
        currentTimeSpeed = settledPreset.timeSpeed;
      }

      const lightActive = shouldReduceMotion ? 0 : pointerSmooth.active;
      const drawLight = lightActive > 0.01 && lightCtx !== null;
      const bx = pointerSmooth.x;
      const by = pointerSmooth.y;
      const lightRadiusSq = LIGHT_RADIUS * LIGHT_RADIUS;

      const baseOpacityFallback = stateBlendActive
        ? lerp(ripple.fromPreset.alpha, ripple.toPreset.alpha, blendGlobal)
        : settledPreset.alpha;

      // In steady state, batch ALL base lines into 1 single ctx.stroke() call
      if (!stateBlendActive) {
        ctx.beginPath();
      }

      for (let i = 0; i < lineCount; i++) {
        const baseY = topPad + i * spacing;
        const seed = TANGLED_SEEDS[i % TANGLED_SEEDS.length];
        litFlags[i] = 0;

        let count = 0;
        for (let x = 0; x < width + stepX; x += stepX) {
          const px = x > width ? width : x;
          let y = baseY;

          if (!shouldReduceMotion) {
            if (stateBlendActive) {
              const dxR = px - ripple.ox;
              const dyR = baseY - ripple.oy;
              const distR = Math.sqrt(dxR * dxR + dyR * dyR);
              const localMix = smoothstep(
                (rippleRadius - distR + STATE_SOFT_BAND * 0.5) / STATE_SOFT_BAND
              );
              const waveFrom = evalWaveDisplacement(px, phaseTime, i, ripple.fromPreset);
              const waveTo = evalWaveDisplacement(px, phaseTime, i, ripple.toPreset);
              y += lerp(waveFrom, waveTo, Math.max(localMix, blendGlobal * 0.55));
            } else {
              y += evalWaveDisplacement(px, phaseTime, i, settledPreset);
            }

            if (tangleWeight > 0.002) {
              const tangleY =
                Math.sin(px * seed.freq1 + seed.phase1 + driftTime * 0.65 * seed.dir) *
                  (INTRO_TANGLE_AMP * seed.scale1) +
                Math.sin(px * seed.freq2 + seed.phase2 - driftTime * 0.48 * seed.dir) *
                  (INTRO_TANGLE_AMP * seed.scale2) +
                Math.cos(px * seed.freq3 + seed.phase3 + driftTime * 0.35) *
                  (INTRO_TANGLE_AMP * seed.scale3);
              y = lerp(y, baseY + tangleY, tangleWeight);
            }

            if (ripple.active && rippleAmp > 0.05) {
              const dxR = px - ripple.ox;
              const dyR = baseY - ripple.oy;
              const distR = Math.sqrt(dxR * dxR + dyR * dyR);
              const bandDelta = Math.abs(distR - rippleRadius);
              if (bandDelta < RIPPLE_HALF_BAND) {
                const u = 1 - bandDelta / RIPPLE_HALF_BAND;
                const bell = u * u * (3 - 2 * u);
                const pushDir =
                  distR < 1 ? (i % 2 === 0 ? -1 : 1) : Math.tanh(dyR / 44);
                y += pushDir * bell * rippleAmp;
              }
            }

            if (useObstacles) {
              let obstaclePush = 0;
              for (let k = 0; k < obstacles.length; k++) {
                const o = obstacles[k];
                const leftPad = o.left - OBSTACLE_PAD_X;
                const rightPad = o.right + OBSTACLE_PAD_X;
                if (px < leftPad || px > rightPad) continue;

                const dyO = baseY - o.cy;
                const maxV = o.halfH + OBSTACLE_PAD_Y;
                if (Math.abs(dyO) >= maxV) continue;

                let hx = 1;
                if (px < o.left) {
                  hx = smoothstep((px - leftPad) / OBSTACLE_PAD_X);
                } else if (px > o.right) {
                  hx = smoothstep((rightPad - px) / OBSTACLE_PAD_X);
                }

                const vNorm = 1 - Math.abs(dyO) / maxV;
                const hy = vNorm * vNorm * (3 - 2 * vNorm);
                const sign = dyO === 0 ? (i % 2 === 0 ? -1 : 1) : Math.tanh(dyO / 20);
                const push = sign * hx * hy * OBSTACLE_MAX_PUSH;
                if (Math.abs(push) > Math.abs(obstaclePush)) {
                  obstaclePush = push;
                }
              }
              y += obstaclePush;
            }

            if (lightActive > 0.005) {
              const dx = px - bx;
              const dy = baseY - by;
              const distSq = dx * dx + dy * dy;
              if (distSq < lightRadiusSq) {
                const dist = Math.sqrt(distSq);
                const u = 1 - dist / LIGHT_RADIUS;
                const falloff = u * u * (3 - 2 * u);
                const pushDir = dy === 0 ? 1 : Math.tanh(dy / 38);
                y += pushDir * falloff * BUMP_STRENGTH * lightActive;
              }
            }
          }

          pxBuf[count] = px;
          pyBuf[count] = y;
          count++;
          if (px >= width) break;
        }
        storedPointCount = count;

        // Draw smooth quadratic curve for base layer
        if (stateBlendActive) {
          const lineDist = Math.abs(baseY - ripple.oy);
          const lineMix = clamp01(
            smoothstep((rippleRadius - lineDist + STATE_SOFT_BAND * 0.5) / STATE_SOFT_BAND) *
              0.65 +
              blendGlobal * 0.35
          );
          const lineBaseAlpha = lerp(ripple.fromPreset.alpha, ripple.toPreset.alpha, lineMix);
          ctx.beginPath();
          appendSmoothCurve(ctx, pxBuf, pyBuf, 0, count - 1);
          ctx.lineWidth = BASE_WIDTH;
          ctx.strokeStyle = `rgba(245, 244, 240, ${lineBaseAlpha.toFixed(3)})`;
          ctx.stroke();
        } else {
          appendSmoothCurve(ctx, pxBuf, pyBuf, 0, count - 1);
        }

        // Save slice indices for the batched single-gradient pointer light pass
        if (drawLight) {
          const dyLine = Math.abs(baseY - by);
          if (dyLine < LIGHT_RADIUS) {
            const halfW = Math.sqrt(lightRadiusSq - dyLine * dyLine) + stepX;
            const sIdx = Math.max(0, Math.floor((bx - halfW) / stepX));
            const eIdx = Math.min(count - 1, Math.ceil((bx + halfW) / stepX));
            if (eIdx > sIdx) {
              const baseOffset = i * bufCapacity;
              for (let j = sIdx; j <= eIdx; j++) {
                litXs[baseOffset + j] = pxBuf[j];
                litYs[baseOffset + j] = pyBuf[j];
              }
              litStarts[i] = sIdx;
              litEnds[i] = eIdx;
              litFlags[i] = 1;
            }
          }
        }
      }

      if (!stateBlendActive) {
        ctx.lineWidth = BASE_WIDTH;
        ctx.strokeStyle = `rgba(245, 244, 240, ${baseOpacityFallback.toFixed(3)})`;
        ctx.stroke();
      }

      // Batched offscreen pointer light pass (2 radial stroke calls + 1 clip cap + 1 drawImage)
      if (drawLight && lightCtx && storedPointCount > 1) {
        lightCtx.clearRect(0, 0, width, height);

        const peakOverlay = Math.min(
          1,
          Math.max(
            0,
            (LIT_OPACITY - baseOpacityFallback) /
              Math.max(0.01, 1 - baseOpacityFallback)
          ) * lightActive
        );
        const outerPeak = peakOverlay * 0.42;
        const innerPeak =
          (peakOverlay - outerPeak) / Math.max(0.01, 1 - outerPeak);

        // Outer soft 220px aura (1.28px width)
        const gradOuter = lightCtx.createRadialGradient(bx, by, 0, bx, by, LIGHT_RADIUS);
        gradOuter.addColorStop(0, `rgba(245, 244, 240, ${outerPeak.toFixed(3)})`);
        gradOuter.addColorStop(0.4, `rgba(245, 244, 240, ${(outerPeak * 0.65).toFixed(3)})`);
        gradOuter.addColorStop(0.75, `rgba(245, 244, 240, ${(outerPeak * 0.2).toFixed(3)})`);
        gradOuter.addColorStop(1, "rgba(245, 244, 240, 0)");

        lightCtx.beginPath();
        for (let i = 0; i < storedLineCount; i++) {
          if (!litFlags[i]) continue;
          const baseOffset = i * bufCapacity;
          appendSmoothCurve(
            lightCtx,
            litXs,
            litYs,
            baseOffset + litStarts[i],
            baseOffset + litEnds[i]
          );
        }
        lightCtx.lineWidth = OUTER_LIT_WIDTH;
        lightCtx.strokeStyle = gradOuter;
        lightCtx.stroke();

        // Inner bright core (1.6px width)
        const gradInner = lightCtx.createRadialGradient(
          bx,
          by,
          0,
          bx,
          by,
          INNER_LIGHT_RADIUS
        );
        gradInner.addColorStop(0, `rgba(245, 244, 240, ${innerPeak.toFixed(3)})`);
        gradInner.addColorStop(0.45, `rgba(245, 244, 240, ${(innerPeak * 0.52).toFixed(3)})`);
        gradInner.addColorStop(1, "rgba(245, 244, 240, 0)");
        lightCtx.lineWidth = LIT_WIDTH;
        lightCtx.strokeStyle = gradInner;
        lightCtx.stroke();

        // Enforce strict <= 40% combined line opacity behind desktop headline words
        if (useObstacles && peakOverlay > 0.01) {
          const maxOverlay = Math.max(
            0,
            (TEXT_MAX_OPACITY - baseOpacityFallback) /
              Math.max(0.01, 1 - baseOpacityFallback)
          );
          const eraseStrength = clamp01(1 - maxOverlay / peakOverlay);
          if (eraseStrength > 0.01) {
            lightCtx.save();
            lightCtx.beginPath();
            for (let k = 0; k < obstacles.length; k++) {
              const o = obstacles[k];
              lightCtx.rect(
                o.left - TEXT_CAP_PAD_X,
                o.top - TEXT_CAP_PAD_Y,
                o.right - o.left + TEXT_CAP_PAD_X * 2,
                o.bottom - o.top + TEXT_CAP_PAD_Y * 2
              );
            }
            lightCtx.clip();
            lightCtx.globalCompositeOperation = "destination-out";
            lightCtx.fillStyle = `rgba(0, 0, 0, ${eraseStrength.toFixed(3)})`;
            lightCtx.fillRect(0, 0, width, height);
            lightCtx.restore();
          }
        }

        ctx.drawImage(lightCanvas, 0, 0, width, height);
      }
    };

    const tick = (now: number) => {
      if (shouldReduceMotion || !isInView || !isTabVisible) {
        rafId = null;
        return;
      }

      const mobile = isMobileViewport();
      const minInterval = mobile ? MOBILE_FRAME_MS : 0;
      if (minInterval > 0 && now - lastDrawTime < minInterval) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min((now - lastTick) / 1000, 0.034);
      lastTick = now;
      lastDrawTime = now;

      phaseTime += dt * currentTimeSpeed;
      driftTime += dt;

      if (mobile) {
        pointerTarget.x = width * (0.5 + 0.34 * Math.sin(driftTime * 0.28));
        pointerTarget.y =
          height * (0.44 + 0.22 * Math.sin(driftTime * 0.19 + 1.1));
        pointerTarget.active = 0.55;
      }

      // Frame-rate normalized lerp (~0.08 at 60fps for responsive spring-back)
      const pointerAlpha = 1 - Math.pow(1 - POINTER_LERP, dt * 60);
      pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * pointerAlpha;
      pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * pointerAlpha;
      pointerSmooth.active +=
        (pointerTarget.active - pointerSmooth.active) * pointerAlpha;

      drawFrame(now);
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
      if (isMobileViewport()) return;
      const rect = canvas.getBoundingClientRect();
      pointerTarget.x = e.clientX - rect.left;
      pointerTarget.y = e.clientY - rect.top;
      pointerTarget.active = 1;
    };

    const handlePointerLeave = () => {
      if (isMobileViewport()) return;
      pointerTarget.active = 0;
    };

    const handleVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible) {
        ensureLoop();
      } else {
        stopLoop();
      }
    };

    const handleResize = () => {
      resize();
      if (shouldReduceMotion) {
        drawFrame(performance.now());
      }
    };

    resize();
    drawFrame(performance.now());

    let fontsCancelled = false;
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!fontsCancelled) {
          measureObstacles();
        }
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
          const entry = entries[0];
          isInView = Boolean(entry?.isIntersecting);
          if (isInView) {
            ensureLoop();
          } else {
            stopLoop();
          }
        },
        { threshold: 0 }
      );
      io.observe(canvas.parentElement || canvas);
    }

    if (!shouldReduceMotion) {
      window.addEventListener("pointermove", handlePointerMove, {
        passive: true,
      });
      document.documentElement.addEventListener(
        "pointerleave",
        handlePointerLeave
      );
      document.addEventListener("visibilitychange", handleVisibilityChange);
      ensureLoop();
    }

    return () => {
      fontsCancelled = true;
      onModeChangeRef.current = null;
      onIntroStartRef.current = null;
      stopLoop();
      ro?.disconnect();
      io?.disconnect();
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", handlePointerMove);
      document.documentElement.removeEventListener(
        "pointerleave",
        handlePointerLeave
      );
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

export default HeroCanvas;
