/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from "react";
import { useReducedMotion } from "../hooks/useReducedMotion";

const LINE_SPACING = 6;
const BASE_AMPLITUDE = 9;
const LINE_WIDTH = 1.15;
const BUMP_RADIUS = 155;
const BUMP_STRENGTH = 34;
const LERP_FACTOR = 0.085;
const MOBILE_FRAME_MS = 1000 / 30;
const MAX_DPR = 2;
const FILL_COLOR = "#F5F4F0";
const LETTER_SPACING_EM = -0.028;

export interface HeroWordmarkCanvasProps {
  text: string;
  /** Scroll cover progress ref (0 = resting Hero, 1 = fully covered by Work) */
  coverRef: React.MutableRefObject<number>;
  /** Pause RAF loop once fully covered by #work */
  isCoveredRef: React.MutableRefObject<boolean>;
  /** Stack words on separate lines for commanding scale on narrow mobile portrait screens */
  stacked?: boolean;
}

/**
 * Opening twin of FooterWordmarkCanvas:
 * Full-width bold Inter Tight "RAZAN AZIZIEH" rendered with Canvas 2D flowing
 * horizontal lines clipped inside an offscreen text mask (`destination-in`).
 * - Alive at rest with gentle drifting contour lines echoing the Footer.
 * - Pointer parts the lines smoothly and brushes a restrained gallery fuchsia
 *   (#F23C8E) sheen directly inside the wake (never a full-screen wash).
 * - Scroll cover progress gently amplifies wave tension as Hero shrinks beneath Work.
 * - DPR capped at 2, 30fps on touch, pauses when covered/hidden, solid fill on reduced motion.
 */
