/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../hooks/useReducedMotion";

export interface StrokeNumProps {
  value: string;
  className?: string;
}

/**
 * Outlined index number that fills smoothly with #111111 ink
 * when its parent card enters the viewport.
 */
export function StrokeNum({ value, className = "" }: StrokeNumProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const [filled, setFilled] = useState(shouldReduceMotion);

  useEffect(() => {
    if (shouldReduceMotion) {
      setFilled(true);
      return;
    }

    const el = ref.current;
    if (!el || typeof window === "undefined") {
      setFilled(true);
      return;
    }

    const target = el.closest<HTMLElement>("article, header") ?? el;

    const checkRect = () => {
      const vh = window.innerHeight || 900;
      const rect = target.getBoundingClientRect();
      if (rect.top <= vh * 0.85 && rect.bottom > 0) {
        setFilled(true);
        return true;
      }
      return false;
    };

    if (checkRect()) return;

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setFilled(true);
            io?.disconnect();
          }
        },
        { threshold: 0.15 }
      );
      io.observe(target);
    }

    const onScroll = () => {
      if (checkRect()) {
        window.removeEventListener("scroll", onScroll);
        io?.disconnect();
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io?.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [shouldReduceMotion]);

  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={`work-stroke-num tabular-nums select-none leading-none ${
        filled ? "is-filled" : ""
      } ${className}`}
    >
      {value}
    </span>
  );
}

export default StrokeNum;
