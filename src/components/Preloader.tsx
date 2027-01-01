/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { lockScroll, unlockScroll } from "../lib/scrollLock";
import {
  ANIMATION_FAILSAFE,
  EXIT_DURATION,
  EXIT_START,
  LIFT,
  LIFT_START,
  PRELOADER_FAILSAFE,
  waitForPreloaderFonts,
} from "../lib/preloaderTiming";
import siteContent from "../content/site";

export interface PreloaderProps {
  onComplete?: () => void;
}

const STORAGE_KEY = "preloader_seen";

type PreloaderWindow = Window & {
  __appReady?: boolean;
  __appReadyTime?: number;
  __preloaderDurationMs?: number;
};

function dispatchAppReady(): void {
  if (typeof window === "undefined") return;
  const win = window as PreloaderWindow;
  if (!win.__appReady) {
    win.__appReady = true;
    win.__appReadyTime = performance.now();
    window.dispatchEvent(new CustomEvent("app:ready"));
  }
}

function isBackForwardNavigation(): boolean {
  try {
    const navEntry = performance.getEntriesByType("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    if (navEntry?.type === "back_forward") return true;
    if (
      (window.performance as unknown as { navigation?: { type: number } })
        ?.navigation?.type === 2
    ) {
      return true;
    }
  } catch {
    // safe fallback
  }
  return false;
}

function readPreloaderSeenSafe(): boolean | null {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return null;
  }
}

function writePreloaderSeenSafe(): boolean {
  try {
    sessionStorage.setItem(STORAGE_KEY, "true");
    return true;
  } catch {
    return false;
  }
}