export function HeroWordmarkCanvas({
  text,
  coverRef,
  isCoveredRef,
  stacked = false,
}: HeroWordmarkCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const maskCanvas = document.createElement("canvas");
    const maskCtx = maskCanvas.getContext("2d");
    if (!maskCtx) return;

    const touchQuery = window.matchMedia("(hover: none), (pointer: coarse)");
    const isTouchDevice = () => touchQuery.matches || window.innerWidth < 768;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId: number | null = null;
    let lastDrawTime = 0;
    let isTabVisible = !document.hidden;
    let time = 0;
    let lastTick = performance.now();
    let disposed = false;

    const pointerTarget = { x: -9999, y: -9999, active: 0 };
    const pointerSmooth = { x: 0, y: 0, active: 0 };

    const getSansFontFamily = (): string => {
      const raw = window
        .getComputedStyle(document.documentElement)
        .getPropertyValue("--font-sans")
        .trim();
      return raw || '"Inter Tight Variable", "Inter Tight", sans-serif';
    };

    const setFontWithTracking = (
      targetCtx: CanvasRenderingContext2D,
      fontSize: number,
      family: string
    ) => {
      targetCtx.font = `800 ${fontSize}px ${family}`;
      const anyCtx = targetCtx as CanvasRenderingContext2D & { letterSpacing?: string };
      if ("letterSpacing" in anyCtx) {
        anyCtx.letterSpacing = `${(fontSize * LETTER_SPACING_EM).toFixed(2)}px`;
      }
    };

    const drawTextMask = (targetWidth: number) => {
      const family = getSansFontFamily();
      const lines = stacked ? text.split(/\s+/).filter(Boolean) : [text];
      const probeSize = 160;
      maskCtx.textBaseline = "alphabetic";
      maskCtx.textAlign = "center";
      setFontWithTracking(maskCtx, probeSize, family);

      let maxProbeW = 1;
      for (const line of lines) {
        const m = maskCtx.measureText(line);
        const bboxW =
          typeof m.actualBoundingBoxLeft === "number" &&
          typeof m.actualBoundingBoxRight === "number"
            ? m.actualBoundingBoxLeft + m.actualBoundingBoxRight
            : m.width;
        maxProbeW = Math.max(maxProbeW, m.width, bboxW);
      }

      const horizontalPad = Math.max(4, Math.round(targetWidth * (stacked ? 0.015 : 0.005)));
      const targetTextW = Math.max(10, targetWidth - horizontalPad);
      let fittedSize = Math.max(20, (probeSize * targetTextW) / maxProbeW);

      if (stacked) {
        const vhCap = Math.max(60, Math.round((window.innerHeight || 800) * 0.145));
        fittedSize = Math.min(fittedSize, vhCap);
      }

      setFontWithTracking(maskCtx, fittedSize, family);

      let maxAscent = fittedSize * 0.725;
      const lineMetrics = lines.map((line) => {
        const m = maskCtx.measureText(line);
        if (m.actualBoundingBoxAscent > maxAscent) {
          maxAscent = m.actualBoundingBoxAscent;
        }
        return m;
      });

      const topPad = Math.max(2, Math.round(fittedSize * 0.03));
      const bottomPad = Math.max(2, Math.round(fittedSize * 0.03));
      const lineGap = stacked ? Math.max(6, Math.round(fittedSize * 0.1)) : 0;
      const lineStep = maxAscent + lineGap;
      const fullHeight = Math.max(
        28,
        Math.ceil(topPad + maxAscent + (lines.length - 1) * lineStep + bottomPad)
      );

      width = targetWidth;
      height = fullHeight;
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

      const pxW = Math.max(1, Math.round(width * dpr));
      const pxH = Math.max(1, Math.round(height * dpr));

      canvas.width = pxW;
      canvas.height = pxH;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      maskCanvas.width = pxW;
      maskCanvas.height = pxH;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      maskCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      maskCtx.clearRect(0, 0, width, height);
      maskCtx.fillStyle = FILL_COLOR;
      maskCtx.textBaseline = "alphabetic";
      maskCtx.textAlign = "center";
      setFontWithTracking(maskCtx, fittedSize, family);

      lines.forEach((line, i) => {
        const m = lineMetrics[i];
        const actualLeft =
          typeof m.actualBoundingBoxLeft === "number"
            ? m.actualBoundingBoxLeft
            : m.width * 0.5;
        const actualRight =
          typeof m.actualBoundingBoxRight === "number"
            ? m.actualBoundingBoxRight
            : m.width * 0.5;
        const drawX = width * 0.5 + (actualLeft - actualRight) * 0.5;
        const drawY = topPad + maxAscent + i * lineStep;
        maskCtx.fillText(line, drawX, drawY);
      });

      if (pointerSmooth.x === 0 && pointerSmooth.y === 0) {
        pointerSmooth.x = width * 0.5;
        pointerSmooth.y = height * 0.5;
      }
    };

    const drawSolid = () => {
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(maskCanvas, 0, 0, width, height);
    };

    const drawFrame = (t: number) => {
      if (width <= 0 || height <= 0) return;

      if (shouldReduceMotion) {
        drawSolid();
        return;
      }

      const cover = Math.min(1, Math.max(0, coverRef.current));
      const touch = isTouchDevice();
      const bumpActive = pointerSmooth.active;
      const waveAmp = BASE_AMPLITUDE + cover * 11;
      const lineWidth = LINE_WIDTH + cover * 0.45;
      const stepX = touch || width < 768 ? 14 : 10;
      const bx = pointerSmooth.x;
      const by = pointerSmooth.y;
      const overscan = 20;

      // 1. Paint solid, razor-sharp #F5F4F0 letters first so the name commands full attention
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(maskCanvas, 0, 0, width, height);

      // 2. Carve restrained kinetic contour lines + reactive fuchsia wake inside the solid letters
      ctx.globalCompositeOperation = "source-atop";
      ctx.lineWidth = lineWidth;

      let lineIdx = 0;
      for (let baseY = -overscan; baseY <= height + overscan; baseY += LINE_SPACING) {
        const amp1 = waveAmp * (0.58 + (lineIdx % 4) * 0.03);
        const amp2 = Math.max(0, waveAmp - amp1);
        const freq1 = 0.0036 + (lineIdx % 4) * 0.00026;
        const freq2 = 0.0074 - (lineIdx % 3) * 0.00042;
        const phase1 = lineIdx * 0.34;
        const phase2 = lineIdx * 0.19;

        const baseContourAlpha = (0.14 + cover * 0.12).toFixed(2);
        const baseContourStroke = `rgba(17, 17, 17, ${baseContourAlpha})`;

        if (bumpActive > 0.04) {
          const dyLine = Math.abs(baseY - by);
          const prox = dyLine < BUMP_RADIUS * 0.85 ? 1 - dyLine / (BUMP_RADIUS * 0.85) : 0;
          const sheen = Math.min(1, prox * bumpActive);
          if (sheen > 0.22) {
            const grad = ctx.createLinearGradient(0, 0, width, 0);
            const leftStop = Math.max(0, Math.min(1, (bx - BUMP_RADIUS * 1.15) / width));
            const midStop = Math.max(0, Math.min(1, bx / width));
            const rightStop = Math.max(0, Math.min(1, (bx + BUMP_RADIUS * 1.15) / width));
            grad.addColorStop(0, baseContourStroke);
            grad.addColorStop(leftStop, baseContourStroke);
            grad.addColorStop(
              midStop,
              `rgba(242, 60, 142, ${(0.55 + sheen * 0.45).toFixed(2)})`
            );
            grad.addColorStop(rightStop, baseContourStroke);
            grad.addColorStop(1, baseContourStroke);
            ctx.strokeStyle = grad;
          } else {
            ctx.strokeStyle = baseContourStroke;
          }
        } else {
          ctx.strokeStyle = baseContourStroke;
        }

        ctx.beginPath();
        for (let x = 0; x <= width + stepX; x += stepX) {
          const px = Math.min(x, width);
          let y =
            baseY +
            Math.sin(px * freq1 + t * 0.58 + phase1) * amp1 +
            Math.sin(px * freq2 - t * 0.38 + phase2) * amp2;

          if (bumpActive > 0.005) {
            const dx = px - bx;
            const dy = baseY - by;
            const distSq = dx * dx + dy * dy;
            if (distSq < BUMP_RADIUS * BUMP_RADIUS) {
              const dist = Math.sqrt(distSq);
              const u = 1 - dist / BUMP_RADIUS;
              const falloff = u * u * (3 - 2 * u);
              const pushDir = dy === 0 ? 1 : Math.tanh(dy / 26);
              y += pushDir * falloff * BUMP_STRENGTH * bumpActive;
            }
          }

          if (x === 0) {
            ctx.moveTo(px, y);
          } else {
            ctx.lineTo(px, y);
          }
        }

        ctx.stroke();
        lineIdx++;
      }

      ctx.globalCompositeOperation = "source-over";
    };

    const rebuildAndDraw = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const cs = window.getComputedStyle(parent);
      const padL = parseFloat(cs.paddingLeft) || 0;
      const padR = parseFloat(cs.paddingRight) || 0;
      const w = Math.max(1, Math.floor(parent.clientWidth - padL - padR));
      drawTextMask(w);
      drawFrame(time);
    };

    const tick = (now: number) => {
      if (disposed || shouldReduceMotion || !isTabVisible) {
        rafId = null;
        return;
      }

      const touch = isTouchDevice();
      if (touch && now - lastDrawTime < MOBILE_FRAME_MS) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min((now - lastTick) / 1000, 0.05);
      lastTick = now;
      lastDrawTime = now;

      if (!isCoveredRef.current) {
        time += dt;

        if (touch) {
          pointerTarget.x = width * (0.5 + 0.36 * Math.sin(time * 0.36));
          pointerTarget.y = height * (0.5 + 0.25 * Math.sin(time * 0.24 + 1.1));
          pointerTarget.active = 0.72;
        }

        pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * LERP_FACTOR;
        pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * LERP_FACTOR;
        pointerSmooth.active += (pointerTarget.active - pointerSmooth.active) * LERP_FACTOR;

        drawFrame(time);
      }

      rafId = requestAnimationFrame(tick);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (isTouchDevice() || isCoveredRef.current) return;
      const rect = canvas.getBoundingClientRect();
      const insideVertical =
        e.clientY >= rect.top - BUMP_RADIUS * 1.4 &&
        e.clientY <= rect.bottom + BUMP_RADIUS * 1.4;
      const insideHorizontal =
        e.clientX >= rect.left - BUMP_RADIUS && e.clientX <= rect.right + BUMP_RADIUS;

      if (insideVertical && insideHorizontal) {
        pointerTarget.x = e.clientX - rect.left;
        pointerTarget.y = e.clientY - rect.top;
        pointerTarget.active = 1;
      } else {
        pointerTarget.active = 0;
      }
    };

    const handlePointerLeave = () => {
      if (isTouchDevice()) return;
      pointerTarget.active = 0;
    };

    const handleVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible && !shouldReduceMotion && rafId === null) {
        lastTick = performance.now();
        rafId = requestAnimationFrame(tick);
      } else if (!isTabVisible && rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    rebuildAndDraw();

    if (document.fonts?.ready) {
      document.fonts.ready
        .then(() => {
          if (!disposed) rebuildAndDraw();
        })
        .catch(() => {});
    }

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && canvas.parentElement) {
      ro = new ResizeObserver(rebuildAndDraw);
      ro.observe(canvas.parentElement);
    }
    window.addEventListener("resize", rebuildAndDraw, { passive: true });

    if (!shouldReduceMotion) {
      window.addEventListener("pointermove", handlePointerMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", handlePointerLeave);
      document.addEventListener("visibilitychange", handleVisibilityChange);
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener("resize", rebuildAndDraw);
      window.removeEventListener("pointermove", handlePointerMove);
      document.documentElement.removeEventListener("pointerleave", handlePointerLeave);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [text, coverRef, isCoveredRef, shouldReduceMotion, stacked]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="block w-full select-none pointer-events-none"
    />
  );
}

export default HeroWordmarkCanvas;
