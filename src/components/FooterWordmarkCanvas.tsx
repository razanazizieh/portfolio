/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from "react";
import { useReducedMotion } from "../hooks/useReducedMotion";

const LINE_SPACING = 5;
const HOVER_LINE_WIDTH = 1.9;
const BUMP_RADIUS = 130;
const BUMP_STRENGTH = 34;
const LERP_FACTOR = 0.08;
const MOBILE_FRAME_MS = 1000 / 30;
const MAX_DPR = 2;
const FILL_COLOR = "#F5F4F0";
const LETTER_SPACING_EM = -0.025;

export interface FooterWordmarkCanvasProps {
  text: string;
  progressRef: React.MutableRefObject<number>;
  /** For curtain footers hidden behind page panels at scrollY = 0, pass false until revealed */
  active?: boolean;
}

/**
 * Full-width bold Inter "RAZAN AZIZIEH" rendered with Canvas 2D flowing horizontal lines
 * clipped inside an offscreen text mask (`destination-in`).
 * - Scroll progress p (0 -> 1) settles wave amplitude 14px -> 0px and line thickness 1.6px -> 6px
 *   until the lines merge into solid #F5F4F0.
 * - Pointer pushes lines smoothly away within 130px (lerp 0.08); autonomous drift on touch devices.
 * - DPR capped at 2, 30fps on mobile, pauses when hidden/offscreen or inactive.
 * - Draws solid filled text under prefers-reduced-motion.
 */
