/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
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
  LineReveal,
  REVEAL_EASE,
  REVEAL_ITEM_DURATION,
} from "../components/Reveal";
import siteContent from "../content/site";

const ITALIC_PHRASES = [
  "mathematics",
  "computer science",
  "distributed systems",
  "React",
  "back end",
] as const;

interface AboutWordItem {
  word: string;
  trailing: string;
  italic: boolean;
}

function tokenizeAboutParagraph(text: string): AboutWordItem[] {
  const escaped = ITALIC_PHRASES.map((p) =>
    p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  );
  const pattern = new RegExp(`\\b(${escaped.join("|")})\\b`, "g");

  const items: AboutWordItem[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const pushSegment = (segment: string, italic: boolean) => {
    const rawWords = segment.split(/\s+/).filter(Boolean);
    rawWords.forEach((raw) => {
      const punctMatch = raw.match(/^(.*?)([.,;:!?]+)$/);
      if (punctMatch) {
        items.push({
          word: punctMatch[1],
          trailing: punctMatch[2],
          italic,
        });
      } else {
        items.push({ word: raw, trailing: "", italic });
      }
    });
  };

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      pushSegment(text.slice(lastIndex, match.index), false);
    }
    const phrase = match[0];
    const afterMatch = text.slice(pattern.lastIndex);
    const punctAfter = afterMatch.match(/^([.,;:!?]+)/);
    const phraseWords = phrase.split(/\s+/).filter(Boolean);

    phraseWords.forEach((pw, idx) => {
      const isLastWord = idx === phraseWords.length - 1;
      items.push({
        word: pw,
        trailing: isLastWord && punctAfter ? punctAfter[1] : "",
        italic: true,
      });
    });

    lastIndex = pattern.lastIndex + (punctAfter ? punctAfter[1].length : 0);
  }

  if (lastIndex < text.length) {
    pushSegment(text.slice(lastIndex), false);
  }

  return items;
}

interface AboutWordProps {
  key?: React.Key;
  item: AboutWordItem;
  index: number;
  total: number;
  progress: MotionValue<number>;
  reducedMotion: boolean;
}

function AboutWord({
  item,
  index,
  total,
  progress,
  reducedMotion,
}: AboutWordProps) {
  const spanStart = 0.04;
  const spanEnd = 0.56;
  const step = (spanEnd - spanStart) / Math.max(1, total);
  const start = spanStart + index * step;
  const end = Math.min(0.62, start + step * 2.1);

  const opacity = useTransform(
    progress,
    [start, end],
    reducedMotion ? [1, 1] : [0.15, 1]
  );

  return (
    <motion.span style={{ opacity }} className="inline-block">
      {item.italic ? (
        <span className="font-editorial-italic italic font-normal text-[1.06em] leading-none">
          {item.word}
        </span>
      ) : (
        item.word
      )}
      {item.trailing}
    </motion.span>
  );
}

const SKILLS_REVEAL_ON = 0.62;
const SKILLS_REVEAL_OFF = 0.45;
const SKILLS_STAGGER = 0.08;

/**
 * About Section
 * - Large thin Inter paragraph (clamp 28px to 3.2vw) filling the panel
 * - Scroll-scrubbed word-by-word brightening from 15% to 100% opacity
 * - Key phrases (mathematics, computer science, distributed systems, React, back end) in italic serif
 * - Four full-width horizontal capability rows (11px uppercase muted labels + harmonious Inter Tight 200 items) rise in with an 80ms stagger after the paragraph brightens
 * - Top label, centered bio paragraph, and cohesive bottom rows matching Statement, Contact, and Case Studies
 * - #F5F4F0 / #111111 only, no divider lines, arrows, or underlines
 */
