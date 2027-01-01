/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from "react";
import { motion } from "motion/react";

export interface HeroSplashProps {
  /** Called right as the dark shutter begins opening so Hero & Nav choreograph seamlessly */
  onRevealStart: () => void;
  /** Called after the shutter finishes exiting so the overlay unmounts cleanly */
  onComplete: () => void;
}

const EASE_SILK: [number, number, number, number] = [0.76, 0, 0.24, 1];
const EASE_EDITORIAL: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Luxury Editorial Splash Curtain (~1.15s total, zero spinners, zero fake counters):
 * - Matches the #111111 dark bookend world seamlessly on first paint.
 * - "Razan Azizieh" (Inter Tight 200 + Instrument Serif italic) rises out of a crisp
 *   baseline mask above a razor-thin hairline scored with a single crisp #F5F4F0 filament.
 * - Opens upward via a silk clip-path shutter wipe revealing the already-live Hero canvas.
 */
export function HeroSplash({ onRevealStart, onComplete }: HeroSplashProps) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const startExitTimer = window.setTimeout(() => {
      setExiting(true);
      onRevealStart();
    }, 760);

    const unmountTimer = window.setTimeout(() => {
      onComplete();
    }, 1520);

    return () => {
      window.clearTimeout(startExitTimer);
      window.clearTimeout(unmountTimer);
    };
  }, [onRevealStart, onComplete]);

  return (
    <motion.div
      aria-hidden="true"
      initial={{ clipPath: "inset(0% 0% 0% 0%)" }}
      animate={{
        clipPath: exiting ? "inset(0% 0% 100% 0%)" : "inset(0% 0% 0% 0%)",
      }}
      transition={{ duration: 0.72, ease: EASE_SILK }}
      className={`fixed inset-0 z-[1200] bg-[#111111] text-[#F5F4F0] flex flex-col items-center justify-center px-6 select-none ${
        exiting ? "pointer-events-none" : "pointer-events-auto"
      }`}
    >
      <div className="w-full max-w-[680px] flex flex-col items-center">
        {/* Monumental masked name lockup */}
        <motion.div
          animate={exiting ? { y: -22, opacity: 0 } : { y: 0, opacity: 1 }}
          transition={{ duration: 0.42, ease: EASE_EDITORIAL }}
          className="overflow-hidden py-1 mb-5"
        >
          <motion.div
            initial={{ y: "108%" }}
            animate={{ y: "0%" }}
            transition={{ duration: 0.62, ease: EASE_EDITORIAL, delay: 0.04 }}
            className="flex flex-wrap items-baseline justify-center gap-x-4 sm:gap-x-6 leading-none"
          >
            <span
              className="text-[#F5F4F0]"
              style={{
                fontFamily: "var(--font-sans)",
                fontWeight: 200,
                fontVariationSettings: "'wght' 200",
                fontSize: "clamp(2.1rem, 5.2vw, 4.25rem)",
                letterSpacing: "-0.045em",
              }}
            >
              Razan
            </span>
            <span
              className="font-editorial-italic italic font-normal text-[#F5F4F0]"
              style={{
                fontSize: "clamp(2.3rem, 5.6vw, 4.65rem)",
                letterSpacing: "-0.02em",
              }}
            >
              Azizieh
            </span>
          </motion.div>
        </motion.div>

        {/* Razor hairline scored with a single warm-paper filament sweep */}
        <motion.div
          animate={{ opacity: exiting ? 0 : 1 }}
          transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
          className="relative w-full max-w-[300px] sm:max-w-[360px] h-[1px] bg-[#F5F4F0]/18 overflow-hidden"
        >
          <motion.span
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.62, ease: EASE_EDITORIAL, delay: 0.08 }}
            className="block w-full h-full origin-left bg-[#F5F4F0]"
          />
        </motion.div>

        {/* Quiet subtitle whisper */}
        <div className="overflow-hidden mt-4">
          <motion.span
            initial={{ y: "110%", opacity: 0 }}
            animate={
              exiting
                ? { y: "-110%", opacity: 0 }
                : { y: "0%", opacity: 1 }
            }
            transition={{
              duration: exiting ? 0.34 : 0.52,
              delay: exiting ? 0 : 0.16,
              ease: EASE_EDITORIAL,
            }}
            className="block text-[11px] uppercase tracking-[0.16em] text-[#F5F4F0]/55"
          >
            Distributed systems · Front &amp; back end
          </motion.span>
        </div>
      </div>
    </motion.div>
  );
}

export default HeroSplash;