function easeOutCubic(t: number): number {
  const c = t <= 0 ? 0 : t >= 1 ? 1 : t;
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Lightweight 2D-canvas 3D Möbius ribbon prelude matching HeroMathCanvas's form I.
 * Pure #F5F4F0 hairlines emerging from #111111 darkness with zero external deps.
 */
function SplashRibbonCanvas({
  started,
  exiting,
}: {
  started: boolean;
  exiting: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startedRef = useRef(started);
  const exitingRef = useRef(exiting);
  const startTimeRef = useRef<number | null>(null);
  const exitTimeRef = useRef<number | null>(null);

  useEffect(() => {
    startedRef.current = started;
    if (started && startTimeRef.current === null) {
      startTimeRef.current = performance.now();
    }
  }, [started]);

  useEffect(() => {
    exitingRef.current = exiting;
    if (exiting && exitTimeRef.current === null) {
      exitTimeRef.current = performance.now();
    }
  }, [exiting]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const STRANDS = 9;
    const SEGS = 84;
    const TWO_LOOP = Math.PI * 4;
    const projX = new Float32Array(SEGS);
    const projY = new Float32Array(SEGS);

    let width = 1;
    let height = 1;
    let rafId: number | null = null;
    let tStart = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (now: number) => {
      ctx.clearRect(0, 0, width, height);

      const elapsed = (now - tStart) / 1000;
      const inElapsed =
        startedRef.current && startTimeRef.current !== null
          ? (now - startTimeRef.current) / 1000
          : 0;
      const outElapsed =
        exitingRef.current && exitTimeRef.current !== null
          ? (now - exitTimeRef.current) / 1000
          : 0;

      const intro = easeOutCubic(Math.min(1, inElapsed / 0.95));
      const exitFade =
        exitingRef.current && exitTimeRef.current !== null
          ? 1 - easeOutCubic(Math.min(1, outElapsed / (EXIT_DURATION / 1000)))
          : 1;
      const alphaGlobal = intro * exitFade;

      if (alphaGlobal > 0.004) {
        const cx = width * 0.5;
        const cy = height * 0.5;
        const baseScale =
          Math.min(width, height) *
          (width < 768 ? 0.34 : 0.28) *
          (0.86 + 0.14 * intro + (1 - exitFade) * 0.24);

        const yaw = elapsed * 0.42 + (1 - exitFade) * 0.48;
        const pitch = 0.42 + Math.sin(elapsed * 0.5) * 0.14;
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        const cosP = Math.cos(pitch);
        const sinP = Math.sin(pitch);

        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        for (let s = 0; s < STRANDS; s++) {
          const v = (s / (STRANDS - 1) - 0.5) * 0.68;
          const isEdge = s === 0 || s === STRANDS - 1;

          for (let j = 0; j < SEGS; j++) {
            const t = (j / SEGS) * TWO_LOOP;
            const half = t * 0.5;
            const ring = 0.92 + v * Math.cos(half);
            const x0 = ring * Math.cos(t);
            const y0 = v * Math.sin(half) * 1.15;
            const z0 = ring * Math.sin(t);

            const x1 = x0 * cosY - z0 * sinY;
            const z1 = x0 * sinY + z0 * cosY;
            const y2 = y0 * cosP - z1 * sinP;
            const z2 = y0 * sinP + z1 * cosP;

            const persp = 2.65 / Math.max(0.45, 2.85 + z2);
            projX[j] = cx + x1 * baseScale * persp;
            projY[j] = cy + y2 * baseScale * persp;
          }

          ctx.beginPath();
          const last = SEGS - 1;
          ctx.moveTo((projX[last] + projX[0]) * 0.5, (projY[last] + projY[0]) * 0.5);
          for (let j = 0; j < SEGS; j++) {
            const next = (j + 1) % SEGS;
            ctx.quadraticCurveTo(
              projX[j],
              projY[j],
              (projX[j] + projX[next]) * 0.5,
              (projY[j] + projY[next]) * 0.5
            );
          }
          ctx.closePath();

          const strandAlpha = (isEdge ? 0.52 : 0.16 + (s / STRANDS) * 0.16) * alphaGlobal;
          ctx.lineWidth = isEdge ? 1.05 : 0.65;
          ctx.strokeStyle = `rgba(245, 244, 240, ${strandAlpha.toFixed(3)})`;
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    resize();
    tStart = performance.now();
    rafId = requestAnimationFrame(draw);
    window.addEventListener("resize", resize, { passive: true });

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 w-full h-full"
    />
  );
}

/**
 * Wordless Editorial Splash Screen
 * - Harmonizes seamlessly with the new Hero: matte #111111 ground, unbroken 3D Möbius ribbon
 *   in delicate #F5F4F0 hairlines, zero duplicated name
 * - Quiet diagonal editorial markers: top-left italic "I", bottom-right year
 * - Preserves app:ready sync, scroll lock safety, font wait, instant skip, and upward curtain lift
 */
export function Preloader({ onComplete }: PreloaderProps) {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const isHome = location.pathname === "/";
  const hasCompletedRef = useRef(false);
  const hasAnimationStartedRef = useRef(false);
  const finishPreloaderRef = useRef<(() => void) | null>(null);
  const animFailsafeRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isVisible, setIsVisible] = useState(() => {
    if (typeof window === "undefined") return false;
    if (!isHome || shouldReduceMotion) return false;
    if (isBackForwardNavigation()) return false;

    const seen = readPreloaderSeenSafe();
    if (seen === null || seen === true) return false;
    return true;
  });

  const [isExiting, setIsExiting] = useState(false);
  const [isLifting, setIsLifting] = useState(false);
  const [animationStarted, setAnimationStarted] = useState(false);

  // Remove initial HTML preloader overlay placeholder if still present
  useEffect(() => {
    const initialOverlay = document.getElementById("preloader-overlay");
    if (initialOverlay) {
      initialOverlay.remove();
    }
  }, []);

  // Detect bfcache restore
  useEffect(() => {
    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        setIsVisible(false);
        unlockScroll("preloader");
        dispatchAppReady();
      }
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  useEffect(() => {
    const notifyComplete = () => {
      if (!hasCompletedRef.current) {
        hasCompletedRef.current = true;
        if (onComplete) onComplete();
      }
    };

    if (!isHome) {
      unlockScroll("preloader");
      return;
    }

    if (shouldReduceMotion || !isVisible) {
      if (shouldReduceMotion && isVisible) {
        setIsVisible(false);
      }
      dispatchAppReady();
      unlockScroll("preloader");
      notifyComplete();
      return;
    }

    if (!writePreloaderSeenSafe()) {
      setIsVisible(false);
      dispatchAppReady();
      unlockScroll("preloader");
      notifyComplete();
      return;
    }

    lockScroll("preloader");

    let cancelled = false;
    let hasStartedLift = false;
    let hasFinished = false;
    let sequenceStartPerf: number | null = null;
    const mountDeadline = Date.now() + PRELOADER_FAILSAFE;

    let exitTimer: ReturnType<typeof setTimeout> | null = null;
    let liftTimer: ReturnType<typeof setTimeout> | null = null;
    let completeTimer: ReturnType<typeof setTimeout> | null = null;
    let failsafeTimer: ReturnType<typeof setTimeout> | null = null;

    const removeSkipListeners = () => {
      window.removeEventListener("click", handleSkip);
      window.removeEventListener("wheel", handleSkip);
      window.removeEventListener("touchstart", handleSkip);
      window.removeEventListener("keydown", handleSkip);
    };

    const clearAnimFailsafe = () => {
      if (animFailsafeRef.current !== null) {
        clearTimeout(animFailsafeRef.current);
        animFailsafeRef.current = null;
      }
    };

    const finishPreloader = () => {
      if (hasFinished || cancelled) return;
      hasFinished = true;

      if (exitTimer !== null) clearTimeout(exitTimer);
      if (liftTimer !== null) clearTimeout(liftTimer);
      if (completeTimer !== null) clearTimeout(completeTimer);
      if (failsafeTimer !== null) clearTimeout(failsafeTimer);
      clearAnimFailsafe();
      removeSkipListeners();

      if (sequenceStartPerf !== null && typeof window !== "undefined") {
        (window as PreloaderWindow).__preloaderDurationMs = Math.round(
          performance.now() - sequenceStartPerf
        );
      }

      const initialOverlay = document.getElementById("preloader-overlay");
      if (initialOverlay) initialOverlay.remove();

      dispatchAppReady();
      setIsVisible(false);
      unlockScroll("preloader");
      notifyComplete();
    };

    finishPreloaderRef.current = finishPreloader;

    const startLift = () => {
      if (hasStartedLift || hasFinished || cancelled) return;
      hasStartedLift = true;

      if (exitTimer !== null) {
        clearTimeout(exitTimer);
        exitTimer = null;
      }
      if (liftTimer !== null) {
        clearTimeout(liftTimer);
        liftTimer = null;
      }
      clearAnimFailsafe();
      removeSkipListeners();

      if (failsafeTimer !== null) {
        clearTimeout(failsafeTimer);
        failsafeTimer = null;
      }
      unlockScroll("preloader");
      setIsExiting(true);
      dispatchAppReady();
      setIsLifting(true);

      completeTimer = setTimeout(finishPreloader, LIFT);
    };

    function handleSkip() {
      startLift();
    }

    const checkDeadline = () => {
      if (Date.now() >= mountDeadline) {
        finishPreloader();
      }
    };

    window.addEventListener("click", handleSkip);
    window.addEventListener("wheel", handleSkip, { passive: true });
    window.addEventListener("touchstart", handleSkip, { passive: true });
    window.addEventListener("keydown", handleSkip);
    document.addEventListener("visibilitychange", checkDeadline);
    window.addEventListener("pageshow", checkDeadline);

    animFailsafeRef.current = setTimeout(() => {
      if (!hasAnimationStartedRef.current) {
        finishPreloader();
      }
    }, ANIMATION_FAILSAFE);

    failsafeTimer = setTimeout(finishPreloader, PRELOADER_FAILSAFE);

    try {
      waitForPreloaderFonts()
        .then(() => {
          if (cancelled || hasFinished || hasStartedLift) return;
          if (Date.now() >= mountDeadline) {
            finishPreloader();
            return;
          }

          hasAnimationStartedRef.current = true;
          clearAnimFailsafe();
          sequenceStartPerf = performance.now();
          setAnimationStarted(true);

          exitTimer = setTimeout(() => {
            if (!cancelled && !hasFinished) {
              setIsExiting(true);
            }
          }, EXIT_START);

          liftTimer = setTimeout(startLift, LIFT_START);
        })
        .catch(() => {
          finishPreloader();
        });
    } catch {
      finishPreloader();
    }

    return () => {
      cancelled = true;
      finishPreloaderRef.current = null;
      if (exitTimer !== null) clearTimeout(exitTimer);
      if (liftTimer !== null) clearTimeout(liftTimer);
      if (completeTimer !== null) clearTimeout(completeTimer);
      if (failsafeTimer !== null) clearTimeout(failsafeTimer);
      clearAnimFailsafe();
      removeSkipListeners();
      document.removeEventListener("visibilitychange", checkDeadline);
      window.removeEventListener("pageshow", checkDeadline);
      unlockScroll("preloader");
    };
  }, [isHome, isVisible, shouldReduceMotion, onComplete]);

  if (!isHome || !isVisible) return null;

  const metaOpacity = !animationStarted ? 0 : isExiting ? 0 : 1;

  return (
    <div
      role="status"
      aria-label="Loading portfolio"
      aria-hidden={isLifting || !isVisible}
      className={`fixed inset-0 z-[2000] bg-[#111111] text-[#F5F4F0] select-none preloader-overlay overflow-hidden transition-transform ${
        isLifting
          ? "pointer-events-none -translate-y-full"
          : "pointer-events-auto translate-y-0"
      }`}
      style={{
        transitionDuration: `${LIFT}ms`,
        transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      {/* Live miniature 3D Möbius ribbon echoing Hero form I */}
      <SplashRibbonCanvas started={animationStarted} exiting={isExiting} />

      {/* Quiet diagonal editorial frame echoing Hero's asymmetric grid (no name) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[clamp(32px,6svh,56px)] px-6 md:px-12 transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ opacity: metaOpacity }}
      >
        <div className="w-full max-w-[1600px] mx-auto flex items-center justify-between">
          <span
            className="text-[14px] italic leading-none text-[#F5F4F0]/55"
            style={{ fontFamily: "var(--font-serif)", fontWeight: 400 }}
          >
            I
          </span>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-[max(24px,env(safe-area-inset-bottom))] md:bottom-[clamp(28px,5svh,48px)] px-6 md:px-12 transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ opacity: metaOpacity }}
      >
        <div className="w-full max-w-[1600px] mx-auto flex items-center justify-end">
          <span
            className="text-[11px] font-normal tracking-[0.18em] leading-none text-[#F5F4F0]/45 tabular-nums"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            {siteContent.footer.year}
          </span>
        </div>
      </div>
    </div>
  );
}

export default Preloader;
