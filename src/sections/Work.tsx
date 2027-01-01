/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Link } from "react-router-dom";
import { PROJECTS, featuredProjects } from "../data/projects";
import WorkShowcase from "../components/WorkShowcase";
import TS from "../components/TS";
import { ItemReveal, LineReveal } from "../components/Reveal";

const pad = (v: number) => String(v).padStart(2, "0");

/**
 * Work Section Orchestrator
 * Full-viewport sticky stacking project cards with scroll-driven scale & dim.
 * Bottom "All work" bookend matches the top "Selected work" t-title scale and
 * the 11px uppercase card metadata grammar so it clearly belongs to Work.
 */
export function Work() {
  const totalCount = pad(PROJECTS.length);

  return (
    <section
      id="work"
      data-theme="light"
      aria-label="Selected work"
      className="w-full relative z-10 bg-[#F5F4F0] text-[#111111] overflow-clip"
    >
      <div className="w-full max-w-[1600px] mx-auto px-6 sm:px-12 md:px-16 lg:px-20 pt-[18vh] pb-6 md:pb-8 flex flex-wrap items-baseline justify-between gap-4">
        <h2 className="t-title text-[#111111] m-0 p-0 leading-none">
          <LineReveal>Selected work</LineReveal>
        </h2>
      </div>

      <WorkShowcase projects={featuredProjects} variant="section" />

      <div className="relative z-10 w-full bg-[#F5F4F0]">
        <div className="w-full max-w-[1600px] mx-auto px-6 sm:px-12 md:px-16 lg:px-20 pt-14 md:pt-20 pb-20 md:pb-28 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div className="flex flex-col items-start gap-2.5">
            <ItemReveal index={0}>
              <span className="text-[11px] uppercase tracking-[0.12em] leading-none text-[#111111]/55">
                Archive
              </span>
            </ItemReveal>

            <Link
              to="/work"
              aria-label="View all work"
              className="t-title inline-block w-fit text-[#111111] no-underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
            >
              <LineReveal delay={0.07}>
                <TS>All work</TS>
              </LineReveal>
            </Link>
          </div>

          <ItemReveal index={1} className="flex flex-col sm:items-end gap-1.5 pb-1">
            <span className="text-[11px] uppercase tracking-[0.09em] leading-none text-[#111111]/55">
              Index
            </span>
            <span className="text-[11px] uppercase tracking-[0.05em] leading-[1.45] text-[#111111] tabular-nums">
              {totalCount} {PROJECTS.length === 1 ? "project" : "projects"}
            </span>
          </ItemReveal>
        </div>
      </div>
    </section>
  );
}

export default Work;
