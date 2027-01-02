/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

export type PhysicsMode = "float" | "gravity";

export interface HeroPlaygroundHandle {
  shake: () => void;
  reset: () => void;
}

interface PlaygroundItemDef {
  id: string;
  kind: "project" | "word";
  label: string;
  sublabel?: string;
  href?: string;
  variant: "obsidian" | "chalk" | "paper" | "word-serif" | "word-light" | "word-sans";
  radiusDesktop: number;
  radiusMobile: number;
  /** Asymmetric open-pocket positions spread across the entire dark canvas (no 2-column wall) */
  initX: number;
  initY: number;
  initAngle: number;
  mass: number;
  breathDelay: number;
  hideOnMobile?: boolean;
}

const ITEMS: PlaygroundItemDef[] = [
  // Featured projects as flat architectural discs weaving right across the colossal PORTFOLIO word
  {
    id: "proj-01",
    kind: "project",
    label: "01",
    sublabel: "Bilingual",
    href: "/work/bilingual-portfolio-website",
    variant: "obsidian",
    radiusDesktop: 56,
    radiusMobile: 34,
    initX: 0.22,
    initY: 0.62,
    initAngle: -6,
    mass: 1.45,
    breathDelay: 0,
  },
  {
    id: "proj-02",
    kind: "project",
    label: "02",
    sublabel: "3D Hero",
    href: "/work/interactive-3d-hero-section",
    variant: "chalk",
    radiusDesktop: 62,
    radiusMobile: 38,
    initX: 0.54,
    initY: 0.72,
    initAngle: 5,
    mass: 1.65,
    breathDelay: 1.1,
  },
  {
    id: "proj-03",
    kind: "project",
    label: "03",
    sublabel: "Articula",
    href: "/work/article-management-app",
    variant: "paper",
    radiusDesktop: 54,
    radiusMobile: 34,
    initX: 0.80,
    initY: 0.58,
    initAngle: -5,
    mass: 1.35,
    breathDelay: 2.2,
  },
  // Pure unboxed editorial words floating freely with automatic difference contrast
  {
    id: "word-systems",
    kind: "word",
    label: "Systems",
    variant: "word-serif",
    radiusDesktop: 44,
    radiusMobile: 28,
    initX: 0.36,
    initY: 0.84,
    initAngle: -4,
    mass: 1.0,
    breathDelay: 0.6,
    hideOnMobile: true,
  },
  {
    id: "word-evolve",
    kind: "word",
    label: "Evolve",
    variant: "word-light",
    radiusDesktop: 42,
    radiusMobile: 28,
    initX: 0.69,
    initY: 0.44,
    initAngle: 4,
    mass: 0.9,
    breathDelay: 1.7,
  },
  {
    id: "word-motion",
    kind: "word",
    label: "Motion",
    variant: "word-sans",
    radiusDesktop: 42,
    radiusMobile: 26,
    initX: 0.14,
    initY: 0.40,
    initAngle: -3,
    mass: 0.95,
    breathDelay: 2.6,
  },
  {
    id: "word-create",
    kind: "word",
    label: "Create",
    variant: "word-sans",
    radiusDesktop: 42,
    radiusMobile: 26,
    initX: 0.43,
    initY: 0.35,
    initAngle: 3,
    mass: 0.92,
    breathDelay: 3.1,
    hideOnMobile: true,
  },
];

function getTargetFractions(item: PlaygroundItemDef, mobile: boolean): { fx: number; fy: number } {
  if (!mobile) return { fx: item.initX, fy: item.initY };
  switch (item.id) {
    case "proj-01":
      return { fx: 0.22, fy: 0.42 };
    case "proj-02":
      return { fx: 0.78, fy: 0.56 };
    case "proj-03":
      return { fx: 0.28, fy: 0.78 };
    case "word-evolve":
      return { fx: 0.74, fy: 0.28 };
    case "word-motion":
      return { fx: 0.72, fy: 0.80 };
    default:
      return { fx: item.initX, fy: item.initY };
  }
}

interface BodyState {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  vAngle: number;
  radius: number;
  mass: number;
  active: boolean;
  grabbed: boolean;
  dropping: boolean;
  dropDelayMs: number;
  dropTargetY: number;
  bounces: number;
  squash: number;
}

interface RippleWave {
  id: number;
  x: number;
  y: number;
  kind?: "click" | "impact";
}

interface HeroPlaygroundProps {
  mode: PhysicsMode;
  reducedMotion: boolean;
  isCoveredRef: React.MutableRefObject<boolean>;
  entered?: boolean;
}

