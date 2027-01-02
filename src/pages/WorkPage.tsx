/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import {
  PROJECTS,
  PROJECT_POSTER_META,
  getProjectTitleLines,
  type Project,
} from "../data/projects";
import ProjectMedia from "../components/ProjectMedia";
import TS from "../components/TS";
import { ItemReveal, LineReveal, MediaReveal } from "../components/Reveal";

const pad = (v: number) => String(v).padStart(2, "0");

interface WorkPageRowProps {
  key?: React.Key;
  project: Project;
  index: number;
}

function WorkPageRow({ project, index }: WorkPageRowProps) {
  const isMirrored = index % 2 === 1;
  const formattedNum = pad(index + 1);
  const meta = PROJECT_POSTER_META[project.slug];
  const edgeText = meta?.edgeType ?? project.tags?.[0] ?? "Project";
  const titleLines = getProjectTitleLines(project);

  return (
    <article
      aria-label={`Project ${formattedNum}: ${project.title}`}
      className="relative w-full bg-[#F5F4F0] text-[#111111] overflow-x-clip py-16 md:py-24 lg:py-28"
    >
      {/* Vertical rotated edge label */}
      <span
        aria-hidden="true"
        className={`work-poster-edge hidden lg:block absolute top-1/2 -translate-y-1/2 z-10 pointer-events-none select-none text-[11px] uppercase tracking-[0.14em] leading-none text-[#111111]/55 tabular-nums whitespace-nowrap ${
          isMirrored ? "left-5 work-poster-edge-left" : "right-5"
        }`}
      >
        {edgeText}
      </span>

      <div className="relative z-10 w-full max-w-[1600px] mx-auto px-6 sm:px-12 md:px-16 lg:px-20 flex flex-col gap-10 md:gap-12">
        {/* Top Row: Outlined index number + optional attribution */}
        <div
          className={`flex items-baseline justify-between gap-6 ${
            isMirrored ? "md:flex-row-reverse" : "flex-row"
          }`}
        >
          <span
            aria-hidden="true"
            className="work-stroke-num work-stroke-num--outline tabular-nums select-none leading-none"
          >
            {formattedNum}
          </span>

          <ItemReveal
            index={0}
            className={`flex flex-col gap-1 ${
              isMirrored
                ? "items-end md:items-start text-right md:text-left"
                : "items-end text-right"
            }`}
          >
            {meta?.clientLabel ? (
              <p className="m-0 flex items-baseline gap-2 flex-wrap justify-end md:justify-start">
                <span className="font-editorial-italic italic font-normal text-[19px] md:text-[23px] leading-none text-[#111111]">
                  {meta.clientLabel}
                </span>
                {meta.clientName && (
                  <>
                    <span aria-hidden="true" className="text-[#111111]/35 text-xs">
                      /
                    </span>
                    <span className="text-[13px] md:text-[14px] text-[#111111]/75 tracking-[0.01em]">
                      {meta.clientName}
                    </span>
                  </>
                )}
              </p>
            ) : (
              <span className="lg:hidden text-[11px] uppercase tracking-[0.12em] text-[#111111]/55 tabular-nums">
                {edgeText}
              </span>
            )}
            {meta?.clientLabel && (
              <span className="lg:hidden text-[11px] uppercase tracking-[0.12em] text-[#111111]/55 tabular-nums">
                {project.year}
              </span>
            )}
          </ItemReveal>
        </div>

        {/* Center Editorial Layout: text ~46%, fixed 16/10 media frame 48% on desktop / full width on mobile */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-8 md:gap-10 lg:gap-12">
          <div
            className={`w-full md:w-[46%] flex flex-col gap-5 md:gap-6 min-w-0 ${
              isMirrored
                ? "md:order-2 md:items-end md:text-right"
                : "md:order-1 md:items-start text-left"
            }`}
          >
            <h2
              className="m-0 p-0 text-[#111111] font-sans w-full"
              style={{
                fontFamily: "var(--font-sans)",
                fontWeight: 250,
                fontVariationSettings: "'wght' 250",
                fontSize: "clamp(2.25rem, 5.2vw, 4.9rem)",
                lineHeight: 0.98,
                letterSpacing: "-0.04em",
              }}
            >
              <Link
                to={`/work/${project.slug}`}
                aria-label={`View project: ${project.title}`}
                className="block no-underline text-[#111111] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
              >
                {titleLines.map((line, lineIdx) => (
                  <LineReveal key={`${project.slug}-line-${lineIdx}`} delay={lineIdx * 0.07}>
                    <TS className="ts--wrap">{line}</TS>
                  </LineReveal>
                ))}
              </Link>
            </h2>

            <LineReveal delay={0.14}>
              <p className="m-0 text-[14px] md:text-[15px] leading-[1.6] text-[#111111]/75 max-w-[46ch]">
                {project.description}
              </p>
            </LineReveal>
          </div>

          <div
            className={`w-full md:w-[48%] shrink-0 min-w-0 ${
              isMirrored ? "md:order-1" : "md:order-2"
            }`}
          >
            <Link
              to={`/work/${project.slug}`}
              aria-label={`Open project: ${project.title}`}
              style={{
                mixBlendMode: "multiply",
                ...(project.imageWidth && project.imageHeight
                  ? { aspectRatio: `${project.imageWidth} / ${project.imageHeight}` }
                  : {}),
              }}
              className="work-poster-media-link block relative w-full bg-[#F5F4F0] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
            >
              <MediaReveal className="w-full h-full" innerClassName="w-full h-full relative">
                <ProjectMedia
                  project={project}
                  mode="overlay"
                  loading={index === 0 ? "eager" : "lazy"}
                  fetchPriority={index === 0 ? "high" : "auto"}
                  imgClassName="work-poster-media block w-full h-full object-contain"
                />
              </MediaReveal>
            </Link>
          </div>
        </div>

        {/* Bottom 11px uppercase metadata + View project */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-y-5 md:gap-x-8 items-end">
          <dl
            className={`m-0 md:col-span-9 grid grid-cols-1 sm:grid-cols-3 gap-x-8 gap-y-4 ${
              isMirrored ? "md:order-2" : "md:order-1"
            }`}
          >
            <ItemReveal index={0} className="min-w-0">
              <dt className="text-[11px] uppercase tracking-[0.09em] text-[#111111]/55 mb-1.5">
                Role
              </dt>
              <dd className="m-0 text-[11px] uppercase tracking-[0.05em] leading-[1.45] text-[#111111]">
                {project.role}
              </dd>
            </ItemReveal>

            <ItemReveal index={1} className="min-w-0">
              <dt className="text-[11px] uppercase tracking-[0.09em] text-[#111111]/55 mb-1.5">
                Stack
              </dt>
              <dd className="m-0 text-[11px] uppercase tracking-[0.05em] leading-[1.45] text-[#111111]">
                {project.stack.join(", ")}
              </dd>
            </ItemReveal>

            <ItemReveal index={2} className="min-w-0">
              <dt className="text-[11px] uppercase tracking-[0.09em] text-[#111111]/55 mb-1.5">
                Year
              </dt>
              <dd className="m-0 text-[11px] uppercase tracking-[0.05em] leading-[1.45] text-[#111111] tabular-nums">
                {project.year}
              </dd>
            </ItemReveal>
          </dl>

          <ItemReveal
            index={3}
            className={`md:col-span-3 flex items-center ${
              isMirrored
                ? "md:order-1 justify-start"
                : "md:order-2 justify-start md:justify-end"
            }`}
          >
            <Link
              to={`/work/${project.slug}`}
              className="inline-flex items-center min-h-[44px] text-[11px] uppercase tracking-[0.1em] text-[#111111] no-underline whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
            >
              <TS caps={true}>View project</TS>
            </Link>
          </ItemReveal>
        </div>
      </div>
    </article>
  );
}

/**
 * Work Page (/work)
 * - Normal flow (no sticky panels)
 * - Thin Inter display typography, 11px uppercase metadata, outlined index numbers, rotated edge labels
 * - MaskReveal 0.9s cubic-bezier(0.22, 1, 0.36, 1)
 * - #F5F4F0 / #111111 only, no divider lines, arrows, or underlines
 */
export default function WorkPage() {
  const [selectedTag, setSelectedTag] = useState<string>("All");

  const allProjects = PROJECTS;
  const showFilters = allProjects.length >= 8;

  const distinctTags = useMemo(() => {
    if (!showFilters) return [];
    const tagsSet = new Set<string>();
    allProjects.forEach((proj) => {
      proj.tags?.forEach((tag) => {
        if (tag.trim()) tagsSet.add(tag.trim());
      });
    });
    return Array.from(tagsSet);
  }, [allProjects, showFilters]);

  const filteredProjects = useMemo(() => {
    if (!showFilters || selectedTag === "All") {
      return allProjects;
    }
    return allProjects.filter((p) => p.tags?.includes(selectedTag));
  }, [allProjects, showFilters, selectedTag]);

  return (
    <div
      data-theme="light"
      className="relative w-full min-h-screen bg-[#F5F4F0] text-[#111111] overflow-x-clip"
    >
      <Helmet>
        <title>Work — Razan Azizieh</title>
        <meta
          name="description"
          content="Selected and complete front-end projects, interfaces, and web systems by Razan Azizieh."
        />
        <meta property="og:title" content="Work — Razan Azizieh" />
        <meta
          property="og:description"
          content="Selected and complete front-end projects, interfaces, and web systems by Razan Azizieh."
        />
      </Helmet>

      {/* Top Editorial Header (Normal Flow) */}
      <header className="relative w-full max-w-[1600px] mx-auto px-6 sm:px-12 md:px-16 lg:px-20 pt-28 pb-10 md:pt-36 md:pb-14">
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

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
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
            <LineReveal delay={0.07}>Work</LineReveal>
          </h1>

          <div className="flex flex-col items-start md:items-end gap-1.5 md:pb-2">
            <LineReveal delay={0.14}>
              <span className="font-editorial-italic italic font-normal text-[20px] md:text-[24px] leading-none text-[#111111]">
                Selected archive
              </span>
            </LineReveal>
            <LineReveal delay={0.21}>
              <span className="text-[11px] uppercase tracking-[0.1em] text-[#111111]/55 tabular-nums">
                {filteredProjects.length}{" "}
                {filteredProjects.length === 1 ? "project" : "projects"}
              </span>
            </LineReveal>
          </div>
        </div>

        {/* Filter Row: rendered ONLY when total projects >= 8 */}
        {showFilters && (
          <nav
            aria-label="Filter projects by tag"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-10 text-[11px] uppercase tracking-[0.1em] text-[#111111]"
          >
            <button
              type="button"
              onClick={() => setSelectedTag("All")}
              className="bg-transparent border-none p-0 cursor-pointer text-inherit min-h-[44px]"
            >
              <TS caps={true} active={selectedTag === "All"}>
                All
              </TS>
            </button>
            {distinctTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(tag)}
                className="bg-transparent border-none p-0 cursor-pointer text-inherit min-h-[44px]"
              >
                <TS caps={true} active={selectedTag === tag}>
                  {tag}
                </TS>
              </button>
            ))}
          </nav>
        )}
      </header>

      {/* Normal-flow project rows (no sticky panels) */}
      <section
        data-theme="light"
        aria-label="Projects list"
        className="w-full pb-20 md:pb-28"
      >
        {filteredProjects.length === 0 ? (
          <div className="w-full max-w-[1600px] mx-auto px-6 sm:px-12 md:px-16 lg:px-20 py-24">
            <p className="m-0 text-[15px] text-[#111111]/70">
              No projects match the selected filter.
            </p>
          </div>
        ) : (
          filteredProjects.map((project, idx) => (
            <WorkPageRow key={project.slug} project={project} index={idx} />
          ))
        )}
      </section>
    </div>
  );
}

export { WorkPage };