export function About() {
  const { title, paragraph, capabilities } = siteContent.about;
  const trackRef = useRef<HTMLElement>(null);
  const skillsRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [skillsRevealed, setSkillsRevealed] = useState<boolean>(shouldReduceMotion);

  const words = useMemo(() => tokenizeAboutParagraph(paragraph), [paragraph]);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: isDesktop ? ["start start", "end end"] : ["start 0.85", "end 0.35"],
  });

  useEffect(() => {
    if (shouldReduceMotion) {
      setSkillsRevealed(true);
      return;
    }
    if (!isDesktop) return;
    if (scrollYProgress.get() >= SKILLS_REVEAL_ON) {
      setSkillsRevealed(true);
    } else if (scrollYProgress.get() <= SKILLS_REVEAL_OFF) {
      setSkillsRevealed(false);
    }
  }, [shouldReduceMotion, isDesktop, scrollYProgress]);

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    if (shouldReduceMotion || !isDesktop) return;
    if (latest >= SKILLS_REVEAL_ON) {
      setSkillsRevealed(true);
    } else if (latest <= SKILLS_REVEAL_OFF) {
      setSkillsRevealed(false);
    }
  });

  return (
    <section
      ref={trackRef}
      data-theme="light"
      aria-label="About"
      className={
        shouldReduceMotion
          ? "relative w-full bg-[#F5F4F0] text-[#111111]"
          : "relative w-full lg:h-[220vh] bg-[#F5F4F0] text-[#111111]"
      }
    >
      <div
        className={
          shouldReduceMotion
            ? "relative w-full lg:min-h-[100svh] bg-[#F5F4F0] text-[#111111] flex flex-col overflow-clip"
            : "relative lg:sticky lg:top-0 w-full lg:h-[100svh] bg-[#F5F4F0] text-[#111111] flex flex-col overflow-clip"
        }
      >
        {/* Left vertical rotated edge label */}
        <span
          aria-hidden="true"
          className="work-poster-edge work-poster-edge-left hidden lg:block absolute top-1/2 left-5 -translate-y-1/2 z-30 pointer-events-none select-none text-[11px] uppercase tracking-[0.14em] leading-none text-[#111111]/55 whitespace-nowrap"
        >
          Background
        </span>

        <div className="relative z-10 w-full flex-1 max-w-[1600px] mx-auto px-6 sm:px-12 md:px-16 lg:px-20 pt-20 pb-20 md:pt-[92px] md:pb-24 lg:pb-12 flex flex-col justify-between gap-12 md:gap-8">
          {/* 1. Top Row: section label */}
          <div className="flex flex-col items-start gap-1 shrink-0">
            <h2 className="m-0 font-editorial-italic italic font-normal text-[21px] md:text-[25px] leading-none text-[#111111]">
              <LineReveal>{title}</LineReveal>
            </h2>
            <LineReveal delay={0.07} className="lg:hidden">
              <span className="text-[11px] uppercase tracking-[0.12em] text-[#111111]/55">
                Background
              </span>
            </LineReveal>
          </div>

          {/* 2. Center large thin Inter paragraph with mask reveal + scroll-scrubbed word brightening */}
          <div className="my-auto w-full">
            <LineReveal delay={0.07}>
              <p
                aria-label={paragraph}
                className="m-0 text-[#111111] font-sans flex flex-wrap gap-x-[0.23em] gap-y-[0.08em]"
                style={{
                  fontFamily: "var(--font-sans)",
                  fontWeight: 200,
                  fontVariationSettings: "'wght' 200",
                  fontSize: "clamp(26px, min(3vw, 4.8svh), 50px)",
                  lineHeight: 1.15,
                  letterSpacing: "-0.032em",
                }}
              >
                {words.map((item, idx) => (
                  <AboutWord
                    key={`${item.word}-${idx}`}
                    item={item}
                    index={idx}
                    total={words.length}
                    progress={scrollYProgress}
                    reducedMotion={shouldReduceMotion}
                  />
                ))}
              </p>
            </LineReveal>
          </div>

          {/* 3. Bottom full-width horizontal capability rows: 11px uppercase muted labels + harmonious Inter Tight 200 items */}
          <div
            ref={skillsRef}
            className="w-full pt-4 flex-shrink-0 flex flex-col gap-5 md:gap-5 max-w-5xl"
          >
            {capabilities.map((col, rIdx) => {
              const rowClassName =
                "grid grid-cols-1 md:grid-cols-[160px_minmax(0,1fr)] md:items-baseline gap-1.5 md:gap-8 min-w-0";
              const content = (
                <>
                  <h3 className="m-0 text-[11px] font-normal uppercase tracking-[0.09em] leading-none text-[#111111]/55">
                    {col.title}
                  </h3>
                  <ul
                    className="list-none p-0 m-0 flex flex-wrap items-baseline gap-x-6 md:gap-x-10 gap-y-1 text-[#111111] font-sans min-w-0"
                    style={{
                      fontFamily: "var(--font-sans)",
                      fontWeight: 200,
                      fontVariationSettings: "'wght' 200",
                      fontSize: "clamp(18px, 1.85vw, 24px)",
                      lineHeight: 1.25,
                      letterSpacing: "-0.02em",
                    }}
                  >
                    {col.items.map((item) => (
                      <li key={item} className="m-0 whitespace-nowrap">
                        {item}
                      </li>
                    ))}
                  </ul>
                </>
              );

              if (isDesktop && !shouldReduceMotion) {
                return (
                  <motion.div
                    key={col.title}
                    className={rowClassName}
                    initial={{ opacity: 0, y: 24 }}
                    animate={{
                      opacity: skillsRevealed ? 1 : 0,
                      y: skillsRevealed ? 0 : 24,
                    }}
                    transition={{
                      duration: skillsRevealed ? REVEAL_ITEM_DURATION : 0.35,
                      delay: skillsRevealed ? rIdx * SKILLS_STAGGER : 0,
                      ease: REVEAL_EASE,
                    }}
                  >
                    {content}
                  </motion.div>
                );
              }

              return (
                <ItemReveal
                  key={col.title}
                  index={rIdx}
                  delay={rIdx * SKILLS_STAGGER}
                  className={rowClassName}
                >
                  {content}
                </ItemReveal>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export default About;
