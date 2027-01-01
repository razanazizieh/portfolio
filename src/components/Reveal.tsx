/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { type ReactNode, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { getLenis } from "../lib/lenis";
import { useRouteRevealed } from "./RouteCurtain";

export const REVEAL_EASE = [0.22, 1, 0.36, 1] as const;
export const REVEAL_LINE_DURATION = 0.9;
export const REVEAL_ITEM_DURATION = 0.9;
export const REVEAL_MEDIA_DURATION = 1.0;
export const REVEAL_STAGGER = 0.07; // 70ms stagger
export const REVEAL_THRESHOLD = 0.15;
export const REVEAL_ROOT_MARGIN = "0px 0px -10% 0px";
export const REVEAL_SAFETY_MS = 1200;

/**
 * Shared reveal trigger hook.
 * - Runs on desktop AND mobile (never disabled by viewport size).
 * - Only prefers-reduced-motion disables movement and shows content immediately.
 * - Primary trigger: IntersectionObserver (threshold: 0.15, rootMargin: "0px 0px -10% 0px"), runs once.
 * - Safety: if a reveal has not fired 1.2s after its element enters the viewport, shows it automatically.
 * - Optional `controlled`: when provided (e.g. inside the fixed curtain Footer behind Contact),
 *   reveals when `controlled` turns true instead of observing fixed coordinates at scrollY=0.
 */
export function useRevealTrigger<T extends HTMLElement>(
  controlled?: boolean
): { ref: React.RefObject<T | null>; visible: boolean; reducedMotion: boolean } {
  const shouldReduceMotion = useReducedMotion();
  const routeRevealed = useRouteRevealed();
  const ref = useRef<T | null>(null);
  const [revealed, setRevealed] = useState<boolean>(
    () => shouldReduceMotion || Boolean(controlled)
  );

  useEffect(() => {
    if (shouldReduceMotion) {
      setRevealed(true);
      return;
    }

    if (typeof controlled === "boolean") {
      if (controlled) setRevealed(true);
      return;
    }

    if (revealed || !routeRevealed) return;

    const el = ref.current;
    if (!el || typeof window === "undefined") {
      setRevealed(true);
      return;
    }

    let done = false;
    let safetyTimer: ReturnType<typeof setTimeout> | null = null;
    let rafId: number | null = null;

    const trigger = () => {
      if (done) return;
      done = true;
      if (safetyTimer !== null) {
        clearTimeout(safetyTimer);
        safetyTimer = null;
      }
      primaryIo?.disconnect();
      safetyIo?.disconnect();
      setRevealed(true);
    };

    const startSafety = () => {
      if (done || safetyTimer !== null) return;
      safetyTimer = setTimeout(trigger, REVEAL_SAFETY_MS);
    };

    const checkRect = () => {
      if (done) return;
      const vh = window.innerHeight || 900;
      const rect = el.getBoundingClientRect();

      // If element has already been scrolled completely past above the viewport, show it immediately.
      if (rect.bottom <= 0) {
        trigger();
        return;
      }

      // Check viewport intersection (any pixel entered) to guarantee the 1.2s safety timer starts.
      if (rect.top < vh && rect.bottom > 0) {
        startSafety();

        // Also check the primary threshold against the inset bottom margin (-10%).
        const effectiveBottom = vh * 0.9;
        const visibleHeight = Math.min(rect.bottom, effectiveBottom) - Math.max(rect.top, 0);
        const targetHeight = Math.max(1, rect.height);
        if (visibleHeight > 0 && visibleHeight / targetHeight >= REVEAL_THRESHOLD) {
          trigger();
        }
      }
    };

    let primaryIo: IntersectionObserver | null = null;
    let safetyIo: IntersectionObserver | null = null;

    if (typeof IntersectionObserver !== "undefined") {
      primaryIo = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              trigger();
              return;
            }
          }
        },
        {
          threshold: REVEAL_THRESHOLD,
          rootMargin: REVEAL_ROOT_MARGIN,
        }
      );
      primaryIo.observe(el);

      safetyIo = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              startSafety();
            }
          }
        },
        { threshold: 0 }
      );
      safetyIo.observe(el);
    }

    const scheduleCheck = () => {
      if (done || rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        checkRect();
      });
    };

    checkRect();
    window.addEventListener("scroll", scheduleCheck, { passive: true });
    window.addEventListener("resize", scheduleCheck, { passive: true });

    const lenis = getLenis();
    if (lenis) {
      lenis.on("scroll", scheduleCheck);
    }

    return () => {
      if (safetyTimer !== null) clearTimeout(safetyTimer);
      if (rafId !== null) cancelAnimationFrame(rafId);
      primaryIo?.disconnect();
      safetyIo?.disconnect();
      window.removeEventListener("scroll", scheduleCheck);
      window.removeEventListener("resize", scheduleCheck);
      if (lenis) {
        lenis.off("scroll", scheduleCheck);
      }
    };
  }, [shouldReduceMotion, revealed, controlled, routeRevealed]);

  return {
    ref,
    visible: revealed || shouldReduceMotion,
    reducedMotion: shouldReduceMotion,
  };
}

