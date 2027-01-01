/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { getEntries } from "../data/journal";
import { asset } from "../lib/asset";
import TS from "../components/TS";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { useMediaQuery } from "../hooks/useMediaQuery";
import {
  ItemReveal,
  LineReveal,
  REVEAL_EASE,
  REVEAL_ITEM_DURATION,
  REVEAL_LINE_DURATION,
} from "../components/Reveal";

const pad = (v: number) => String(v).padStart(2, "0");

const ROW_TITLE_STYLE: React.CSSProperties = {
  fontFamily: "var(--font-sans)",
  fontWeight: 200,
  fontVariationSettings: "'wght' 200",
  fontSize: "clamp(32px, 5vw, 80px)",
  lineHeight: 0.98,
  letterSpacing: "-0.04em",
};

const REVEAL_ON = 0.04;
const REVEAL_OFF = 0;
const ENTRY_START = 0.16;
const ENTRY_STEP = 0.42;
const META_OFFSET = 0;
const TITLE_OFFSET = 0.1;
const SUMMARY_OFFSET = 0.22;

/**
 * Journal Section
 * - Large editorial entry rows filling the panel with generous vertical spacing
 * - Title in thin Inter at clamp(32px, 5vw, 80px) with per-letter italic serif hover
 * - Short description under title in small text; date & read time uppercase on left
 * - Fixed right-side cover image slot (220px wide, 4/3, object-fit: cover), desktop only,
 *   rendered ONLY when an entry has its own cover image in the data (no placeholder/fallback)
 * - Scroll-triggered sequential one-by-one reveal (no premature off-screen timer);
 *   resets cleanly when scrolled back above so re-entry replays smoothly
 * - Consistent closing "All entries" bookend matching the Work section's "All work" style
 * - #F5F4F0 / #111111 only
 */
