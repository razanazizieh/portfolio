/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef } from "react";
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from "motion/react";
import { useReducedMotion } from "../hooks/useReducedMotion";

const KEYWORDS = [
  "High performance",
  "Scalable architecture",
  "System design",
  "Clean code",
  "Accessibility",
  "Responsive design",
  "State management",
  "API integration",
  "Distributed systems",
  "Fault tolerance",
  "Design systems",
  "Maintainability",
] as const;

const BASE_SPEED_PCT_PER_SEC = 1.1;

/**
 * Continuous velocity-reactive keyword marquee strip placed between Work and Statement.
 * - Large thin Inter (#111111 on #F5F4F0), zero divider lines or borders
 * - Drifts continuously and speeds up or reverses smoothly with scroll velocity
 * - Renders statically under prefers-reduced-motion
 */
export function KeywordMarquee() {
  const shouldReduceMotion = useReducedMotion();
  const baseX = useMotionValue(0);
  const directionRef = useRef(1);

  const { scrollY } = useScroll();
  const scrollVelocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(scrollVelocity, {
    damping: 50,
    stiffness: 320,
  });

  useAnimationFrame((_, delta) => {
    if (shouldReduceMotion) return;

    const dt = Math.min(delta, 64) / 1000;
    const rawV = smoothVelocity.get();

    // Flip direction naturally with scroll direction when velocity is meaningful
    if (rawV < -20) {
      directionRef.current = -1;
    } else if (rawV > 20) {
      directionRef.current = 1;
    }

    const boost = Math.min(Math.abs(rawV) / 180, 12);
    const speed = BASE_SPEED_PCT_PER_SEC + boost;

    let next = baseX.get() - directionRef.current * speed * dt;
    // Wrap seamlessly between -50% and 0% across two identical halves
    if (next <= -50) {
      next += 50;
    } else if (next > 0) {
      next -= 50;
    }

    baseX.set(next);
  });

  const x = useTransform(baseX, (v) => `${v}%`);

  const textStyle: React.CSSProperties = {
    fontFamily: "var(--font-sans)",
    fontWeight: 200,
    fontVariationSettings: "'wght' 200",
    fontSize: "clamp(2.75rem, 6.5vw, 6.25rem)",
    lineHeight: 1.0,
    letterSpacing: "-0.04em",
  };

  if (shouldReduceMotion) {
    return (
      <section
        data-theme="light"
        aria-label="Core disciplines"
        className="relative z-10 w-full bg-[#F5F4F0] text-[#111111] py-14 md:py-20 overflow-hidden"
      >
        <div
          style={textStyle}
          className="w-full max-w-[1600px] mx-auto px-6 sm:px-12 md:px-16 lg:px-20 flex flex-wrap items-center justify-between gap-x-10 gap-y-4 select-none"
        >
          {KEYWORDS.map((word) => (
            <span key={word}>{word}</span>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      data-theme="light"
      aria-label="Core disciplines"
      className="relative z-10 w-full bg-[#F5F4F0] text-[#111111] py-14 md:py-20 overflow-hidden select-none"
    >
      <motion.div
        style={{ x, willChange: "transform" }}
        className="flex flex-nowrap w-max"
      >
        {[0, 1].map((dup) => (
          <div
            key={dup}
            aria-hidden={dup === 1 ? true : undefined}
            style={textStyle}
            className="flex flex-nowrap items-center gap-14 md:gap-24 pr-14 md:pr-24 shrink-0"
          >
            {KEYWORDS.map((word) => (
              <span key={`${dup}-${word}`} className="whitespace-nowrap">
                {word}
              </span>
            ))}
          </div>
        ))}
      </motion.div>
    </section>
  );
}

export default KeywordMarquee;
