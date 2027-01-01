/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import TS from "../components/TS";
import { useReducedMotion } from "../hooks/useReducedMotion";

const DIGITS = ["4", "0", "4"] as const;
const EASE_EDITORIAL = "cubic-bezier(0.22, 1, 0.36, 1)";

interface DigitBody {
  y: number;
  vy: number;
  angle: number;
  vAngle: number;
  squash: number;
  bounces: number;
  delayMs: number;
  settled: boolean;
  startTilt: number;
}

interface ImpactRipple {
  id: number;
  col: number;
}

/**
 * Minimalist 404 page matching the #111111 / #F5F4F0 Hero soul:
 * ONLY three elements — weighted-gravity-dropping "404" digits (in unified Inter Tight 800
 * echoing PORTFOLIO), one short calm sentence, and one clear primary CTA back home.
 * Clicking or tapping any digit gives it a crisp weighted hop.
 */
export default function NotFound() {
  const shouldReduceMotion = useReducedMotion();
  const digitRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const bodiesRef = useRef<DigitBody[]>([]);
  const startTimeRef = useRef<number>(0);
  const rippleCounterRef = useRef<number>(0);

  const [entered, setEntered] = useState(() => shouldReduceMotion);
  const [ripples, setRipples] = useState<ImpactRipple[]>([]);

  useLayoutEffect(() => {
    const origHtmlOverflow = document.documentElement.style.overflow;
    const origBodyOverflow = document.body.style.overflow;
    const origHtmlHeight = document.documentElement.style.height;
    const origBodyHeight = document.body.style.height;

    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.documentElement.style.height = "100dvh";
    document.body.style.height = "100dvh";
    document.body.dataset.chrome = "off";

    return () => {
      document.documentElement.style.overflow = origHtmlOverflow;
      document.body.style.overflow = origBodyOverflow;
      document.documentElement.style.height = origHtmlHeight;
      document.body.style.height = origBodyHeight;
      delete document.body.dataset.chrome;
    };
  }, []);

  const spawnRipple = useCallback((col: number) => {
    const id = ++rippleCounterRef.current;
    setRipples((prev) => [...prev.slice(-3), { id, col }]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 620);
  }, []);

  const applyDigitTransform = useCallback((idx: number, b: DigitBody) => {
    const el = digitRefs.current[idx];
    if (!el) return;
    const sx = 1 + b.squash;
    const sy = 1 - b.squash * 0.82;
    el.style.transform = `translate3d(0, ${b.y.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) rotate(${b.angle.toFixed(2)}deg)`;
  }, []);

  useEffect(() => {
    if (shouldReduceMotion) {
      setEntered(true);
      DIGITS.forEach((_, idx) => {
        const el = digitRefs.current[idx];
        if (el) el.style.transform = "";
      });
      return;
    }

    const r1 = requestAnimationFrame(() => setEntered(true));
    const vh = Math.max(420, window.innerHeight || 800);
    const dropStartOffset = -(vh * 0.72);
    startTimeRef.current = performance.now();

    const startTilts = [-15, 11, 17];
    bodiesRef.current = DIGITS.map((_, idx) => ({
      y: dropStartOffset - idx * 90,
      vy: 190,
      angle: startTilts[idx],
      vAngle: (idx % 2 === 0 ? 1 : -1) * 105,
      squash: 0,
      bounces: 0,
      delayMs: idx * 115,
      settled: false,
      startTilt: startTilts[idx],
    }));

    bodiesRef.current.forEach((b, idx) => applyDigitTransform(idx, b));

    let rafId: number | null = null;
    let lastTime = performance.now();
    let disposed = false;

    const step = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.032, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;
      const elapsed = now - startTimeRef.current;

      const bodies = bodiesRef.current;
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (b.settled || elapsed < b.delayMs) continue;

        // Decay squash briskly toward neutral
        if (Math.abs(b.squash) > 0.002) {
          b.squash *= Math.pow(0.75, dt * 60);
        } else {
          b.squash = 0;
        }

        // Real weighted gravity fall
        b.vy += 2650 * dt;
        b.y += b.vy * dt;

        // Gentle spring back toward upright angle once bounced
        if (b.bounces > 0) {
          b.vAngle += (0 - b.angle) * 28 * dt;
          b.vAngle *= Math.pow(0.84, dt * 60);
        } else {
          b.vAngle *= Math.pow(0.985, dt * 60);
        }
        b.angle += b.vAngle * dt;

        // Subtle vertical stretch during fast fall
        if (b.bounces === 0 && b.vy > 420) {
          const targetStretch = -Math.min(0.07, (b.vy - 420) / 16000);
          b.squash += (targetStretch - b.squash) * 0.25;
        }

        // Hit baseline shelf (y = 0)
        if (b.y >= 0 && b.vy > 0) {
          const impact = Math.abs(b.vy);
          b.y = 0;
          const isFirst = b.bounces === 0;
          const restitution = isFirst ? 0.42 : 0.28;
          b.vy = -impact * restitution;
          b.bounces += 1;

          b.squash = Math.min(0.22, impact / 4000);
          b.vAngle += (i % 2 === 0 ? -1 : 1) * Math.min(85, impact * 0.06);

          if (isFirst) {
            spawnRipple(i);
          }

          if (b.bounces >= 2 && Math.abs(b.vy) < 120) {
            b.y = 0;
            b.vy = 0;
            b.angle = 0;
            b.vAngle = 0;
            b.squash = 0;
            b.settled = true;
          }
        }

        applyDigitTransform(i, b);
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);

    return () => {
      disposed = true;
      cancelAnimationFrame(r1);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [applyDigitTransform, shouldReduceMotion, spawnRipple]);

  // Playful tactile hop when clicking/tapping any digit
  const handleDigitClick = useCallback(
    (idx: number) => {
      if (shouldReduceMotion) return;
      const b = bodiesRef.current[idx];
      if (!b) return;
      b.settled = false;
      b.bounces = 0;
      b.y = -2;
      b.vy = -680;
      b.vAngle = (idx % 2 === 0 ? -1 : 1) * 145;
      b.squash = -0.09;
      startTimeRef.current = performance.now() - 1000;
    },
    [shouldReduceMotion]
  );

  const revealFade = (delayMs: number): React.CSSProperties => ({
    opacity: entered || shouldReduceMotion ? 1 : 0,
    transform: entered || shouldReduceMotion ? "translate3d(0, 0, 0)" : "translate3d(0, 14px, 0)",
    transition: shouldReduceMotion
      ? "none"
      : `opacity 720ms ${EASE_EDITORIAL} ${delayMs}ms, transform 840ms ${EASE_EDITORIAL} ${delayMs}ms`,
  });

  return (
    <div
      data-theme="dark"
      className="fixed inset-0 w-full h-[100dvh] max-h-[100dvh] m-0 flex flex-col items-center justify-center bg-[#111111] text-[#F5F4F0] overflow-hidden z-[999] px-6 text-center"
    >
      <Helmet>
        <title>404 — Razan Azizieh</title>
        <meta name="description" content="This page doesn't exist." />
        <meta name="robots" content="noindex" />
      </Helmet>

      {/* 1. Weighted-gravity-dropping "404" in unified Inter Tight 800 echoing Hero PORTFOLIO */}
      <h1 className="sr-only">404 — Page not found</h1>
      <div
        aria-hidden="true"
        className="relative flex items-end justify-center gap-[0.015em] select-none leading-[0.82] mb-6 sm:mb-8"
        style={{
          fontSize: "clamp(6rem, min(28vw, 38svh), 21rem)",
        }}
      >
        {DIGITS.map((digit, idx) => (
          <div key={idx} className="relative flex items-end justify-center">
            <button
              ref={(el) => {
                digitRefs.current[idx] = el;
              }}
              type="button"
              onClick={() => handleDigitClick(idx)}
              tabIndex={-1}
              className="wordmark-button relative z-10 bg-transparent border-none p-0 text-[#F5F4F0] uppercase cursor-pointer will-change-transform origin-bottom focus:outline-none"
              style={{
                fontFamily: "var(--font-sans)",
                fontWeight: 800,
                fontVariationSettings: "'wght' 800",
                fontSize: "inherit",
                lineHeight: 0.82,
                letterSpacing: "-0.04em",
              }}
            >
              {digit}
            </button>

            {/* Hairline floor impact ripples under each falling digit */}
            {ripples
              .filter((rp) => rp.col === idx)
              .map((rp) => (
                <span
                  key={rp.id}
                  className="hero-impact-ripple pointer-events-none absolute left-1/2 bottom-0 rounded-full border border-[#F5F4F0]/45"
                />
              ))}
          </div>
        ))}
      </div>

      {/* 2. One short calm line */}
      <p
        className="m-0 mb-8 sm:mb-10 text-[#F5F4F0]/65 max-w-[30ch]"
        style={{
          fontFamily: "var(--font-sans)",
          fontWeight: 200,
          fontVariationSettings: "'wght' 200",
          fontSize: "clamp(15px, 1.5vw, 19px)",
          lineHeight: 1.4,
          letterSpacing: "-0.015em",
          ...revealFade(480),
        }}
      >
        This page doesn&apos;t exist.
      </p>

      {/* 3. One crisp primary CTA matching Hero monochrome identity */}
      <div style={revealFade(600)}>
        <Link
          to="/"
          aria-label="Back home"
          className="inline-flex items-center justify-center min-h-[48px] px-8 py-3 bg-[#F5F4F0] text-[#111111] border border-[#F5F4F0] hover:bg-transparent hover:text-[#F5F4F0] text-[var(--t-ui)] no-underline whitespace-nowrap transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5F4F0]"
          style={{
            fontFamily: "var(--font-sans)",
            fontWeight: 400,
            fontVariationSettings: "'wght' 400",
          }}
        >
          <TS>Back home</TS>
        </Link>
      </div>
    </div>
  );
}

export { NotFound };
