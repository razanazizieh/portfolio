/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from "react";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { useMediaQuery } from "../hooks/useMediaQuery";
import {
  ItemReveal,
  LineReveal,
  REVEAL_EASE,
  REVEAL_ITEM_DURATION,
  REVEAL_LINE_DURATION,
} from "../components/Reveal";
import siteContent from "../content/site";

const REVEAL_ON = 0.04;
const REVEAL_OFF = 0;

/**
 * Contact Section (final beige panel before the dark footer curtain)
 * - #F5F4F0 / #111111 only, no divider lines, arrows, or underlines
 * - Left vertical rotated edge label
 * - Heading "Got something to build?" + subtitle
 * - Small metadata row with only Location and Status (email & socials live in the dark footer)
 * - Scroll-triggered sequential reveal on desktop (no premature off-screen timer);
 *   resets cleanly when scrolled back above so re-entry replays smoothly
 */
export default function Contact() {
  const { headline, sentence, location } = siteContent.contact;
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

  const renderLine = (content: React.ReactNode, delay: number) => {
    if (!isDesktop || shouldReduceMotion) {
      return <LineReveal delay={delay}>{content}</LineReveal>;
    }

    return (
      <span className="block overflow-hidden py-[0.12em] -my-[0.12em]">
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
      id="contact"
      ref={sectionRef}
      data-theme="light"
      aria-label="Contact"
      className="relative z-10 w-full lg:min-h-[100svh] bg-[#F5F4F0] text-[#111111] flex flex-col justify-between overflow-clip"
    >
      <div className="relative w-full lg:min-h-[100svh] bg-[#F5F4F0] text-[#111111] flex flex-col justify-between overflow-clip">
        {/* Left vertical rotated edge label */}
        <span
          aria-hidden="true"
          className="work-poster-edge work-poster-edge-left hidden lg:block absolute top-1/2 left-5 -translate-y-1/2 z-30 pointer-events-none select-none text-[11px] uppercase tracking-[0.14em] leading-none text-[#111111]/55 whitespace-nowrap"
        >
          Contact · Inquiries
        </span>

        <div className="relative z-10 w-full flex-1 max-w-[1600px] mx-auto px-6 sm:px-12 md:px-16 lg:px-20 pt-20 pb-10 sm:pb-14 md:pt-[92px] md:pb-12 [@media(max-height:520px)]:pt-14 [@media(max-height:520px)]:pb-5 flex flex-col justify-between gap-8 [@media(max-height:520px)]:gap-4">
        {/* 1. Top Row: Contact label */}
        <div className="flex items-baseline justify-start gap-6 flex-shrink-0">
          <div className="flex flex-col items-start gap-1 text-left">
            <span className="font-editorial-italic italic font-normal text-[21px] md:text-[25px] leading-none text-[#111111]">
              {renderLine("Contact", 0)}
            </span>
            <LineReveal delay={0.07} className="lg:hidden">
              <span className="text-[11px] uppercase tracking-[0.12em] text-[#111111]/55">
                Inquiries
              </span>
            </LineReveal>
          </div>
        </div>

        {/* 2. Center Oversized Thin Inter Headline + Subtitle */}
        <div className="my-auto flex flex-col gap-5 md:gap-7 max-w-4xl">
          <h2
            className="m-0 p-0 text-[#111111] font-sans [text-wrap:balance]"
            style={{
              fontFamily: "var(--font-sans)",
              fontWeight: 200,
              fontVariationSettings: "'wght' 200",
              fontSize: "clamp(2.5rem, min(7vw, 11svh), 6.75rem)",
              lineHeight: 0.96,
              letterSpacing: "-0.045em",
            }}
          >
            {renderLine(headline, 0.14)}
          </h2>

          {renderItem(
            <p className="m-0 text-[15px] md:text-[17px] leading-[1.55] text-[#111111]/75 max-w-[44ch]">
              {sentence}
            </p>,
            0.32
          )}
        </div>

        {/* 3. Bottom Metadata Row: Location and Status only */}
        <div className="pt-4 flex-shrink-0">
          <dl className="m-0 grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-4 max-w-xl">
            {renderItem(
              <>
                <dt className="text-[11px] uppercase tracking-[0.09em] text-[#111111]/55 mb-1.5">
                  Location
                </dt>
                <dd className="m-0 text-[11px] uppercase tracking-[0.05em] leading-[1.45] text-[#111111]">
                  {location}
                </dd>
              </>,
              0.52,
              "min-w-0"
            )}

            {renderItem(
              <>
                <dt className="text-[11px] uppercase tracking-[0.09em] text-[#111111]/55 mb-1.5">
                  Status
                </dt>
                <dd className="m-0 text-[11px] uppercase tracking-[0.05em] leading-[1.45] text-[#111111]">
                  {siteContent.hero.availability}
                </dd>
              </>,
              0.64,
              "min-w-0"
            )}
          </dl>
        </div>
      </div>
      </div>
    </section>
  );
}

export { Contact };