/**
 * Full-canvas interactive physics playground tuned to the #111111 dark bookend world.
 * Tokens float asynchronously in open negative space across the whole canvas (never a
 * two-column wall), with zero pills, zero drop shadows, grab/throw inertia, elastic
 * collisions, and empty-space hairline shockwave rings.
 */
export const HeroPlayground = React.forwardRef<HeroPlaygroundHandle, HeroPlaygroundProps>(
  ({ mode, reducedMotion, isCoveredRef, entered = true }, ref) => {
    const navigate = useNavigate();
    const stageRef = useRef<HTMLDivElement>(null);
    const elRefs = useRef<Record<string, HTMLDivElement | null>>({});
    const bodiesRef = useRef<BodyState[]>([]);
    const modeRef = useRef<PhysicsMode>(mode);
    const boundsRef = useRef({ w: 1200, h: 760, top: 82, bottom: 168, mobile: false, short: false });
    const pointerRef = useRef({ x: -9999, y: -9999, inside: false });
    const dragRef = useRef<{
      id: string | null;
      pointerId: number | null;
      offsetX: number;
      offsetY: number;
      lastTime: number;
      startX: number;
      startY: number;
      moved: boolean;
      vx: number;
      vy: number;
    }>({
      id: null,
      pointerId: null,
      offsetX: 0,
      offsetY: 0,
      lastTime: 0,
      startX: 0,
      startY: 0,
      moved: false,
      vx: 0,
      vy: 0,
    });

    const [ripples, setRipples] = useState<RippleWave[]>([]);
    const [hasInteracted, setHasInteracted] = useState(false);
    const rippleCounterRef = useRef(0);
    const spawnRippleRef = useRef<(x: number, y: number, kind?: "click" | "impact") => void>(() => {});
    const enteredRef = useRef<boolean>(entered);
    const ensureInitRef = useRef<() => void>(() => {});
    const startLoopRef = useRef<() => void>(() => {});

    modeRef.current = mode;
    enteredRef.current = entered;

    const spawnRipple = useCallback((x: number, y: number, kind: "click" | "impact" = "click") => {
      const id = ++rippleCounterRef.current;
      setRipples((prev) => [...prev.slice(-4), { id, x, y, kind }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((rp) => rp.id !== id));
      }, kind === "impact" ? 600 : 720);
    }, []);

    spawnRippleRef.current = spawnRipple;

    const applyDomTransform = useCallback((b: BodyState) => {
      const el = elRefs.current[b.id];
      if (!el) return;
      const sx = 1 + b.squash;
      const sy = 1 - b.squash * 0.82;
      el.style.transform = `translate3d(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) rotate(${b.angle.toFixed(1)}deg)`;
    }, []);

    const dropStartRef = useRef<number>(0);
    const hasDroppedRef = useRef<boolean>(false);

    const initializeBodies = useCallback(
      (giveDriftImpulse: boolean, dropFromTop = false) => {
        const { w, h, top, bottom, mobile, short } = boundsRef.current;
        const usableH = Math.max(120, h - top - bottom);
        dropStartRef.current = performance.now();

        bodiesRef.current = ITEMS.map((item, idx) => {
          const r = mobile || short ? item.radiusMobile : item.radiusDesktop;
          const active = !(mobile && item.hideOnMobile);
          const { fx, fy } = getTargetFractions(item, mobile);
          const rightMargin = mobile ? 14 : 44;
          const x = Math.min(w - r - rightMargin, Math.max(r + 18, fx * w));
          const homeY = Math.min(h - bottom - r - 8, Math.max(top + r + 8, top + fy * usableH));
          const seed = idx * 1.9 + 0.6;
          const isProject = item.kind === "project";
          const startY = dropFromTop
            ? isProject
              ? -r - 48 - idx * 80
              : Math.max(-r - 36, homeY - (mobile ? 210 : 290))
            : homeY;
          const dropDelayMs = dropFromTop
            ? isProject
              ? idx * 95
              : 145 + (idx - 3) * 95
            : 0;

          return {
            id: item.id,
            x,
            y: startY,
            vx: dropFromTop
              ? (idx % 2 === 0 ? 1 : -1) * (mobile ? 14 : 26)
              : giveDriftImpulse
              ? Math.cos(seed) * (14 + (idx % 3) * 8)
              : 0,
            vy: dropFromTop
              ? isProject
                ? 170
                : 110
              : giveDriftImpulse
              ? Math.sin(seed) * (12 + (idx % 2) * 8)
              : 0,
            angle: dropFromTop
              ? item.initAngle + (idx % 2 === 0 ? -24 : 24)
              : item.initAngle,
            vAngle: dropFromTop
              ? (idx % 2 === 0 ? 1 : -1) * (isProject ? 160 : 75)
              : giveDriftImpulse
              ? (idx % 2 === 0 ? 1 : -1) * (2.5 + (idx % 3) * 1.4)
              : 0,
            radius: r,
            mass: item.mass,
            active,
            grabbed: false,
            dropping: dropFromTop,
            dropDelayMs,
            dropTargetY: homeY,
            bounces: 0,
            squash: 0,
          };
        });

        for (const b of bodiesRef.current) {
          applyDomTransform(b);
        }
      },
      [applyDomTransform]
    );

    useImperativeHandle(
      ref,
      () => ({
        shake: () => {
          ensureInitRef.current();
          startLoopRef.current();
          const { w, h } = boundsRef.current;
          const cx = w * 0.5;
          const cy = h * 0.44;
          for (const b of bodiesRef.current) {
            if (!b.active) continue;
            b.dropping = false;
            b.squash = 0;
            const dx = b.x - cx + (Math.random() - 0.5) * 140;
            const dy = b.y - cy + (Math.random() - 0.5) * 120;
            const len = Math.max(1, Math.hypot(dx, dy));
            const speed = 460 + Math.random() * 420;
            b.vx += (dx / len) * speed;
            b.vy += (dy / len) * speed - (modeRef.current === "gravity" ? 260 : 0);
            b.vAngle += (Math.random() - 0.5) * 200;
          }
        },
        reset: () => {
          ensureInitRef.current();
          initializeBodies(!reducedMotion, !reducedMotion);
          if (!reducedMotion) {
            startLoopRef.current();
          }
        },
      }),
      [initializeBodies, reducedMotion]
    );

    // Re-trigger the graceful top-drop and wake the physics loop once Hero reveal starts
    useEffect(() => {
      if (!entered || reducedMotion) return;
      ensureInitRef.current();
      if (!hasDroppedRef.current && bodiesRef.current.length > 0) {
        hasDroppedRef.current = true;
        initializeBodies(true, true);
      }
      startLoopRef.current();
    }, [entered, initializeBodies, reducedMotion]);

    useEffect(() => {
      const stage = stageRef.current;
      if (!stage || typeof window === "undefined") return;

      const measure = () => {
        const rect = stage.getBoundingClientRect();
        const w = Math.max(280, rect.width);
        const h = Math.max(300, rect.height);
        const mobile = w < 768;
        const short = h < 520;
        // Reserve only the slim bottom controls strip so discs freely weave over PORTFOLIO
        const controlsReserve = short ? 54 : mobile ? 72 : 76;
        boundsRef.current = {
          w,
          h,
          top: short ? 96 : mobile ? 132 : 148,
          bottom: controlsReserve,
          mobile,
          short,
        };
      };

      let isDisposed = false;
      let isInitialized = false;
      let rafId: number | null = null;
      let initRafId: number | null = null;
      let idleHandle: number | null = null;
      let timeoutHandle: number | null = null;
      let lastTime = performance.now();

      const clearDeferredInit = () => {
        if (initRafId !== null) {
          cancelAnimationFrame(initRafId);
          initRafId = null;
        }
        if (idleHandle !== null && typeof window.cancelIdleCallback === "function") {
          window.cancelIdleCallback(idleHandle);
          idleHandle = null;
        }
        if (timeoutHandle !== null) {
          window.clearTimeout(timeoutHandle);
          timeoutHandle = null;
        }
      };

      const stepPhysics = (dt: number, now: number) => {
        const bodies = bodiesRef.current;
        const { w, h, top, bottom, mobile } = boundsRef.current;
        const floorY = h - bottom;
        const isGravity = modeRef.current === "gravity";
        const gravity = isGravity ? 980 : 0;
        const ptr = pointerRef.current;

        const elapsedMs = now - dropStartRef.current;

        for (let i = 0; i < bodies.length; i++) {
          const b = bodies[i];
          if (!b.active || b.grabbed) continue;

          if (b.dropping && elapsedMs < b.dropDelayMs) {
            continue;
          }

          // Decay impact squash-and-stretch briskly toward neutral
          if (Math.abs(b.squash) > 0.002) {
            b.squash *= Math.pow(0.76, dt * 60);
          } else {
            b.squash = 0;
          }

          if (isGravity) {
            b.vy += gravity * dt;
            b.vx *= Math.pow(0.992, dt * 60);
            b.vy *= Math.pow(0.998, dt * 60);
            b.vAngle *= Math.pow(0.98, dt * 60);
          } else {
            const item = ITEMS[i];
            const usableH = Math.max(120, h - top - bottom);
            const { fx, fy } = getTargetFractions(item, mobile);
            const homeX = Math.min(w - b.radius - (mobile ? 14 : 44), Math.max(b.radius + 18, fx * w));
            const homeY = Math.min(floorY - b.radius - 8, Math.max(top + b.radius + 8, top + fy * usableH));

            if (b.dropping) {
              // Weighted real gravity fall — brisk, solid, unmistakably physical
              const dropGravity = item.kind === "project" ? 2650 : 1750;
              b.dropTargetY = homeY;
              b.vy += dropGravity * dt;
              b.vx *= Math.pow(0.99, dt * 60);
              b.vAngle *= Math.pow(0.985, dt * 60);

              // Subtle downward stretch while accelerating through air
              if (b.vy > 360) {
                const targetStretch = -Math.min(0.085, (b.vy - 360) / 14000);
                b.squash += (targetStretch - b.squash) * 0.25;
              }
            } else {
              const phaseX = now * (0.00088 + (i % 3) * 0.00018) + i * 1.9;
              const phaseY = now * (0.00105 + (i % 2) * 0.0002) + i * 1.45;
              const waveX = Math.cos(phaseX) * (mobile ? 12 : 24);
              const waveY = Math.sin(phaseY) * (mobile ? 9 : 16);

              // Calm weighted orbital drift after landing
              const pull = ptr.inside ? 0.16 : 0.85;
              b.vx += (homeX + waveX - b.x) * pull * dt;
              b.vy += (homeY + waveY - b.y) * pull * dt;

              if (ptr.inside) {
                b.vx += Math.cos(now * 0.001 + i * 1.55) * 20 * dt;
                b.vy += Math.sin(now * 0.0012 + i * 1.2) * 16 * dt;
              }

              // Subtle grounded angular rocking
              const targetAngle = item.initAngle + Math.sin(now * 0.001 + i * 1.7) * 5;
              b.vAngle += (targetAngle - b.angle) * 1.4 * dt;

              b.vx *= Math.pow(0.96, dt * 60);
              b.vy *= Math.pow(0.96, dt * 60);
              b.vAngle *= Math.pow(0.945, dt * 60);
            }
          }

          if (!b.dropping && ptr.inside && !dragRef.current.id) {
            const dx = b.x - ptr.x;
            const dy = b.y - ptr.y;
            const minDist = b.radius + 108;
            const distSq = dx * dx + dy * dy;
            if (distSq < minDist * minDist && distSq > 1) {
              const dist = Math.sqrt(distSq);
              const force = (1 - dist / minDist) * 460;
              b.vx += (dx / dist) * force * dt;
              b.vy += (dy / dist) * force * dt;
              b.vAngle += ((dx - dy) / minDist) * 24 * dt;
            }
          }

          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.angle += b.vAngle * dt;

          // Weighted impact against resting shelf during top drop
          if (b.dropping && b.y >= b.dropTargetY && b.vy > 0) {
            const item = ITEMS[i];
            const impactSpeed = Math.abs(b.vy);
            b.y = b.dropTargetY;

            const isFirstImpact = b.bounces === 0;
            const restitution = isFirstImpact
              ? item.kind === "project"
                ? 0.48
                : 0.34
              : 0.36;
            b.vy = -impactSpeed * restitution;
            b.bounces += 1;

            // Real squash impulse proportional to impact speed
            b.squash =
              item.kind === "project"
                ? Math.min(0.24, impactSpeed / 3800)
                : Math.min(0.15, impactSpeed / 5200);

            // Torque kick on landing
            b.vAngle += b.vx * 0.5 + (i % 2 === 0 ? 1 : -1) * Math.min(95, impactSpeed * 0.08);
            b.vx *= 0.82;

            // Concentric hairline shockwave + gentle radial push to nearby landed discs
            if (isFirstImpact && item.kind === "project") {
              spawnRippleRef.current(b.x, b.y + b.radius * 0.82, "impact");
              for (let k = 0; k < bodies.length; k++) {
                if (k === i) continue;
                const other = bodies[k];
                if (!other.active || other.dropping || other.grabbed) continue;
                const dx = other.x - b.x;
                const dy = other.y - b.y;
                const dist = Math.hypot(dx, dy);
                if (dist > 1 && dist < 320) {
                  const push = (1 - dist / 320) * 95;
                  other.vx += (dx / dist) * push;
                  other.vy += (dy / dist) * push - 26;
                }
              }
            }

            // Settle cleanly into calm interactive physics after 2 crisp hops
            if (b.bounces >= 2 && Math.abs(b.vy) < 135) {
              b.dropping = false;
            }
          }

          const sidePad = 18;
          const rightPad = mobile ? 14 : 44;
          if (b.x - b.radius < sidePad) {
            b.x = sidePad + b.radius;
            b.vx = Math.abs(b.vx) * 0.72;
            b.vAngle += b.vy * 0.04;
          } else if (b.x + b.radius > w - rightPad) {
            b.x = w - rightPad - b.radius;
            b.vx = -Math.abs(b.vx) * 0.72;
            b.vAngle -= b.vy * 0.04;
          }

          if (!b.dropping && b.y - b.radius < top) {
            b.y = top + b.radius;
            b.vy = Math.abs(b.vy) * 0.68;
          } else if (b.y + b.radius > floorY) {
            b.y = floorY - b.radius;
            const bounce = isGravity ? 0.56 : 0.74;
            if (Math.abs(b.vy) < 42 && isGravity) {
              b.vy = 0;
              b.vx *= 0.92;
              b.vAngle *= 0.85;
            } else {
              b.vy = -Math.abs(b.vy) * bounce;
              b.vAngle += b.vx * 0.038;
              if (Math.abs(b.vy) > 160) {
                b.squash = Math.min(0.18, Math.abs(b.vy) / 4200);
              }
            }
          }
        }

        // Pairwise mass-weighted elastic collisions
        for (let i = 0; i < bodies.length; i++) {
          const a = bodies[i];
          if (!a.active) continue;
          for (let j = i + 1; j < bodies.length; j++) {
            const b = bodies[j];
            if (!b.active) continue;

            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const minDist = a.radius + b.radius + 10;
            const distSq = dx * dx + dy * dy;
            if (distSq >= minDist * minDist || distSq < 0.001) continue;

            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = minDist - dist;

            const invA = a.grabbed ? 0 : 1 / a.mass;
            const invB = b.grabbed ? 0 : 1 / b.mass;
            const invSum = invA + invB;
            if (invSum === 0) continue;

            a.x -= nx * overlap * (invA / invSum);
            a.y -= ny * overlap * (invA / invSum);
            b.x += nx * overlap * (invB / invSum);
            b.y += ny * overlap * (invB / invSum);

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const velAlongNormal = rvx * nx + rvy * ny;
            if (velAlongNormal > 0) continue;

            const restitution = isGravity ? 0.58 : 0.82;
            const impulse = (-(1 + restitution) * velAlongNormal) / invSum;
            const ix = impulse * nx;
            const iy = impulse * ny;

            if (!a.grabbed) {
              a.vx -= ix * invA;
              a.vy -= iy * invA;
              a.vAngle -= (nx * rvy - ny * rvx) * 0.045;
            }
            if (!b.grabbed) {
              b.vx += ix * invB;
              b.vy += iy * invB;
              b.vAngle += (nx * rvy - ny * rvx) * 0.045;
            }
          }
        }

        for (let i = 0; i < bodies.length; i++) {
          const b = bodies[i];
          if (b.active) applyDomTransform(b);
        }
      };

      const loop = (now: number) => {
        rafId = null;
        if (isDisposed) return;
        const dt = Math.min(0.032, Math.max(0.004, (now - lastTime) / 1000));
        lastTime = now;

        if (enteredRef.current && !isCoveredRef.current && bodiesRef.current.length > 0) {
          stepPhysics(dt, now);
        }

        rafId = requestAnimationFrame(loop);
      };

      const startLoop = () => {
        if (isDisposed || reducedMotion || rafId !== null) return;
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
      };

      startLoopRef.current = startLoop;

      const onResize = () => {
        const wasMobile = boundsRef.current.mobile;
        const wasShort = boundsRef.current.short;
        measure();
        if (wasMobile !== boundsRef.current.mobile || wasShort !== boundsRef.current.short) {
          initializeBodies(true);
        } else {
          const { w, h, top, bottom, mobile } = boundsRef.current;
          const rightPad = mobile ? 14 : 44;
          for (const b of bodiesRef.current) {
            b.dropping = false;
            b.squash = 0;
            b.x = Math.min(w - b.radius - rightPad, Math.max(b.radius + 18, b.x));
            b.y = Math.min(h - bottom - b.radius, Math.max(top + b.radius, b.y));
            applyDomTransform(b);
          }
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        if (isCoveredRef.current) {
          pointerRef.current.inside = false;
          return;
        }
        const rect = stage.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        pointerRef.current.x = x;
        pointerRef.current.y = y;
        pointerRef.current.inside = x >= 0 && x <= rect.width && y >= 0 && y <= rect.height;

        const d = dragRef.current;
        if (!d.id || (d.pointerId !== null && e.pointerId !== d.pointerId)) return;

        const b = bodiesRef.current.find((item) => item.id === d.id);
        if (!b) return;

        const now = performance.now();
        const dt = Math.max(0.008, (now - d.lastTime) / 1000);
        const nx = x + d.offsetX;
        const ny = y + d.offsetY;

        d.vx = ((nx - b.x) / dt) * 0.6 + d.vx * 0.4;
        d.vy = ((ny - b.y) / dt) * 0.6 + d.vy * 0.4;

        const { w, h, top, bottom, mobile } = boundsRef.current;
        const rightPad = mobile ? 14 : 44;
        b.x = Math.min(w - b.radius - rightPad, Math.max(b.radius + 14, nx));
        b.y = Math.min(h - bottom - b.radius, Math.max(top + b.radius, ny));
        b.vx = d.vx;
        b.vy = d.vy;

        if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 7) {
          d.moved = true;
        }
        d.lastTime = now;
        applyDomTransform(b);
      };

      const onPointerUp = (e: PointerEvent) => {
        const d = dragRef.current;
        if (!d.id || (d.pointerId !== null && e.pointerId !== d.pointerId)) return;
        const id = d.id;
        const wasMoved = d.moved;
        const b = bodiesRef.current.find((item) => item.id === id);
        if (b) {
          b.grabbed = false;
          const maxSpeed = 1280;
          const speed = Math.hypot(d.vx, d.vy);
          if (speed > maxSpeed) {
            const scale = maxSpeed / speed;
            b.vx = d.vx * scale;
            b.vy = d.vy * scale;
          } else {
            b.vx = d.vx;
            b.vy = d.vy;
          }
          b.vAngle += (b.vx - b.vy) * 0.075;
        }

        d.id = null;
        d.pointerId = null;
        d.moved = false;

        if (!wasMoved) {
          const itemDef = ITEMS.find((it) => it.id === id);
          if (itemDef?.href) {
            navigate(itemDef.href);
          }
        }
      };

      const onPointerLeave = () => {
        pointerRef.current.inside = false;
      };

      const onResizeStatic = () => {
        measure();
        initializeBodies(false);
      };

      const ensureInteractiveInit = () => {
        if (isDisposed || isInitialized || !stageRef.current) return;
        isInitialized = true;
        clearDeferredInit();

        measure();
        if (enteredRef.current && !reducedMotion) {
          hasDroppedRef.current = true;
          initializeBodies(true, true);
        } else {
          initializeBodies(!reducedMotion, false);
        }

        if (reducedMotion) {
          window.addEventListener("resize", onResizeStatic, { passive: true });
          return;
        }

        window.addEventListener("resize", onResize, { passive: true });
        window.addEventListener("pointermove", onPointerMove, { passive: true });
        window.addEventListener("pointerup", onPointerUp);
        window.addEventListener("pointercancel", onPointerUp);
        document.addEventListener("pointerleave", onPointerLeave);

        if (enteredRef.current) {
          startLoop();
        }
      };

      ensureInitRef.current = ensureInteractiveInit;

      // Defer non-immediate interactive setup until after first paint / idle
      if (reducedMotion) {
        initRafId = requestAnimationFrame(() => {
          initRafId = null;
          ensureInteractiveInit();
        });
      } else {
        initRafId = requestAnimationFrame(() => {
          initRafId = null;
          if (isDisposed || isInitialized) return;
          if (typeof window.requestIdleCallback === "function") {
            idleHandle = window.requestIdleCallback(
              () => {
                idleHandle = null;
                ensureInteractiveInit();
              },
              { timeout: 220 }
            );
          } else {
            timeoutHandle = window.setTimeout(() => {
              timeoutHandle = null;
              ensureInteractiveInit();
            }, 60);
          }
        });
      }

      return () => {
        isDisposed = true;
        clearDeferredInit();
        if (rafId !== null) cancelAnimationFrame(rafId);
        ensureInitRef.current = () => {};
        startLoopRef.current = () => {};
        if (isInitialized) {
          if (reducedMotion) {
            window.removeEventListener("resize", onResizeStatic);
          } else {
            window.removeEventListener("resize", onResize);
            window.removeEventListener("pointermove", onPointerMove);
            window.removeEventListener("pointerup", onPointerUp);
            window.removeEventListener("pointercancel", onPointerUp);
            document.removeEventListener("pointerleave", onPointerLeave);
          }
        }
      };
    }, [applyDomTransform, initializeBodies, isCoveredRef, navigate, reducedMotion]);

    const handleStageClick = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        if (reducedMotion || isCoveredRef.current) return;
        const target = e.target as HTMLElement | null;
        if (target?.closest("[data-phys-body], a, button")) return;
        const stage = stageRef.current;
        if (!stage) return;

        const rect = stage.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        for (const b of bodiesRef.current) {
          if (!b.active || b.grabbed) continue;
          const dx = b.x - x;
          const dy = b.y - y;
          const dist = Math.max(12, Math.hypot(dx, dy));
          if (dist < 460) {
            const strength = (1 - dist / 460) * 800;
            b.vx += (dx / dist) * strength;
            b.vy += (dy / dist) * strength;
            b.vAngle += (dx > 0 ? 1 : -1) * (strength * 0.2);
          }
        }

        spawnRipple(x, y, "click");
      },
      [isCoveredRef, reducedMotion, spawnRipple]
    );

    const handleBodyPointerDown = useCallback(
      (id: string) => (e: React.PointerEvent<HTMLDivElement>) => {
        if (reducedMotion) {
          const itemDef = ITEMS.find((it) => it.id === id);
          if (itemDef?.href) navigate(itemDef.href);
          return;
        }
        e.stopPropagation();
        setHasInteracted(true);
        ensureInitRef.current();
        startLoopRef.current();
        const stage = stageRef.current;
        const b = bodiesRef.current.find((item) => item.id === id);
        if (!stage || !b) return;

        const rect = stage.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;

        b.dropping = false;
        b.squash = 0;
        b.grabbed = true;
        dragRef.current = {
          id,
          pointerId: e.pointerId,
          offsetX: b.x - px,
          offsetY: b.y - py,
          lastTime: performance.now(),
          startX: e.clientX,
          startY: e.clientY,
          moved: false,
          vx: 0,
          vy: 0,
        };
      },
      [navigate, reducedMotion]
    );

    // Flat editorial tokens crafted for #111111 dark ground — zero pill enclosures or shadows
    const getBodyInnerClassName = (variant: PlaygroundItemDef["variant"]) => {
      const base =
        "hero-phys-breathe w-full h-full flex flex-col items-center justify-center transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]";
      switch (variant) {
        case "obsidian":
          return `${base} rounded-full bg-[#111111] text-[#F5F4F0] border border-[#F5F4F0]/35 ring-2 ring-[#111111] hover:bg-[#F5F4F0] hover:text-[#111111] hover:border-[#111111]`;
        case "chalk":
          return `${base} rounded-full bg-[#F5F4F0] text-[#111111] ring-4 ring-[#111111] hover:bg-[#111111] hover:text-[#F5F4F0] hover:ring-[#F5F4F0]/40`;
        case "paper":
          return `${base} rounded-full bg-[#1A1A1A] text-[#F5F4F0] border border-[#F5F4F0]/22 ring-2 ring-[#111111] hover:bg-[#F5F4F0] hover:text-[#111111] hover:border-[#111111]`;
        case "word-serif":
          return `${base} bg-transparent text-[#F5F4F0]`;
        case "word-light":
          return `${base} bg-transparent text-[#F5F4F0]`;
        case "word-sans":
          return `${base} bg-transparent text-[#F5F4F0]`;
      }
    };

    return (
      <div
        ref={stageRef}
        onPointerDown={handleStageClick}
        className="absolute inset-0 overflow-hidden"
        style={{ touchAction: "pan-y" }}
      >
        {/* Crisp warm-paper hairline shockwave & landing impact rings */}
        {ripples.map((rp) => (
          <span
            key={rp.id}
            aria-hidden="true"
            className={`pointer-events-none absolute rounded-full border ${
              rp.kind === "impact"
                ? "hero-impact-ripple border-[#F5F4F0]/45"
                : "hero-shockwave-ring border-[#F5F4F0]/35"
            }`}
            style={{
              left: rp.x,
              top: rp.y,
            }}
          />
        ))}

        {/* Interactive physics bodies */}
        {ITEMS.map((item, idx) => {
          const isProject = item.kind === "project";
          const sizeDesktop = item.radiusDesktop * 2;
          const sizeMobile = item.radiusMobile * 2;
          const isShown = entered || reducedMotion;

          return (
            <div
              key={item.id}
              ref={(el) => {
                elRefs.current[item.id] = el;
              }}
              data-phys-body={item.id}
              role={isProject ? "link" : undefined}
              tabIndex={isProject ? 0 : undefined}
              aria-label={
                isProject
                  ? `Open project ${item.label}: ${item.sublabel}`
                  : `${item.label} — drag and throw`
              }
              onPointerDown={handleBodyPointerDown(item.id)}
              onKeyDown={(e) => {
                if (isProject && item.href && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  navigate(item.href);
                }
              }}
              className={`absolute top-0 left-0 select-none touch-none will-change-transform cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5F4F0] ${
                isProject ? "z-20" : "mix-blend-difference"
              } ${
                item.hideOnMobile ? "hidden md:block" : ""
              }`}
              style={{
                width: `clamp(${sizeMobile}px, min(${(sizeDesktop / 14).toFixed(2)}vw, 18svh), ${sizeDesktop}px)`,
                height: isProject
                  ? `clamp(${sizeMobile}px, min(${(sizeDesktop / 14).toFixed(2)}vw, 18svh), ${sizeDesktop}px)`
                  : "auto",
              }}
            >
              <div
                className="w-full h-full"
                style={{
                  opacity: isShown ? 1 : 0,
                  transition: reducedMotion
                    ? "none"
                    : `opacity 420ms cubic-bezier(0.22, 1, 0.36, 1) ${idx * 45}ms`,
                }}
              >
                <div
                  className={getBodyInnerClassName(item.variant)}
                  style={{ animationDelay: `${item.breathDelay}s` }}
                >
                  {item.id === "proj-02" && !reducedMotion && (
                    <span
                      aria-hidden="true"
                      className={`hero-drag-cue-ring pointer-events-none absolute inset-0 rounded-full border border-[#F5F4F0]/55 transition-opacity duration-500 ${
                        hasInteracted ? "opacity-0" : "opacity-100"
                      }`}
                    />
                  )}
                  {item.kind === "project" && (
                    <>
                      <span className="font-mono tabular-nums text-[10px] sm:text-[10.5px] tracking-[0.14em] opacity-75 leading-none mb-1">
                        {item.label}
                      </span>
                      <span className="font-editorial-italic italic text-[13px] sm:text-[16px] leading-none tracking-[-0.01em] whitespace-nowrap">
                        {item.sublabel}
                      </span>
                    </>
                  )}
                  {item.kind === "word" && item.variant === "word-light" && (
                    <span className="font-editorial-italic italic text-[22px] sm:text-[28px] lg:text-[38px] leading-none tracking-[-0.02em] whitespace-nowrap">
                      {item.label}
                    </span>
                  )}
                  {item.kind === "word" && item.variant === "word-serif" && (
                    <span className="font-editorial-italic italic text-[21px] sm:text-[26px] lg:text-[34px] leading-none tracking-[-0.02em] whitespace-nowrap">
                      {item.label}
                    </span>
                  )}
                  {item.kind === "word" && item.variant === "word-sans" && (
                    <span
                      className="text-[17px] sm:text-[20px] lg:text-[26px] leading-none tracking-[-0.03em] whitespace-nowrap"
                      style={{
                        fontFamily: "var(--font-sans)",
                        fontWeight: 200,
                        fontVariationSettings: "'wght' 200",
                      }}
                    >
                      {item.label}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* Whisper-quiet unboxed drag affordance in the solid #111111 bottom strip; disappears after first drag */}
        {!reducedMotion && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[max(26px,calc(env(safe-area-inset-bottom,14px)+12px))] z-30 hidden sm:inline-block text-[10.5px] uppercase tracking-[0.18em] text-[#F5F4F0]/50 whitespace-nowrap transition-opacity duration-500 ${
              entered && !hasInteracted ? "opacity-100" : "opacity-0"
            }`}
            style={{
              fontFamily: "var(--font-sans)",
              fontWeight: 350,
            }}
          >
            Drag to move
          </span>
        )}
      </div>
    );
  }
);

HeroPlayground.displayName = "HeroPlayground";