export function FooterWordmarkCanvas({
  text,
  progressRef,
  active = true,
}: FooterWordmarkCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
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
    const isTouchDevice = () =>
      touchQuery.matches || window.innerWidth < 768;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId: number | null = null;
    let lastDrawTime = 0;
    let isInView = true;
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
      return raw || '"Inter Tight", Inter, -apple-system, BlinkMacSystemFont, sans-serif';
    };

    const setFontWithTracking = (
      targetCtx: CanvasRenderingContext2D,
      fontSize: number,
      family: string
    ) => {
      targetCtx.font = `700 ${fontSize}px ${family}`;
      const anyCtx = targetCtx as CanvasRenderingContext2D & { letterSpacing?: string };
      if ("letterSpacing" in anyCtx) {
        anyCtx.letterSpacing = `${(fontSize * LETTER_SPACING_EM).toFixed(2)}px`;
      }
    };

    const drawTextMask = (targetWidth: number) => {
      const family = getSansFontFamily();
      const probeSize = 160;
      maskCtx.textBaseline = "alphabetic";
      maskCtx.textAlign = "center";
      setFontWithTracking(maskCtx, probeSize, family);

      const probeMetrics = maskCtx.measureText(text);
      const bboxProbeW =
        typeof probeMetrics.actualBoundingBoxLeft === "number" &&
        typeof probeMetrics.actualBoundingBoxRight === "number"
          ? probeMetrics.actualBoundingBoxLeft + probeMetrics.actualBoundingBoxRight
          : probeMetrics.width;
      const probeW = Math.max(1, probeMetrics.width, bboxProbeW);
      const horizontalPad = Math.max(12, Math.round(targetWidth * 0.015));
      const targetTextW = Math.max(10, targetWidth - horizontalPad);
      const fittedSize = Math.max(18, (probeSize * targetTextW) / probeW);

      setFontWithTracking(maskCtx, fittedSize, family);
      const metrics = maskCtx.measureText(text);

      // Inter Tight uppercase cap height with subtle ~8% bottom crop matching original SVG
      const ascent =
        metrics.actualBoundingBoxAscent > 0
          ? metrics.actualBoundingBoxAscent
          : fittedSize * 0.725;
      const topPad = Math.max(2, Math.round(fittedSize * 0.03));
      const croppedHeight = Math.max(24, Math.ceil(topPad + ascent * 0.92));

      width = targetWidth;
      height = croppedHeight;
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

      const actualLeft =
        typeof metrics.actualBoundingBoxLeft === "number"
          ? metrics.actualBoundingBoxLeft
          : metrics.width * 0.5;
      const actualRight =
        typeof metrics.actualBoundingBoxRight === "number"
          ? metrics.actualBoundingBoxRight
          : metrics.width * 0.5;
      const drawX = width * 0.5 + (actualLeft - actualRight) * 0.5;

      maskCtx.fillText(text, drawX, topPad + ascent);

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

      const touch = isTouchDevice();
      const bumpActive = pointerSmooth.active;

      // Always render razor-sharp solid letters at rest and during scroll (zero blur/smudge/fog)
      if (bumpActive < 0.01) {
        drawSolid();
        return;
      }

      const stepX = touch || width < 768 ? 10 : 8;
      const bx = pointerSmooth.x;
      const by = pointerSmooth.y;
      const overscan = 24;

      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = FILL_COLOR;
      ctx.lineWidth = HOVER_LINE_WIDTH;

      for (let baseY = -overscan; baseY <= height + overscan; baseY += LINE_SPACING) {
        ctx.beginPath();

        for (let x = 0; x <= width + stepX; x += stepX) {
          const px = Math.min(x, width);
          let y = baseY;

          if (bumpActive > 0.01) {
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
      }

      // Keep only the parts of the crisp ripple lines that lie inside the bold letters
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(maskCanvas, 0, 0, width, height);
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

    const shouldRun = () =>
      !disposed && !shouldReduceMotion && isInView && isTabVisible && activeRef.current;

    const tick = (now: number) => {
      if (!shouldRun()) {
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
      time += dt;

      pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * LERP_FACTOR;
      pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * LERP_FACTOR;
      pointerSmooth.active +=
        (pointerTarget.active - pointerSmooth.active) * LERP_FACTOR;

      drawFrame(time);
      rafId = requestAnimationFrame(tick);
    };

    const ensureLoop = () => {
      if (shouldRun() && rafId === null) {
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

    const engageAtPointer = (e: PointerEvent, forceEngage = false) => {
      if (!activeRef.current) return;
      const rect = canvas.getBoundingClientRect();
      const pad = forceEngage ? BUMP_RADIUS * 1.4 : BUMP_RADIUS;
      const insideVertical =
        e.clientY >= rect.top - pad && e.clientY <= rect.bottom + pad;
      const insideHorizontal =
        e.clientX >= rect.left - pad && e.clientX <= rect.right + pad;

      if (insideVertical && insideHorizontal) {
        pointerTarget.x = e.clientX - rect.left;
        pointerTarget.y = e.clientY - rect.top;
        pointerTarget.active = 1;
      } else {
        pointerTarget.active = 0;
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (isTouchDevice() && e.pointerType === "touch" && e.buttons === 0) return;
      engageAtPointer(e);
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      engageAtPointer(e, true);
    };

    const handlePointerLeave = () => {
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
      window.addEventListener("pointermove", handlePointerMove, { passive: true });
      window.addEventListener("pointerdown", handlePointerDown, { passive: true });
      window.addEventListener("pointerup", handlePointerLeave, { passive: true });
      window.addEventListener("pointercancel", handlePointerLeave, { passive: true });
      document.documentElement.addEventListener("pointerleave", handlePointerLeave);
      document.addEventListener("visibilitychange", handleVisibilityChange);
      ensureLoop();
    }

    // Store loop sync trigger so parent `active` prop toggles can wake/pause cleanly
    const onActiveChange = () => {
      if (activeRef.current) {
        rebuildAndDraw();
        ensureLoop();
      } else {
        stopLoop();
      }
    };
    window.addEventListener("footer-wordmark:sync", onActiveChange);

    return () => {
      disposed = true;
      stopLoop();
      ro?.disconnect();
      io?.disconnect();
      window.removeEventListener("resize", rebuildAndDraw);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointerup", handlePointerLeave);
      window.removeEventListener("pointercancel", handlePointerLeave);
      document.documentElement.removeEventListener("pointerleave", handlePointerLeave);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("footer-wordmark:sync", onActiveChange);
    };
  }, [text, progressRef, shouldReduceMotion]);

  // Wake or pause canvas loop when curtain footer visibility toggles
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("footer-wordmark:sync"));
    }
  }, [active]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="block w-full select-none pointer-events-none"
    />
  );
}

export default FooterWordmarkCanvas;