export interface LineRevealProps {
  key?: React.Key;
  children: ReactNode;
  delay?: number;
  className?: string;
  innerClassName?: string;
  active?: boolean;
}

/**
 * Type 1: Text lines (headings, statements, paragraphs)
 * Rises from an overflow-hidden mask over 0.9s with cubic-bezier(0.22, 1, 0.36, 1).
 */
export function LineReveal({
  children,
  delay = 0,
  className = "",
  innerClassName = "",
  active,
}: LineRevealProps) {
  const { ref, visible, reducedMotion } = useRevealTrigger<HTMLSpanElement>(active);

  return (
    <span
      ref={ref}
      className={`block overflow-hidden py-[0.12em] -my-[0.12em] ${className}`}
    >
      <motion.span
        className={`block ${innerClassName}`}
        initial={reducedMotion ? false : { y: "105%" }}
        animate={{ y: visible ? "0%" : "105%" }}
        transition={
          reducedMotion
            ? { duration: 0 }
            : {
                duration: REVEAL_LINE_DURATION,
                delay,
                ease: REVEAL_EASE,
              }
        }
      >
        {children}
      </motion.span>
    </span>
  );
}

export interface ItemRevealProps {
  key?: React.Key;
  children: ReactNode;
  index?: number;
  delay?: number;
  className?: string;
  active?: boolean;
}

/**
 * Type 2: List items & metadata rows
 * Fades in and rises 24px with a 70ms stagger (`index * 0.07`).
 */
export function ItemReveal({
  children,
  index = 0,
  delay,
  className = "",
  active,
}: ItemRevealProps) {
  const { ref, visible, reducedMotion } = useRevealTrigger<HTMLDivElement>(active);
  const computedDelay = typeof delay === "number" ? delay : index * REVEAL_STAGGER;

  return (
    <motion.div
      ref={ref}
      className={className}
      initial={reducedMotion ? false : { opacity: 0, y: 24 }}
      animate={{
        opacity: visible ? 1 : 0,
        y: visible ? 0 : 24,
      }}
      transition={
        reducedMotion
          ? { duration: 0 }
          : {
              duration: REVEAL_ITEM_DURATION,
              delay: computedDelay,
              ease: REVEAL_EASE,
            }
      }
    >
      {children}
    </motion.div>
  );
}

export interface MediaRevealProps {
  key?: React.Key;
  children: ReactNode;
  delay?: number;
  className?: string;
  innerClassName?: string;
  active?: boolean;
}

/**
 * Type 3: Images and videos
 * Tactile matte print-settle entrance matching the portfolio's physical sheet/card physics:
 * the complete image frame pitches forward out of subtle perspective (rotateX 18deg -> 0,
 * scale 0.86 -> 1, y 56 -> 0) with a crisp inner counter-scale (1.08 -> 1) — zero blur,
 * zero clipping slit/bar, and unmistakably crafted across every light or dark screenshot.
 */
export function MediaReveal({
  children,
  delay = 0,
  className = "",
  innerClassName = "w-full h-full relative",
  active,
}: MediaRevealProps) {
  const { ref, visible, reducedMotion } = useRevealTrigger<HTMLDivElement>(active);

  return (
    <div
      ref={ref}
      className={className}
      style={reducedMotion ? undefined : { perspective: "1200px" }}
    >
      <motion.div
        className="w-full overflow-hidden"
        initial={
          reducedMotion
            ? false
            : { opacity: 0, y: 56, scale: 0.86, rotateX: 18 }
        }
        animate={
          reducedMotion
            ? { opacity: 1, y: 0, scale: 1, rotateX: 0 }
            : {
                opacity: visible ? 1 : 0,
                y: visible ? 0 : 56,
                scale: visible ? 1 : 0.86,
                rotateX: visible ? 0 : 18,
              }
        }
        transition={
          reducedMotion
            ? { duration: 0 }
            : {
                duration: 1.05,
                delay,
                ease: REVEAL_EASE,
                opacity: { duration: 0.5, delay, ease: REVEAL_EASE },
              }
        }
        style={
          reducedMotion
            ? undefined
            : {
                transformOrigin: "center bottom",
                willChange: "transform, opacity",
              }
        }
      >
        <motion.div
          className={innerClassName}
          initial={reducedMotion ? false : { scale: 1.08 }}
          animate={{ scale: visible ? 1 : 1.08 }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : {
                  duration: 1.15,
                  delay,
                  ease: REVEAL_EASE,
                }
          }
          style={reducedMotion ? undefined : { willChange: "transform" }}
        >
          {children}
        </motion.div>
      </motion.div>
    </div>
  );
}

export type RevealProps =
  | ({ type?: "line" } & LineRevealProps)
  | ({ type: "item" } & ItemRevealProps)
  | ({ type: "media" } & MediaRevealProps);

/**
 * Unified reusable Reveal component supporting "line" | "item" | "media".
 */
export function Reveal(props: RevealProps) {
  if (props.type === "item") {
    const { type: _type, ...rest } = props;
    return <ItemReveal {...rest} />;
  }
  if (props.type === "media") {
    const { type: _type, ...rest } = props;
    return <MediaReveal {...rest} />;
  }
  const { type: _type, ...rest } = props;
  return <LineReveal {...rest} />;
}

export default Reveal;
