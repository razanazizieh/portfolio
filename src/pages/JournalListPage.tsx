/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { getEntries } from "../data/journal";
import TS from "../components/TS";
import { ItemReveal, LineReveal } from "../components/Reveal";

const pad = (v: number) => String(v).padStart(2, "0");

/**
 * Journal List Page (/journal)
 * - Normal flow (no sticky panels)
 * - Date rendered as a vertical rotated label alongside each entry row
 * - Large thin Inter title rows keeping the existing per-letter <TS> italic serif hover (no lift)
 * - MaskReveal 0.9s cubic-bezier(0.22, 1, 0.36, 1)
 * - #F5F4F0 / #111111 only, no divider lines, arrows, or underlines
 */
export function JournalListPage() {
  const currentEntries = getEntries();
  const totalCount = currentEntries.length;

  return (
    <div
      data-theme="light"
      className="relative w-full min-h-screen bg-[#F5F4F0] text-[#111111] overflow-x-clip"
    >
      <Helmet>
        <title>Journal — Razan Azizieh</title>
        <meta
          name="description"
          content="Writing and technical notes by Razan Azizieh on front-end systems, distributed fault tolerance, and calm interfaces."
        />
      </Helmet>

      {/* Right vertical rotated edge label */}
      <span
        aria-hidden="true"
        className="work-poster-edge hidden lg:block absolute top-52 right-5 z-10 pointer-events-none select-none text-[11px] uppercase tracking-[0.14em] leading-none text-[#111111]/55 whitespace-nowrap"
      >
        Writing · Archive
      </span>

      <div className="w-full max-w-[1600px] mx-auto px-6 sm:px-12 md:px-16 lg:px-20 pt-28 pb-24 md:pt-36 md:pb-32">
        {/* Top back link */}
        <div className="mb-14 md:mb-20">
          <LineReveal delay={0}>
            <Link
              to="/"
              aria-label="Return to home"
              className="inline-flex items-center min-h-[44px] text-[11px] uppercase tracking-[0.1em] text-[#111111] no-underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
            >
              <TS caps={true}>Home</TS>
            </Link>
          </LineReveal>
        </div>

        {/* Page Heading */}
        <header className="mb-20 md:mb-28 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <h1
            className="m-0 p-0 text-[#111111] font-sans"
            style={{
              fontFamily: "var(--font-sans)",
              fontWeight: 200,
              fontVariationSettings: "'wght' 200",
              fontSize: "clamp(3rem, 8.5vw, 7.5rem)",
              lineHeight: 0.94,
              letterSpacing: "-0.045em",
            }}
          >
            <LineReveal delay={0.07}>Journal</LineReveal>
          </h1>

          <div className="flex flex-col items-start md:items-end gap-1.5 md:pb-2">
            <LineReveal delay={0.14}>
              <span className="font-editorial-italic italic font-normal text-[20px] md:text-[24px] leading-none text-[#111111]">
                Notes &amp; essays
              </span>
            </LineReveal>
            <LineReveal delay={0.21}>
              <span className="text-[11px] uppercase tracking-[0.1em] text-[#111111]/55 tabular-nums">
                {totalCount} {totalCount === 1 ? "entry" : "entries"}
              </span>
            </LineReveal>
          </div>
        </header>

        {/* Entries List in Normal Flow */}
        <section
          data-theme="light"
          aria-label="Entries"
          className="flex flex-col gap-20 md:gap-28"
        >
          {totalCount === 0 ? (
            <p
              className="m-0 text-[#111111] font-sans max-w-[36ch]"
              style={{
                fontFamily: "var(--font-sans)",
                fontWeight: 250,
                fontVariationSettings: "'wght' 250",
                fontSize: "clamp(1.75rem, 3.6vw, 3.25rem)",
                lineHeight: 1.12,
                letterSpacing: "-0.03em",
              }}
            >
              <LineReveal delay={0.07}>
                First entry coming soon. I&apos;ll write about what I learn while building.
              </LineReveal>
            </p>
          ) : (
            currentEntries.map((entry, idx) => {
              const baseDelay = idx * 0.07;
              const formattedNum = pad(idx + 1);

              return (
                <article key={entry.slug} className="w-full min-w-0">
                  <Link
                    to={`/journal/${entry.slug}`}
                    className="grid grid-cols-1 md:grid-cols-12 gap-y-5 md:gap-x-8 items-start no-underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
                  >
                    {/* Date as vertical rotated label + outlined index number */}
                    <div className="md:col-span-3 flex items-start gap-6 md:gap-8">
                      <ItemReveal delay={baseDelay}>
                        <span
                          aria-hidden="true"
                          className="work-stroke-num work-stroke-num--outline tabular-nums select-none leading-none"
                        >
                          {formattedNum}
                        </span>
                      </ItemReveal>

                      <ItemReveal delay={baseDelay} className="hidden md:block">
                        <time
                          dateTime={entry.date}
                          className="work-poster-edge work-poster-edge-left text-[11px] uppercase tracking-[0.14em] leading-none text-[#111111]/60 tabular-nums whitespace-nowrap pt-1"
                        >
                          {entry.date}
                        </time>
                      </ItemReveal>

                      <ItemReveal delay={baseDelay} className="md:hidden flex flex-col gap-1 text-[11px] uppercase tracking-[0.1em] text-[#111111]/60 tabular-nums pt-1">
                        <time dateTime={entry.date}>{entry.date}</time>
                        <span>{entry.readingMinutes} min read</span>
                      </ItemReveal>
                    </div>

                    {/* Large thin title row with per-letter italic hover + summary */}
                    <div className="md:col-span-7 flex flex-col gap-4 min-w-0">
                      <h2
                        className="m-0 p-0 text-[#111111] font-sans [text-wrap:balance]"
                        style={{
                          fontFamily: "var(--font-sans)",
                          fontWeight: 250,
                          fontVariationSettings: "'wght' 250",
                          fontSize: "clamp(2rem, 4.8vw, 4.5rem)",
                          lineHeight: 1.0,
                          letterSpacing: "-0.04em",
                        }}
                      >
                        <LineReveal delay={baseDelay + 0.07}>
                          <TS className="ts--wrap">{entry.title}</TS>
                        </LineReveal>
                      </h2>

                      <LineReveal delay={baseDelay + 0.14}>
                        <p className="m-0 text-[14px] md:text-[15px] leading-[1.65] text-[#111111]/75 max-w-[54ch]">
                          {entry.summary}
                        </p>
                      </LineReveal>
                    </div>

                    {/* Reading time & action */}
                    <div className="md:col-span-2 flex flex-col items-start md:items-end gap-2 pt-1">
                      <ItemReveal delay={baseDelay + 0.14} className="hidden md:block">
                        <span className="text-[11px] uppercase tracking-[0.1em] text-[#111111]/55 tabular-nums whitespace-nowrap">
                          {entry.readingMinutes} min read
                        </span>
                      </ItemReveal>

                      <ItemReveal delay={baseDelay + 0.21}>
                        <span className="inline-flex items-center min-h-[44px] text-[11px] uppercase tracking-[0.1em] text-[#111111] whitespace-nowrap">
                          <TS caps={true}>Read entry</TS>
                        </span>
                      </ItemReveal>
                    </div>
                  </Link>
                </article>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}

export default JournalListPage;
