/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { useParams, Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { getEntries, getEntryBySlug } from "../data/journal";
import TS from "../components/TS";
import { ItemReveal, LineReveal, MediaReveal } from "../components/Reveal";
import { asset } from "../lib/asset";

const pad = (v: number) => String(v).padStart(2, "0");

/**
 * Journal Entry Detail View (/journal/:slug)
 * - Normal flow (no sticky panels)
 * - Narrow comfortable reading column (max-w-[62ch])
 * - Large thin Inter title + tiny 11px uppercase metadata
 * - MaskReveal 0.9s cubic-bezier(0.22, 1, 0.36, 1)
 * - #F5F4F0 / #111111 only, no divider lines, arrows, or underlines
 */
export function JournalEntryPage() {
  const { slug } = useParams<{ slug: string }>();
  const entry = getEntryBySlug(slug);

  if (!entry) {
    return null;
  }

  const allEntries = getEntries();
  const currentIndex = allEntries.findIndex((e) => e.slug === entry.slug);
  const formattedNum = currentIndex >= 0 ? pad(currentIndex + 1) : "01";
  const prevEntry = currentIndex > 0 ? allEntries[currentIndex - 1] : null;
  const nextEntry =
    currentIndex >= 0 && currentIndex < allEntries.length - 1
      ? allEntries[currentIndex + 1]
      : null;

  return (
    <article
      key={entry.slug}
      data-theme="light"
      className="relative w-full min-h-screen bg-[#F5F4F0] text-[#111111] overflow-x-clip"
    >
      <Helmet>
        <title>{`${entry.title} — Razan Azizieh`}</title>
        <meta name="description" content={entry.summary} />
        <meta property="og:title" content={`${entry.title} — Razan Azizieh`} />
        <meta property="og:description" content={entry.summary} />
      </Helmet>

      {/* Right vertical rotated edge label */}
      <ItemReveal
        delay={0.18}
        className="hidden lg:block absolute top-52 right-5 z-10 pointer-events-none select-none"
      >
        <span
          aria-hidden="true"
          className="work-poster-edge block text-[11px] uppercase tracking-[0.14em] leading-none text-[#111111]/55 tabular-nums whitespace-nowrap"
        >
          Journal · {entry.date}
        </span>
      </ItemReveal>

      <div className="w-full max-w-[1600px] mx-auto px-6 sm:px-12 md:px-16 lg:px-20 pt-28 pb-24 md:pt-36 md:pb-32">
        {/* Top Back Link */}
        <div className="mb-14 md:mb-20">
          <LineReveal delay={0}>
            <Link
              to="/journal"
              aria-label="Return to journal list"
              className="inline-flex items-center min-h-[44px] text-[11px] uppercase tracking-[0.1em] text-[#111111] no-underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
            >
              <TS caps={true}>Journal</TS>
            </Link>
          </LineReveal>
        </div>

        {/* Entry Header: narrow editorial column alignment with large thin title & tiny uppercase metadata */}
        <header className="max-w-[62ch] mx-auto mb-14 md:mb-20">
          <div className="flex items-baseline justify-between gap-6 mb-8 md:mb-10">
            <ItemReveal delay={0.05}>
              <span
                aria-hidden="true"
                className="work-stroke-num work-stroke-num--outline tabular-nums select-none leading-none"
              >
                {formattedNum}
              </span>
            </ItemReveal>

            <div className="flex flex-col items-end gap-1.5 text-right text-[11px] uppercase tracking-[0.1em] text-[#111111]/60 tabular-nums">
              <LineReveal delay={0.1}>
                <time dateTime={entry.date}>{entry.date}</time>
              </LineReveal>
              <LineReveal delay={0.16}>
                <span>{entry.readingMinutes} min read</span>
              </LineReveal>
            </div>
          </div>

          <h1
            className="m-0 p-0 text-[#111111] font-sans [text-wrap:balance]"
            style={{
              fontFamily: "var(--font-sans)",
              fontWeight: 200,
              fontVariationSettings: "'wght' 200",
              fontSize: "clamp(2.5rem, 6vw, 5rem)",
              lineHeight: 0.98,
              letterSpacing: "-0.042em",
            }}
          >
            <LineReveal delay={0.12}>{entry.title}</LineReveal>
          </h1>

          <LineReveal delay={0.22}>
            <p className="m-0 mt-7 text-[15px] md:text-[16px] leading-[1.6] text-[#111111]/65 font-editorial-italic italic font-normal">
              {entry.summary}
            </p>
          </LineReveal>
        </header>

        {/* Narrow Comfortable Reading Column */}
        <div className="max-w-[62ch] mx-auto flex flex-col gap-7 md:gap-8">
          {entry.body.map((block, idx) => {
            const blockDelay = idx < 3 ? 0.28 + idx * 0.08 : 0.04;

            switch (block.type) {
              case "h2":
                return (
                  <LineReveal key={`block-${idx}`} delay={blockDelay}>
                    <h2
                      className="m-0 pt-6 text-[#111111] font-sans [text-wrap:balance]"
                      style={{
                        fontFamily: "var(--font-sans)",
                        fontWeight: 250,
                        fontVariationSettings: "'wght' 250",
                        fontSize: "clamp(1.65rem, 3vw, 2.35rem)",
                        lineHeight: 1.08,
                        letterSpacing: "-0.035em",
                      }}
                    >
                      {block.text}
                    </h2>
                  </LineReveal>
                );

              case "quote":
                return (
                  <LineReveal key={`block-${idx}`} delay={blockDelay}>
                    <blockquote className="m-0 my-6 pl-6 md:pl-10 font-editorial-italic italic font-normal text-[22px] md:text-[28px] leading-[1.35] text-[#111111]">
                      {block.text}
                    </blockquote>
                  </LineReveal>
                );

              case "code":
                return (
                  <ItemReveal key={`block-${idx}`} delay={blockDelay}>
                    <div
                      tabIndex={0}
                      role="region"
                      aria-label="Code example"
                      className="bg-[#111111]/[0.04] p-6 leading-relaxed text-[#111111] overflow-x-auto select-text my-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                      style={{
                        fontFamily:
                          "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                        fontSize: "14px",
                        lineHeight: "1.6",
                      }}
                    >
                      <pre className="m-0">
                        <code>{block.code || block.text}</code>
                      </pre>
                    </div>
                  </ItemReveal>
                );

              case "image":
                return block.src ? (
                  <figure key={`block-${idx}`} className="m-0 my-8">
                    <MediaReveal
                      delay={blockDelay}
                      className="w-full aspect-[1376/768]"
                      innerClassName="w-full h-full relative"
                    >
                      <img
                        src={asset(block.src)}
                        alt={block.alt || entry.title}
                        width={1376}
                        height={768}
                        loading="eager"
                        decoding="async"
                        className="w-full h-full object-cover block select-none"
                      />
                    </MediaReveal>
                    {block.caption && (
                      <LineReveal delay={blockDelay + 0.07}>
                        <figcaption className="text-[11px] uppercase tracking-[0.1em] text-[#111111]/55 mt-3">
                          {block.caption}
                        </figcaption>
                      </LineReveal>
                    )}
                  </figure>
                ) : null;

              case "p":
              default:
                return (
                  <LineReveal key={`block-${idx}`} delay={blockDelay}>
                    <p className="m-0 text-[16px] md:text-[17px] leading-[1.78] text-[#111111]/85 font-normal">
                      {block.text}
                    </p>
                  </LineReveal>
                );
            }
          })}
        </div>

        {/* Prev / Next Navigation (spacing only, no divider lines/arrows/underlines) */}
        {(prevEntry || nextEntry) && (
          <nav
            aria-label="Entry navigation"
            className="max-w-[62ch] mx-auto mt-24 md:mt-28 grid grid-cols-1 sm:grid-cols-2 gap-12"
          >
            {prevEntry ? (
              <div className="flex flex-col gap-2.5 items-start">
                <ItemReveal index={0}>
                  <span className="text-[11px] uppercase tracking-[0.1em] text-[#111111]/55">
                    Previous entry
                  </span>
                </ItemReveal>
                <Link
                  to={`/journal/${prevEntry.slug}`}
                  aria-label={`Previous entry: ${prevEntry.title}`}
                  className="no-underline text-[#111111] font-sans cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
                  style={{
                    fontFamily: "var(--font-sans)",
                    fontWeight: 250,
                    fontVariationSettings: "'wght' 250",
                    fontSize: "clamp(1.35rem, 2.2vw, 1.85rem)",
                    lineHeight: 1.12,
                    letterSpacing: "-0.03em",
                  }}
                >
                  <LineReveal delay={0.07}>
                    <TS className="ts--wrap">{prevEntry.title}</TS>
                  </LineReveal>
                </Link>
              </div>
            ) : (
              <div />
            )}

            {nextEntry && (
              <div className="flex flex-col gap-2.5 items-start sm:items-end sm:text-right">
                <ItemReveal index={1}>
                  <span className="text-[11px] uppercase tracking-[0.1em] text-[#111111]/55">
                    Next entry
                  </span>
                </ItemReveal>
                <Link
                  to={`/journal/${nextEntry.slug}`}
                  aria-label={`Next entry: ${nextEntry.title}`}
                  className="no-underline text-[#111111] font-sans cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
                  style={{
                    fontFamily: "var(--font-sans)",
                    fontWeight: 250,
                    fontVariationSettings: "'wght' 250",
                    fontSize: "clamp(1.35rem, 2.2vw, 1.85rem)",
                    lineHeight: 1.12,
                    letterSpacing: "-0.03em",
                  }}
                >
                  <LineReveal delay={0.14}>
                    <TS className="ts--wrap">{nextEntry.title}</TS>
                  </LineReveal>
                </Link>
              </div>
            )}
          </nav>
        )}
      </div>
    </article>
  );
}

export default JournalEntryPage;
