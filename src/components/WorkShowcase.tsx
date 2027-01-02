/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef } from "react";
import { Link } from "react-router-dom";
import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import {
  PROJECT_POSTER_META,
  getProjectTitleLines,
  type Project,
} from "../data/projects";
import { useReducedMotion } from "../hooks/useReducedMotion";
import ProjectMedia from "./ProjectMedia";
import TS from "./TS";
import { ItemReveal, LineReveal, MediaReveal } from "./Reveal";

export interface WorkShowcaseProps {
  projects: Project[];
  variant?: "section" | "page";
}

const pad = (v: number) => String(v).padStart(2, "0");
const HOLD_SVH = 0.45; // ~45vh hold after each card is fully visible

interface WorkPosterCardProps {
  key?: React.Key;
  project: Project;
  index: number;
  total: number;
  stackProgress: MotionValue<number>;
  shouldReduceMotion: boolean;
  variant: "section" | "page";
}

function WorkPosterCard({
  project,
  index,
  total,
  stackProgress,
  shouldReduceMotion,
  variant,
}: WorkPosterCardProps) {
  const isMirrored = index % 2 === 1;
  const isLast = index === total - 1;
  const formattedNum = pad(index + 1);
  const posterMeta = PROJECT_POSTER_META[project.slug];
  const edgeText = posterMeta?.edgeType ?? project.tags?.[0] ?? "Project";
  const titleLines = getProjectTitleLines(project);

  // Scroll interval for this card accounting for the 45svh hold after each card pins
  const stride = 1 + HOLD_SVH;
  const totalHeight = Math.max(1, total * stride);
  const scrollSpan = Math.max(0.01, totalHeight - 1);
  const holdEndScroll = index * stride + HOLD_SVH;
  const stackStart = Math.min(holdEndScroll / scrollSpan, 1);
  const stackEnd = Math.min((holdEndScroll + 1) / scrollSpan, 1);

  const cardScale = useTransform(
    stackProgress,
    [stackStart, stackEnd],
    shouldReduceMotion || isLast ? [1, 1] : [1, 0.95]
  );

  // Subtle vertical counter-drift between media frame and title (driven by non-sticky container scroll)
  const cardEnterStart = Math.max(0, (index * stride - 0.8) / scrollSpan);
  const driftEnd = Math.min(1, (index * stride + stride) / scrollSpan);
  const mediaParallaxY = useTransform(
    stackProgress,
    [cardEnterStart, driftEnd],
    shouldReduceMotion ? [0, 0] : isMirrored ? [14, -14] : [-14, 14]
  );

  const HeadingTag = variant === "page" ? "h2" : "h3";

  return (
    <article
      aria-label={`Project ${formattedNum}: ${project.title}`}
      style={{ zIndex: index + 1 }}
      className={
        shouldReduceMotion
          ? "relative w-full bg-[#F5F4F0]"
          : "sticky top-0 [@media(max-height:520px)]:relative w-full h-[100vh] supports-[height:100svh]:h-[100svh] [@media(max-height:520px)]:h-auto"
      }
    >
      <motion.div
        style={
          shouldReduceMotion
            ? undefined
            : {
                scale: cardScale,
                transformOrigin: "center top",
                willChange: isLast ? undefined : "transform",
              }
        }
        className="work-poster-surface relative w-full h-full flex flex-col justify-between bg-[#F5F4F0] text-[#111111] rounded-t-[24px] md:rounded-t-[32px] overflow-clip"
      >
        {/* Vertical rotated edge label — comfortably placed in desktop outer margin */}
        <span
          aria-hidden="true"
          className={`work-poster-edge hidden lg:block absolute top-1/2 -translate-y-1/2 z-30 pointer-events-none select-none text-[11px] uppercase tracking-[0.14em] leading-none text-[#111111]/55 tabular-nums whitespace-nowrap ${
            isMirrored ? "left-5 work-poster-edge-left" : "right-5"
          }`}
        >
          {edgeText}
        </span>

        {/* Inner Poster Container — keeps metadata row inside 100svh across mobile, tablet, and desktop */}
        <div className="relative z-10 w-full h-full max-w-[1600px] mx-auto px-5 sm:px-10 md:px-14 lg:px-20 pt-16 pb-6 sm:pt-20 sm:pb-8 md:pt-[84px] md:pb-[9vh] md:supports-[height:100svh]:pb-[9svh] flex flex-col justify-between gap-4 sm:gap-6 md:gap-5">
          {/* 1. Top Row: Permanently outlined index number + optional Client work attribution */}
          <div
            className={`flex items-baseline justify-between gap-4 sm:gap-6 flex-shrink-0 ${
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
                isMirrored ? "items-end md:items-start text-right md:text-left" : "items-end text-right"
              }`}
            >
              {posterMeta?.clientLabel ? (
                <p className="m-0 flex items-baseline gap-2 flex-wrap justify-end md:justify-start">
                  <span className="font-editorial-italic italic font-normal text-[17px] sm:text-[19px] md:text-[23px] leading-none text-[#111111]">
                    {posterMeta.clientLabel}
                  </span>
                  {posterMeta.clientName && (
                    <>
                      <span aria-hidden="true" className="text-[#111111]/35 text-xs">
                        /
                      </span>
                      <span className="text-[12px] sm:text-[13px] md:text-[14px] text-[#111111]/75 tracking-[0.01em]">
                        {posterMeta.clientName}
                      </span>
                    </>
                  )}
                </p>
              ) : (
                <span className="lg:hidden text-[11px] uppercase tracking-[0.12em] text-[#111111]/55 tabular-nums">
                  {edgeText}
                </span>
              )}
              {posterMeta?.clientLabel && (
                <span className="lg:hidden text-[11px] uppercase tracking-[0.12em] text-[#111111]/55 tabular-nums">
                  {project.year}
                </span>
              )}
            </ItemReveal>
          </div>

          {/* 2. Center Editorial Layout: text ~46%, fixed 16/10 media frame 48% on desktop / full width on mobile */}
          <div className="flex-1 min-h-0 flex flex-col md:flex-row items-center justify-center md:justify-between gap-4 sm:gap-6 md:gap-10 lg:gap-12">
            {/* Typographic Column (title + summary) */}
            <div
              className={`w-full md:w-[46%] flex flex-col gap-2.5 sm:gap-4 md:gap-5 min-w-0 ${
                isMirrored ? "md:order-2 md:items-end md:text-right" : "md:order-1 md:items-start text-left"
              }`}
            >
              <HeadingTag
                className="m-0 p-0 text-[#111111] font-sans w-full"
                style={{
                  fontFamily: "var(--font-sans)",
                  fontWeight: 250,
                  fontVariationSettings: "'wght' 250",
                  fontSize: "clamp(1.75rem, min(5.4vw, 7.6svh), 5.25rem)",
                  lineHeight: 0.98,
                  letterSpacing: "-0.04em",
                }}
              >
                {titleLines.map((line, lineIdx) => (
                  <LineReveal
                    key={`${project.slug}-line-${lineIdx}`}
                    delay={lineIdx * 0.07}
                  >
                    {line}
                  </LineReveal>
                ))}
              </HeadingTag>

              <LineReveal delay={0.14}>
                <p className="m-0 text-[13px] sm:text-[14px] md:text-[15px] leading-[1.5] sm:leading-[1.6] text-[#111111]/75 max-w-[46ch] line-clamp-3 md:line-clamp-none">
                  {project.description}
                </p>
              </LineReveal>
            </div>

            {/* Media Column (full uncropped screenshot, 48% width on desktop, full width on mobile) */}
            <motion.div
              style={{
                y: shouldReduceMotion ? 0 : mediaParallaxY,
                mixBlendMode: "multiply",
              }}
              className={`work-poster-media-wrap w-full md:w-[48%] shrink-0 min-w-0 ${
                isMirrored ? "md:order-1" : "md:order-2"
              }`}
            >
              <Link
                to={`/work/${project.slug}`}
                aria-label={`View project: ${project.title}`}
                style={
                  project.imageWidth && project.imageHeight
                    ? { aspectRatio: `${project.imageWidth} / ${project.imageHeight}` }
                    : undefined
                }
                className="work-poster-media-link block relative w-full bg-[#F5F4F0] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
              >
                <MediaReveal className="w-full h-full" innerClassName="w-full h-full relative">
                  <ProjectMedia
                    project={project}
                    mode="overlay"
                    loading="lazy"
                    fetchPriority="auto"
                    imgClassName="work-poster-media block w-full h-full object-contain"
                    sizes="(max-width: 767px) calc(100vw - 40px), (max-width: 1600px) 48vw, 720px"
                  />
                </MediaReveal>
              </Link>
            </motion.div>
          </div>

          {/* 3. Bottom Editorial Metadata Grid: 11px uppercase Role / Stack / Year + "View project" */}
          <div className="pt-1 sm:pt-2 md:pt-3 flex-shrink-0">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-y-2.5 sm:gap-y-4 md:gap-x-8 items-end">
              <dl
                className={`m-0 md:col-span-9 grid grid-cols-2 sm:grid-cols-3 gap-x-5 sm:gap-x-8 gap-y-2.5 sm:gap-y-4 ${
                  isMirrored ? "md:order-2" : "md:order-1"
                }`}
              >
                <ItemReveal index={0} className="min-w-0">
                  <dt className="text-[10px] sm:text-[11px] uppercase tracking-[0.09em] text-[#111111]/55 mb-1">
                    Role
                  </dt>
                  <dd className="m-0 text-[10px] sm:text-[11px] uppercase tracking-[0.05em] leading-[1.4] text-[#111111]">
                    {project.role}
                  </dd>
                </ItemReveal>

                <ItemReveal index={1} className="min-w-0 hidden sm:block">
                  <dt className="text-[10px] sm:text-[11px] uppercase tracking-[0.09em] text-[#111111]/55 mb-1">
                    Stack
                  </dt>
                  <dd className="m-0 text-[10px] sm:text-[11px] uppercase tracking-[0.05em] leading-[1.4] text-[#111111]">
                    {project.stack.join(", ")}
                  </dd>
                </ItemReveal>

                <ItemReveal index={2} className="min-w-0">
                  <dt className="text-[10px] sm:text-[11px] uppercase tracking-[0.09em] text-[#111111]/55 mb-1">
                    Year
                  </dt>
                  <dd className="m-0 text-[10px] sm:text-[11px] uppercase tracking-[0.05em] leading-[1.4] text-[#111111] tabular-nums">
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
                  className="inline-flex items-center min-h-[40px] sm:min-h-[44px] text-[12px] md:text-[13px] uppercase tracking-[0.09em] text-[#111111] no-underline whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
                >
                  <TS caps={true}>View project</TS>
                </Link>
              </ItemReveal>
            </div>
          </div>
        </div>
      </motion.div>
    </article>
  );
}

export function WorkShowcase({
  projects,
  variant = "section",
}: WorkShowcaseProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });

  if (projects.length === 0) {
    return (
      <div className="w-full max-w-[1600px] mx-auto px-6 sm:px-12 md:px-16 lg:px-20 py-24 text-[#111111]/70">
        No projects match the selected filter.
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative w-full">
      {projects.map((project, idx) => (
        <React.Fragment key={project.slug}>
          <WorkPosterCard
            project={project}
            index={idx}
            total={projects.length}
            stackProgress={scrollYProgress}
            shouldReduceMotion={shouldReduceMotion}
            variant={variant}
          />
          {!shouldReduceMotion && (
            <div
              aria-hidden="true"
              className="[@media(max-height:520px)]:hidden w-full h-[45vh] supports-[height:100svh]:h-[45svh] pointer-events-none"
            />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

export default WorkShowcase;