export function JournalSection() {
  const currentEntries = getEntries();
  const totalCount = currentEntries.length;
  const paddedCount = pad(totalCount);
  const latestEntries = currentEntries.slice(0, 3);
  const [failedCovers, setFailedCovers] = useState<Record<string, boolean>>({});
  const sectionRef = useRef<HTMLElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [revealed, setRevealed] = useState<boolean>(shouldReduceMotion);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start 0.78", "end 0.2"],
  });

  useEffect(() => {
    if (shouldReduceMotion) {
      setRevealed(true);
      return;
    }
    if (!isDesktop) return;
    const current = scrollYProgress.get();
    if (current >= REVEAL_ON) {
      setRevealed(true);
    } else if (current <= REVEAL_OFF) {
      setRevealed(false);
    }
  }, [shouldReduceMotion, isDesktop, scrollYProgress]);

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    if (shouldReduceMotion || !isDesktop) return;
    if (latest >= REVEAL_ON) {
      setRevealed(true);
    } else if (latest <= REVEAL_OFF) {
      setRevealed(false);
    }
  });

  const footerDelay = isDesktop
    ? ENTRY_START + Math.max(1, latestEntries.length) * ENTRY_STEP
    : 0;

  const markCoverFailed = (slug: string) => {
    setFailedCovers((prev) => (prev[slug] ? prev : { ...prev, [slug]: true }));
  };

  const renderLine = (content: React.ReactNode, delay: number, className = "") => {
    if (!isDesktop || shouldReduceMotion) {
      return (
        <LineReveal delay={delay} className={className}>
          {content}
        </LineReveal>
      );
    }

    return (
      <span className={`block overflow-hidden py-[0.12em] -my-[0.12em] ${className}`}>
        <motion.span
          className="block"
          initial={{ y: "105%" }}
          animate={{ y: revealed ? "0%" : "105%" }}
          transition={{
            duration: revealed ? REVEAL_LINE_DURATION : 0.3,
            delay: revealed ? delay : 0,
            ease: REVEAL_EASE,
          }}
        >
          {content}
        </motion.span>
      </span>
    );
  };

  const renderItem = (content: React.ReactNode, delay: number, className = "") => {
    if (!isDesktop || shouldReduceMotion) {
      return (
        <ItemReveal delay={delay} className={className}>
          {content}
        </ItemReveal>
      );
    }

    return (
      <motion.div
        className={className}
        initial={{ opacity: 0, y: 24 }}
        animate={{
          opacity: revealed ? 1 : 0,
          y: revealed ? 0 : 24,
        }}
        transition={{
          duration: revealed ? REVEAL_ITEM_DURATION : 0.3,
          delay: revealed ? delay : 0,
          ease: REVEAL_EASE,
        }}
      >
        {content}
      </motion.div>
    );
  };

  return (
    <section
      ref={sectionRef}
      data-theme="light"
      aria-label="Journal"
      className="relative w-full lg:min-h-[100svh] bg-[#F5F4F0] text-[#111111] flex flex-col justify-between overflow-clip"
    >
      {/* Right vertical rotated edge label */}
      <span
        aria-hidden="true"
        className="work-poster-edge hidden lg:block absolute top-1/2 right-5 -translate-y-1/2 z-30 pointer-events-none select-none text-[11px] uppercase tracking-[0.14em] leading-none text-[#111111]/55 whitespace-nowrap"
      >
        Writing · Journal
      </span>

      <div className="relative z-10 w-full flex-1 max-w-[1600px] mx-auto px-6 sm:px-12 md:px-16 lg:px-20 pt-20 pb-20 md:pt-[92px] md:pb-24 flex flex-col justify-between gap-14 md:gap-16">
        {/* 1. Top Row: Journal italic serif label */}
        <div className="flex items-baseline justify-end gap-6 flex-shrink-0">
          <div className="flex flex-col items-end gap-1 text-right">
            <h2 className="m-0 font-editorial-italic italic font-normal text-[21px] md:text-[25px] leading-none text-[#111111]">
              {renderLine("Journal", 0)}
            </h2>
            <LineReveal delay={0.08} className="lg:hidden">
              <span className="text-[11px] uppercase tracking-[0.12em] text-[#111111]/55">
                Writing
              </span>
            </LineReveal>
          </div>
        </div>

        {/* 2. Large Editorial Entry Rows */}
        {totalCount === 0 ? (
          <div className="my-auto flex flex-col gap-16 md:gap-20">
            <p className="m-0 text-[#111111] font-sans max-w-[26ch]" style={ROW_TITLE_STYLE}>
              {renderLine("First entry coming soon.", ENTRY_START)}
            </p>
          </div>
        ) : (
          <div className="my-auto flex flex-col gap-14 md:gap-20 lg:gap-24">
            {latestEntries.map((entry, idx) => {
              const baseDelay = isDesktop ? ENTRY_START + idx * ENTRY_STEP : 0;
              const coverPath = entry.cover?.trim();
              const hasCover = Boolean(coverPath && !failedCovers[entry.slug]);

              return (
                <article key={entry.slug} className="min-w-0">
                  <Link
                    to={`/journal/${entry.slug}`}
                    className="group grid grid-cols-1 md:grid-cols-12 lg:grid-cols-[minmax(130px,2fr)_minmax(0,7fr)_220px] gap-y-3 md:gap-x-8 lg:gap-x-10 items-start no-underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
                  >
                    {/* Date & reading time metadata on the left */}
                    {renderItem(
                      <>
                        <time dateTime={entry.date}>{entry.date}</time>
                        <span>{entry.readingMinutes} min read</span>
                      </>,
                      baseDelay + META_OFFSET,
                      "md:col-span-3 lg:col-span-1 flex flex-wrap md:flex-col items-start gap-x-4 gap-y-1.5 text-[11px] uppercase tracking-[0.1em] leading-none text-[#111111]/55 tabular-nums md:pt-2"
                    )}

                    {/* Large thin title + small description */}
                    <div className="md:col-span-9 lg:col-span-1 flex flex-col gap-4 min-w-0">
                      <h3
                        className="m-0 p-0 text-[#111111] font-sans [text-wrap:balance]"
                        style={ROW_TITLE_STYLE}
                      >
                        {renderLine(
                          <TS className="ts--wrap">{entry.title}</TS>,
                          baseDelay + TITLE_OFFSET
                        )}
                      </h3>

                      {renderItem(
                        <p className="m-0 text-[14px] md:text-[15px] leading-[1.6] text-[#111111]/70 max-w-[54ch]">
                          {entry.summary}
                        </p>,
                        baseDelay + SUMMARY_OFFSET
                      )}
                    </div>

                    {/* Fixed right-side cover image slot (desktop only, never overlaps title, empty if entry has no cover) */}
                    <div
                      aria-hidden="true"
                      className="hidden lg:block w-[220px] aspect-[4/3] shrink-0 overflow-hidden self-center pointer-events-none select-none"
                    >
                      {hasCover && coverPath && (
                        <img
                          src={asset(coverPath)}
                          alt=""
                          width={entry.coverWidth ?? 1376}
                          height={entry.coverHeight ?? 768}
                          loading="lazy"
                          decoding="async"
                          onError={() => markCoverFailed(entry.slug)}
                          className="w-full h-full object-cover opacity-0 transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
                        />
                      )}
                    </div>
                  </Link>
                </article>
              );
            })}
          </div>
        )}

        {/* 3. Closing Archive Bookend matching Work's "All work" style */}
        <div className="flex-shrink-0 pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div className="flex flex-col items-start gap-2.5">
            {renderItem(
              <span className="text-[11px] uppercase tracking-[0.12em] leading-none text-[#111111]/55">
                Archive
              </span>,
              footerDelay + META_OFFSET
            )}

            <Link
              to="/journal"
              aria-label="View all journal entries"
              className="t-title inline-block w-fit text-[#111111] no-underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
            >
              {renderLine(<TS>All entries</TS>, footerDelay + TITLE_OFFSET)}
            </Link>
          </div>

          {renderItem(
            <>
              <span className="text-[11px] uppercase tracking-[0.09em] leading-none text-[#111111]/55">
                Index
              </span>
              <span className="text-[11px] uppercase tracking-[0.05em] leading-[1.45] text-[#111111] tabular-nums">
                {paddedCount} {totalCount === 1 ? "entry" : "entries"}
              </span>
            </>,
            footerDelay + SUMMARY_OFFSET,
            "flex flex-col sm:items-end gap-1.5 pb-1"
          )}
        </div>
      </div>
    </section>
  );
}

export default JournalSection;
