/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from "react";

interface HeroElasticGridProps {
  reducedMotion: boolean;
}

interface Ripple {
  x: number;
  y: number;
  radius: number;
  strength: number;
  color: [number, number, number];
}

const RIPPLE_PALETTE: [number, number, number][] = [
  [214, 20, 110],  // Gallery Fuchsia #D6146E
  [255, 59, 154],  // Electric Pink #FF3B9A
  [158, 17, 89],   // Deep Raspberry #9E1159
];

/**
 * Interactive elastic drafting grid on warm archival paper (#F5F4F0).
 * Hairline CSS-inspired columns and rows subtly bow away from the pointer,
 * illuminating nearby intersection ticks in vibrant cobalt/vermilion ink,
 * and ripple outward in color on click/tap.
 * Softly fades out before the bottom edge so #hero meets #work seamlessly.
 */
export const HeroElasticGrid: React.FC<HeroElasticGridProps> = ({ reducedMotion }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let spacing = 76;
    let rippleIdx = 0;

    let pointerActive = false;
    let tgtX = -9999;
    let tgtY = -9999;
    let curX = -9999;
    let curY = -9999;
    let strength = 0;
    let targetStrength = 0;

    let ripples: Ripple[] = [];
    let rafId: number | null = null;
    let isDisposed = false;

    const displace = (x: number, y: number): [number, number, number, [number, number, number]] => {
      let dxTotal = 0;
      let dyTotal = 0;
      let glow = 0;
      let glowColor: [number, number, number] = [214, 20, 110];

      if (strength > 0.005) {
        const vx = x - curX;
        const vy = y - curY;
        const distSq = vx * vx + vy * vy;
        const radius = Math.min(270, Math.max(175, width * 0.2));
        const rSq = radius * radius;
        if (distSq < rSq && distSq > 1) {
          const dist = Math.sqrt(distSq);
          const falloff = 1 - dist / radius;
          const push = falloff * falloff * 24 * strength;
          dxTotal += (vx / dist) * push;
          dyTotal += (vy / dist) * push;
          glow = Math.max(glow, falloff * strength * 0.9);
        }
      }

      for (let i = 0; i < ripples.length; i++) {
        const rp = ripples[i];
        const vx = x - rp.x;
        const vy = y - rp.y;
        const dist = Math.sqrt(vx * vx + vy * vy);
        if (dist < 1) continue;
        const band = 78;
        const delta = Math.abs(dist - rp.radius);
        if (delta < band) {
          const wave = Math.cos((delta / band) * (Math.PI * 0.5));
          const push = wave * wave * 16 * rp.strength;
          dxTotal += (vx / dist) * push;
          dyTotal += (vy / dist) * push;
          const rGlow = wave * rp.strength * 0.95;
          if (rGlow > glow) {
            glow = rGlow;
            glowColor = rp.color;
          }
        }
      }

      return [x + dxTotal, y + dyTotal, glow, glowColor];
    };

    const draw = () => {
      if (isDisposed || width <= 0 || height <= 0) return;
      ctx.clearRect(0, 0, width, height);

      // Soft atmospheric pigment bloom following the pointer beneath the drafting grid
      if (!reducedMotion && strength > 0.01) {
        const haloR = Math.min(360, Math.max(220, width * 0.26));
        const grad = ctx.createRadialGradient(curX, curY, 0, curX, curY, haloR);
        grad.addColorStop(0, `rgba(255, 133, 179, ${(0.28 * strength).toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(214, 20, 110, ${(0.1 * strength).toFixed(3)})`);
        grad.addColorStop(1, "rgba(245, 244, 240, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      const cols = Math.ceil(width / spacing) + 1;
      const rows = Math.ceil(height / spacing) + 1;
      const offsetX = (width - (cols - 1) * spacing) * 0.5;
      const offsetY = (height - (rows - 1) * spacing) * 0.5;
      const segStep = 28;

      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(17, 17, 17, 0.068)";

      // Vertical elastic lines
      for (let c = 0; c < cols; c++) {
        const baseX = offsetX + c * spacing;
        ctx.beginPath();
        let started = false;
        for (let y = -16; y <= height + 16; y += segStep) {
          const [px, py] = reducedMotion ? [baseX, y] : displace(baseX, y);
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.stroke();
      }

      // Horizontal elastic lines
      for (let r = 0; r < rows; r++) {
        const baseY = offsetY + r * spacing;
        ctx.beginPath();
        let started = false;
        for (let x = -16; x <= width + 16; x += segStep) {
          const [px, py] = reducedMotion ? [x, baseY] : displace(x, baseY);
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.stroke();
      }

      // Subtle resting crosshair ticks + vibrant cobalt/vermilion highlights near pointer & ripples
      for (let c = 0; c < cols; c += 2) {
        for (let r = 0; r < rows; r += 2) {
          const baseX = offsetX + c * spacing;
          const baseY = offsetY + r * spacing;
          const [px, py, glow, glowColor] = reducedMotion
            ? [baseX, baseY, 0, [214, 20, 110] as [number, number, number]]
            : displace(baseX, baseY);

          if (glow > 0.08) {
            const len = 3.5 + glow * 3.5;
            ctx.strokeStyle = `rgba(${glowColor[0]}, ${glowColor[1]}, ${glowColor[2]}, ${(0.28 + glow * 0.7).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(px - len, py);
            ctx.lineTo(px + len, py);
            ctx.moveTo(px, py - len);
            ctx.lineTo(px, py + len);
            ctx.stroke();
          } else {
            ctx.strokeStyle = "rgba(17, 17, 17, 0.14)";
            ctx.beginPath();
            ctx.moveTo(px - 3, py);
            ctx.lineTo(px + 3, py);
            ctx.moveTo(px, py - 3);
            ctx.lineTo(px, py + 3);
            ctx.stroke();
          }
        }
      }
    };

    const tick = () => {
      rafId = null;
      if (isDisposed) return;

      curX += (tgtX - curX) * 0.14;
      curY += (tgtY - curY) * 0.14;
      strength += (targetStrength - strength) * 0.12;

      if (ripples.length > 0) {
        const next: Ripple[] = [];
        for (let i = 0; i < ripples.length; i++) {
          const rp = ripples[i];
          rp.radius += 11.5;
          rp.strength *= 0.945;
          if (rp.strength > 0.025 && rp.radius < Math.max(width, height) * 1.1) {
            next.push(rp);
          }
        }
        ripples = next;
      }

      draw();

      const pointerMoving =
        Math.abs(tgtX - curX) > 0.4 ||
        Math.abs(tgtY - curY) > 0.4 ||
        Math.abs(targetStrength - strength) > 0.008;

      if (pointerMoving || ripples.length > 0) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const schedule = () => {
      if (rafId === null && !isDisposed) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      spacing = width < 640 ? 58 : width < 1024 ? 68 : 82;

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    };

    resize();

    if (reducedMotion) {
      window.addEventListener("resize", resize, { passive: true });
      return () => {
        isDisposed = true;
        window.removeEventListener("resize", resize);
      };
    }

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const inside = x >= -40 && x <= rect.width + 40 && y >= -40 && y <= rect.height + 40;
      if (!inside) {
        targetStrength = 0;
        schedule();
        return;
      }
      if (!pointerActive) {
        pointerActive = true;
        curX = x;
        curY = y;
      }
      tgtX = x;
      tgtY = y;
      targetStrength = 1;
      schedule();
    };

    const onPointerLeave = () => {
      targetStrength = 0;
      schedule();
    };

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("a, button, [data-frame-handle]")) return;

      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (x < 0 || x > rect.width || y < 0 || y > rect.height) return;

      const color = RIPPLE_PALETTE[rippleIdx % RIPPLE_PALETTE.length];
      rippleIdx += 1;
      ripples.push({ x, y, radius: 10, strength: 1, color });
      if (ripples.length > 3) ripples.shift();
      schedule();
    };

    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("pointerdown", onPointerDown, { passive: true });

    return () => {
      isDisposed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full select-none"
      style={{
        maskImage: "linear-gradient(to bottom, black 0%, black 82%, transparent 100%)",
        WebkitMaskImage: "linear-gradient(to bottom, black 0%, black 82%, transparent 100%)",
      }}
    />
  );
};
