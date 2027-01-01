/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useEffect, useCallback } from "react";
import { useReducedMotion } from "../hooks/useReducedMotion";

export interface ConceptWord {
  id: string;
  text: string;
  type: "sans" | "serif";
}

// 8 carefully curated concepts bridging mathematics, distributed systems, and tactile interfaces
export const CONCEPTS: readonly ConceptWord[] = [
  { id: "01", text: "Mathematics", type: "sans" },
  { id: "02", text: "Deterministic logic", type: "serif" },
  { id: "03", text: "Distributed systems", type: "sans" },
  { id: "04", text: "Fault tolerance", type: "serif" },
  { id: "05", text: "Invariant state", type: "sans" },
  { id: "06", text: "Tactile interfaces", type: "serif" },
  { id: "07", text: "Calm feedback", type: "sans" },
  { id: "08", text: "React", type: "serif" },
] as const;

// 8 concepts repeated twice = 16 items per group (ensures seamless infinite span across ultrawide monitors)
const GROUP_CONCEPTS = [...CONCEPTS, ...CONCEPTS] as const;

export function WordBand() {
  const shouldReduceMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const group1Ref = useRef<HTMLDivElement>(null);

  const [isOnScreen, setIsOnScreen] = useState(true);
  const [isTabVisible, setIsTabVisible] = useState(true);
  const [isManualPaused, setIsManualPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [computedDuration, setComputedDuration] = useState<number>(140);

  // Drag interaction refs (avoids re-renders during high-frequency gesture scrub)
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartOffsetRef = useRef(0);
  const hasMovedRef = useRef(false);

  // Measure group width and compute duration
  const measure = useCallback(() => {
    if (!group1Ref.current || !sectionRef.current) return;
    const width = group1Ref.current.getBoundingClientRect().width;
    if (width <= 0) return;

    const speed = window.innerWidth >= 768 ? 55 : 40;
    const duration = width / speed;
    setComputedDuration(duration);
    sectionRef.current.style.setProperty("--wb-duration", `${duration}s`);
    sectionRef.current.setAttribute("data-wb-duration", duration.toFixed(2));
  }, []);

  // Compute duration on mount, fonts.ready, and debounced resize (200ms)
  useEffect(() => {
    if (shouldReduceMotion) return;

    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    const handleResize = () => {
      if (timeoutId !== null) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        measure();
      }, 200);
    };

    measure();

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready
        .then(() => {
          measure();
        })
        .catch(() => {});
    }

    window.addEventListener("resize", handleResize, { passive: true });

    return () => {
      if (timeoutId !== null) clearTimeout(timeoutId);
      window.removeEventListener("resize", handleResize);
    };
  }, [measure, shouldReduceMotion]);

  // Pause when off-screen via IntersectionObserver
  useEffect(() => {
    if (shouldReduceMotion || !sectionRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setIsOnScreen(entry ? entry.isIntersecting : true);
      },
      { threshold: 0 }
    );

    observer.observe(sectionRef.current);

    return () => {
      observer.disconnect();
    };
  }, [shouldReduceMotion]);

  // Pause when tab is hidden
  useEffect(() => {
    if (shouldReduceMotion) return;

    const handleVisibilityChange = () => {
      setIsTabVisible(document.visibilityState !== "hidden");
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [shouldReduceMotion]);

  // Toggle pause/play
  const togglePause = useCallback(() => {
    setIsManualPaused((prev) => !prev);
  }, []);

  // Keyboard accessibility: Space or Enter to toggle pause/play
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        togglePause();
      }
    },
    [togglePause]
  );

  // Direct touch & pointer drag scrubbing with seamless CSS loop resumption
  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (e.button !== 0 || shouldReduceMotion) return;
      const track = trackRef.current;
      if (!track || !group1Ref.current) return;

      isDraggingRef.current = true;
      setIsDragging(true);
      dragStartXRef.current = e.clientX;
      hasMovedRef.current = false;

      // Extract current pixel offset via matrix
      const style = window.getComputedStyle(track);
      const matrix = new DOMMatrixReadOnly(style.transform);
      dragStartOffsetRef.current = matrix.m41 || 0;

      track.style.animationPlayState = "paused";
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    },
    [shouldReduceMotion]
  );

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    const track = trackRef.current;
    if (!track || !group1Ref.current) return;

    const delta = e.clientX - dragStartXRef.current;
    if (Math.abs(delta) > 4) {
      hasMovedRef.current = true;
    }

    const groupW = group1Ref.current.offsetWidth;
    if (groupW <= 0) return;

    // Direct 1:1 scrub position normalized to [-groupW, 0]
    let newX = dragStartOffsetRef.current + delta;
    newX = ((newX % groupW) - groupW) % groupW;

    track.style.animation = "none";
    track.style.transform = `translate3d(${newX}px, 0, 0)`;
  }, []);

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setIsDragging(false);

      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}

      const track = trackRef.current;
      if (!track || !group1Ref.current) return;

      if (hasMovedRef.current) {
        // Resynchronize CSS animation from dragged offset
        const groupW = group1Ref.current.offsetWidth;
        const speed = window.innerWidth >= 768 ? 55 : 40;
        const duration = groupW / speed;

        const style = window.getComputedStyle(track);
        const matrix = new DOMMatrixReadOnly(style.transform);
        const currentX = matrix.m41 || 0;

        const norm = Math.abs(((currentX % groupW) - groupW) % groupW);
        const progress = groupW > 0 ? norm / groupW : 0;
        const newDelay = -progress * duration;

        track.style.transform = "";
        track.style.animation = "";
        track.style.animationDelay = `${newDelay}s`;
        track.style.animationPlayState = isManualPaused ? "paused" : "running";
      } else {
        // Tap/click without drag: toggle pause/play
        togglePause();
      }
    },
    [isManualPaused, togglePause]
  );

  // Running state determines will-change: transform and animation-play-state
  const isRunning = isOnScreen && isTabVisible && !isManualPaused && !isDragging;

  if (shouldReduceMotion) {
    return (
      <section
        ref={sectionRef}
        data-theme="light"
        aria-label="Conceptual invariants"
        className="word-band-section relative w-full bg-[var(--bg,#F5F4F0)]"
        style={{
          position: "static",
          paddingBlock: "clamp(48px, 8vw, 112px)",
          cursor: "default",
        }}
      >
        <div className="max-w-[1600px] mx-auto px-6 md:px-12 mb-6 sm:mb-8 flex items-baseline justify-between pb-4">
          <span className="font-mono text-[10px] sm:text-xs tracking-[0.1em] text-[var(--ink-muted,#8A8985)] uppercase">
            [ 08 CONCEPTS · SYSTEMS & SURFACES ]
          </span>
          <span className="font-mono text-[10px] sm:text-xs tracking-[0.1em] text-[var(--ink-muted,#8A8985)] uppercase">
            [ STATIC VIEW ]
          </span>
        </div>

        <div className="word-band-wrapper max-w-[1600px] mx-auto px-6 md:px-12">
          <div
            className="flex flex-wrap items-baseline text-left font-normal"
            style={{
              fontSize: "clamp(2.5rem, 7vw, 7.5rem)",
              color: "var(--ink)",
              gap: "0.4em 0.8em",
            }}
          >
            {CONCEPTS.map((concept) => (
              <span
                key={concept.id}
                className={`inline-flex items-baseline ${
                  concept.type === "sans" ? "word-band-word-odd" : "word-band-word-even"
                }`}
              >
                <span className="word-band-index">{concept.id}</span>
                {concept.text}
              </span>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      data-theme="light"
      tabIndex={0}
      role="region"
      aria-label="Conceptual invariants marquee. Drag to scrub, click or space to pause."
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`word-band-section relative w-full bg-[var(--bg,#F5F4F0)] select-none focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--ink)] ${
        isDragging ? "is-dragging" : ""
      }`}
      style={{
        position: "static",
        paddingBlock: "clamp(52px, 8vw, 116px)",
      }}
    >
      {/* Editorial Micro Header */}
      <div className="max-w-[1600px] mx-auto px-6 md:px-12 mb-4 sm:mb-6 flex flex-wrap items-center justify-between gap-3 pb-3 pointer-events-none">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--ink)] opacity-60" />
          <span className="font-mono text-[10px] sm:text-xs tracking-[0.12em] text-[var(--ink-muted,#8A8985)] uppercase">
            [ 08 CONCEPTS · SYSTEMS & SURFACES ]
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden sm:inline font-mono text-[10px] tracking-[0.1em] text-[var(--ink-muted,#8A8985)] uppercase">
            [ DRAG TO SCRUB ]
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              togglePause();
            }}
            aria-label={isManualPaused ? "Resume marquee" : "Pause marquee"}
            className="pointer-events-auto font-mono text-[10px] sm:text-xs tracking-[0.12em] px-2 py-0.5 rounded border border-[var(--ink,#141414)]/20 hover:border-[var(--ink)] transition-colors text-[var(--ink)] uppercase"
          >
            {isManualPaused ? "▶ RESUME" : "❚❚ PAUSE"}
          </button>
        </div>
      </div>

      {/* Kinetic Typography Marquee Track with Edge Vignette Mask */}
      <div className="word-band-wrapper">
        <div
          ref={trackRef}
          className={`word-band-track ${isHovered ? "has-hover is-hover-pausable" : ""}`}
          style={{
            willChange: isRunning ? "transform" : "auto",
            animationPlayState: isRunning ? undefined : "paused",
          }}
        >
          {/* Group 1 (measured for exact width) */}
          <div ref={group1Ref} className="word-band-group">
            {GROUP_CONCEPTS.map((concept, idx) => (
              <span
                key={`g1-${concept.id}-${idx}`}
                className={`word-band-item ${
                  concept.type === "sans" ? "word-band-word-odd" : "word-band-word-even"
                }`}
              >
                <span className="word-band-index">{concept.id}</span>
                {concept.text}
              </span>
            ))}
          </div>

          {/* Group 2 (identical clone for seamless loop) */}
          <div className="word-band-group" aria-hidden="true">
            {GROUP_CONCEPTS.map((concept, idx) => (
              <span
                key={`g2-${concept.id}-${idx}`}
                className={`word-band-item ${
                  concept.type === "sans" ? "word-band-word-odd" : "word-band-word-even"
                }`}
              >
                <span className="word-band-index">{concept.id}</span>
                {concept.text}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default WordBand;
