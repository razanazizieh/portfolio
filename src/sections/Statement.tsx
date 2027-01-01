/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from "react";
import {
  motion,
  useMotionValueEvent,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { useMediaQuery } from "../hooks/useMediaQuery";
import {
  ItemReveal,
  REVEAL_EASE,
  REVEAL_ITEM_DURATION,
} from "../components/Reveal";

interface StatementToken {
  text: string;
  italic?: boolean;
}

const STATEMENT_WORDS: StatementToken[] = [
  { text: "Logic" },
  { text: "is" },
  { text: "not" },
  { text: "just" },
  { text: "how" },
  { text: "code" },
  { text: "runs," },
  { text: "it's" },
  { text: "how" },
  { text: "the" },
  { text: "interface" },
  { text: "feels.", italic: true },
];

interface ScrubWordProps {
  key?: React.Key;
  word: StatementToken;
  index: number;
  total: number;
  progress: MotionValue<number>;
  reducedMotion: boolean;
}

function ScrubWord({
  word,
  index,
  total,
  progress,
  reducedMotion,
}: ScrubWordProps) {
  const spanStart = 0.05;
  const spanEnd = 0.68;
  const step = (spanEnd - spanStart) / Math.max(1, total);
  const start = spanStart + index * step;
  const end = Math.min(0.74, start + step * 1.45);

  const opacity = useTransform(
    progress,
    [start, end],
    reducedMotion ? [1, 1] : [0.15, 1]
  );

  return (
    <motion.span
      style={{ opacity }}
      className={
        word.italic
          ? "inline-block font-editorial-italic italic font-normal text-[1.06em] leading-none"
          : "inline-block"
      }
    >
      {word.text}
    </motion.span>
  );
}

const META_REVEAL_ON = 0.74;
const META_REVEAL_OFF = 0.56;
const META_STAGGER = 0.08;

const STATEMENT_META = [
  { label: "Focus", value: "Clarity & precision" },
  { label: "Craft", value: "Responsive feedback" },
  { label: "System", value: "Steady states" },
] as const;

const ENTRY_REVEAL_ON = 0.04;
const ENTRY_REVEAL_OFF = 0;

/**
 * Statement Section
 * - Hidden until the visitor actually scrolls into the section (never pre-revealed via safety timer)
 * - Philosophy label and oversized thin Inter statement rise cleanly from overflow masks on arrival
 * - Resets when scrolled back above so re-entry replays the reveal smoothly
 * - Words brighten word-by-word scrubbed by scroll on the sticky 250vh track, italic serif word last
 * - Metadata row reveals with an 80ms stagger after the statement finishes brightening on desktop
 * - #F5F4F0 / #111111 only, no divider lines, arrows, or underlines
 */
export function Statement() {
  const trackRef = useRef<HTMLElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [statementRevealed, setStatementRevealed] = useState<boolean>(shouldReduceMotion);
  const [metaRevealed, setMetaRevealed] = useState<boolean>(shouldReduceMotion);

  // Separate arrival progress so the section reveals right as the visitor enters it
  const { scrollYProgress: entryProgress } = useScroll({
    target: trackRef,
    offset: ["start 0.78", "end 0.15"],
  });

  // Sticky scrub progress for word-by-word brightening & metadata reveal
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: isDesktop ? ["start start", "end end"] : ["start 0.85", "end 0.35"],
  });

  useEffect(() => {
    if (shouldReduceMotion) {
      setStatementRevealed(true);
      setMetaRevealed(true);
      return;
    }
    const entry = entryProgress.get();
    if (entry >= ENTRY_REVEAL_ON) {
      setStatementRevealed(true);
    } else if (entry <= ENTRY_REVEAL_OFF) {
      setStatementRevealed(false);
    }
    if (!isDesktop) return;
    const current = scrollYProgress.get();
    if (current >= META_REVEAL_ON) {
      setMetaRevealed(true);
    } else if (current <= META_REVEAL_OFF) {
      setMetaRevealed(false);
    }
  }, [shouldReduceMotion, isDesktop, entryProgress, scrollYProgress]);

  useMotionValueEvent(entryProgress, "change", (latest) => {
    if (shouldReduceMotion) return;
    if (latest >= ENTRY_REVEAL_ON) {
      setStatementRevealed(true);
    } else if (latest <= ENTRY_REVEAL_OFF) {
      setStatementRevealed(false);
    }
  });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    if (shouldReduceMotion || !isDesktop) return;
    if (latest >= META_REVEAL_ON) {
      setMetaRevealed(true);
    } else if (latest <= META_REVEAL_OFF) {
      setMetaRevealed(false);
    }
  });

  return (
    <section
      ref={trackRef}
      data-theme="light"
      aria-label="Statement"
      className={
        shouldReduceMotion
          ? "relative w-full bg-[#F5F4F0] text-[#111111]"
          : "relative w-full lg:h-[250vh] bg-[#F5F4F0] text-[#111111]"
      }
    >
      <div
        className={
          shouldReduceMotion
            ? "relative w-full lg:min-h-[100svh] bg-[#F5F4F0] text-[#111111] flex flex-col justify-between overflow-clip"
            : "relative lg:sticky lg:top-0 w-full lg:h-[100svh] bg-[#F5F4F0] text-[#111111] flex flex-col justify-between overflow-clip"
        }
      >
        {/* Vertical rotated edge label */}
        <span
          aria-hidden="true"
          className="work-poster-edge hidden lg:block absolute top-1/2 right-5 -translate-y-1/2 z-30 pointer-events-none select-none text-[11px] uppercase tracking-[0.14em] leading-none text-[#111111]/55 whitespace-nowrap"
        >
          Philosophy · Approach
        </span>

        <div className="relative z-10 w-full flex-1 max-w-[1600px] mx-auto px-6 sm:px-12 md:px-16 lg:px-20 pt-20 pb-20 md:pt-[92px] md:pb-24 lg:pb-12 flex flex-col justify-between gap-12 md:gap-8">
          {/* 1. Top Row: Philosophy label — hidden until visitor arrives */}
          <div className="flex items-baseline justify-end gap-6 flex-shrink-0">
            <div className="flex flex-col items-end gap-1 text-right">
              <span className="block overflow-hidden py-[0.12em] -my-[0.12em]">
                <motion.span
                  className="block font-editorial-italic italic font-normal text-[19px] md:text-[23px] leading-none text-[#111111]"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: "105%" }}
                  animate={{
                    opacity: statementRevealed || shouldReduceMotion ? 1 : 0,
                    y: statementRevealed || shouldReduceMotion ? "0%" : "105%",
                  }}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : {
                          duration: statementRevealed ? 0.85 : 0.28,
                          ease: REVEAL_EASE,
                        }
                  }
                >
                  Philosophy
                </motion.span>
              </span>
              <span className="block overflow-hidden py-[0.12em] -my-[0.12em] lg:hidden">
                <motion.span
                  className="block text-[11px] uppercase tracking-[0.12em] text-[#111111]/55"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: "105%" }}
                  animate={{
                    opacity: statementRevealed || shouldReduceMotion ? 1 : 0,
                    y: statementRevealed || shouldReduceMotion ? "0%" : "105%",
                  }}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : {
                          duration: statementRevealed ? 0.85 : 0.28,
                          delay: statementRevealed ? 0.07 : 0,
                          ease: REVEAL_EASE,
                        }
                  }
                >
                  Approach
                </motion.span>
              </span>
            </div>
          </div>

          {/* 2. Center Oversized Thin Inter Statement — hidden until visitor arrives, then mask reveal + scroll scrub */}
          <blockquote
            aria-label="Design philosophy statement"
            className="m-0 my-auto w-full"
          >
            <span className="block overflow-hidden py-[0.14em] -my-[0.14em]">
              <motion.h2
                className="m-0 p-0 text-[#111111] font-sans text-left flex flex-wrap gap-x-[0.24em] gap-y-[0.06em]"
                initial={shouldReduceMotion ? false : { opacity: 0, y: "105%" }}
                animate={{
                  opacity: statementRevealed || shouldReduceMotion ? 1 : 0,
                  y: statementRevealed || shouldReduceMotion ? "0%" : "105%",
                }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : {
                        duration: statementRevealed ? 0.95 : 0.3,
                        delay: statementRevealed ? 0.1 : 0,
                        ease: REVEAL_EASE,
                      }
                }
                style={{
                  fontFamily: "var(--font-sans)",
                  fontWeight: 200,
                  fontVariationSettings: "'wght' 200",
                  fontSize: "clamp(2.25rem, min(6.8vw, 10.5svh), 6.75rem)",
                  lineHeight: 0.98,
                  letterSpacing: "-0.045em",
                }}
              >
                {STATEMENT_WORDS.map((word, idx) => (
                  <ScrubWord
                    key={`${word.text}-${idx}`}
                    word={word}
                    index={idx}
                    total={STATEMENT_WORDS.length}
                    progress={scrollYProgress}
                    reducedMotion={shouldReduceMotion}
                  />
                ))}
              </motion.h2>
            </span>
          </blockquote>

          {/* 3. Bottom Metadata Row: 11px uppercase, spacing only, reveals after statement brightens */}
          <div className="pt-4 flex-shrink-0">
            <dl className="m-0 grid grid-cols-1 sm:grid-cols-3 gap-x-8 gap-y-4 max-w-3xl">
              {STATEMENT_META.map((item, idx) => {
                const content = (
                  <>
                    <dt className="text-[11px] uppercase tracking-[0.09em] text-[#111111]/55 mb-1.5">
                      {item.label}
                    </dt>
                    <dd className="m-0 text-[11px] uppercase tracking-[0.05em] leading-[1.45] text-[#111111]">
                      {item.value}
                    </dd>
                  </>
                );

                if (isDesktop && !shouldReduceMotion) {
                  return (
                    <motion.div
                      key={item.label}
                      className="min-w-0"
                      initial={{ opacity: 0, y: 24 }}
                      animate={{
                        opacity: metaRevealed ? 1 : 0,
                        y: metaRevealed ? 0 : 24,
                      }}
                      transition={{
                        duration: metaRevealed ? REVEAL_ITEM_DURATION : 0.35,
                        delay: metaRevealed ? idx * META_STAGGER : 0,
                        ease: REVEAL_EASE,
                      }}
                    >
                      {content}
                    </motion.div>
                  );
                }

                return (
                  <ItemReveal
                    key={item.label}
                    index={idx}
                    delay={idx * META_STAGGER}
                    className="min-w-0"
                  >
                    {content}
                  </ItemReveal>
                );
              })}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Statement;
