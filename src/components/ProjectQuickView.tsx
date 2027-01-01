/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import ReactDOM from "react-dom";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { PROJECT_POSTER_META, type Project } from "../data/projects";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { lockScroll, unlockScroll } from "../lib/scrollLock";
import { REVEAL_EASE } from "./Reveal";
import TS from "./TS";

export interface ProjectQuickViewProps {
  projects: Project[];
  activeIndex: number | null;
  onClose: () => void;
  onSelectProject: (index: number) => void;
}

interface GallerySlide {
  src: string;
  alt: string;
  caption?: string;
}

const pad = (v: number) => String(v).padStart(2, "0");

/**
 * Editorial Quick-View Modal for Project Posters on the Home Page
 * - Strictly #F5F4F0 / #111111, zero divider lines, rounded pills, or heavy shadows
 * - Real factual project metrics (Year, Scope, Stack count, Key features count)
 * - Self-healing thumbnail gallery (automatically prunes any missing image URLs)
 * - Portal-rendered to escape sticky stacking contexts, full keyboard & focus trap a11y
 */
export function ProjectQuickView({
  projects,
  activeIndex,
  onClose,
  onSelectProject,
}: ProjectQuickViewProps) {
  const isOpen = activeIndex !== null && activeIndex >= 0 && activeIndex < projects.length;
  const project = isOpen ? projects[activeIndex] : null;
  const shouldReduceMotion = useReducedMotion();

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [failedSrcs, setFailedSrcs] = useState<Set<string>>(() => new Set());

  // Reset active slide when switching projects
  useEffect(() => {
    setActiveSlideIndex(0);
  }, [activeIndex]);

  // Build candidate gallery slides strictly from real project data
  const candidateSlides = useMemo<GallerySlide[]>(() => {
    if (!project) return [];
    const list: GallerySlide[] = [];
    if (project.image) {
      list.push({
        src: project.image,
        alt: project.title,
        caption: "Primary showcase view",
      });
    }
    if (project.gallery?.length) {
      project.gallery.forEach((item) => {
        if (item.src && item.src !== project.image) {
          list.push({
            src: item.src,
            alt: item.alt || project.title,
            caption: item.caption,
          });
        }
      });
    }
    return list;
  }, [project]);

  const verifiedSlides = useMemo(
    () => candidateSlides.filter((s) => !failedSrcs.has(s.src)),
    [candidateSlides, failedSrcs]
  );

  // Ensure active slide stays within verified bounds if an image fails to load
  useEffect(() => {
    if (activeSlideIndex >= verifiedSlides.length && verifiedSlides.length > 0) {
      setActiveSlideIndex(0);
    }
  }, [activeSlideIndex, verifiedSlides.length]);

  const markSrcFailed = (src: string) => {
    setFailedSrcs((prev) => {
      if (prev.has(src)) return prev;
      const next = new Set(prev);
      next.add(src);
      return next;
    });
  };

  // Scroll lock, dataset marker, focus capture & restore
  useEffect(() => {
    if (!isOpen || typeof document === "undefined") return;

    lastFocusedRef.current = document.activeElement as HTMLElement | null;
    document.body.dataset.quickView = "open";
    lockScroll("quickview");

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 30);

    return () => {
      window.clearTimeout(focusTimer);
      delete document.body.dataset.quickView;
      unlockScroll("quickview");
      lastFocusedRef.current?.focus?.();
    };
  }, [isOpen]);

  // Keyboard interactions: Escape, ArrowLeft/ArrowRight for gallery, Tab focus trap
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }

      if (verifiedSlides.length > 1) {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          setActiveSlideIndex((prev) => (prev + 1) % verifiedSlides.length);
          return;
        }
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          setActiveSlideIndex((prev) => (prev - 1 + verifiedSlides.length) % verifiedSlides.length);
          return;
        }
      }

      if (e.key === "Tab" && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first || !dialogRef.current.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last || !dialogRef.current.contains(document.activeElement)) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose, verifiedSlides.length]);

  if (typeof document === "undefined") return null;

  const posterMeta = project ? PROJECT_POSTER_META[project.slug] : undefined;
  const edgeType = posterMeta?.edgeType ?? project?.tags?.[0] ?? "Project";
  const currentSlide = verifiedSlides[activeSlideIndex] ?? verifiedSlides[0];
  const featureCount = project?.features?.length ?? 0;
  const stackCount = project?.stack.length ?? 0;
  const hasPrevProject = activeIndex !== null && projects.length > 1;
  const prevProjectIndex =
    activeIndex !== null ? (activeIndex - 1 + projects.length) % projects.length : 0;
  const nextProjectIndex = activeIndex !== null ? (activeIndex + 1) % projects.length : 0;

  return ReactDOM.createPortal(
    <AnimatePresence>
      {isOpen && project && (
        <motion.div
          key="quickview-backdrop"
          className="fixed inset-0 z-[1500] flex items-center justify-center p-4 sm:p-6 md:p-10 bg-[#111111]/75"
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0 }}
          transition={
            shouldReduceMotion
              ? { duration: 0 }
              : { duration: 0.28, ease: REVEAL_EASE }
          }
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onClose();
            }
          }}
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`quickview-title-${project.slug}`}
            data-lenis-prevent
            className="relative w-full max-w-[1180px] max-h-[90svh] overflow-y-auto bg-[#F5F4F0] text-[#111111] px-6 py-6 sm:px-9 sm:py-8 md:px-12 md:py-10 flex flex-col gap-7 md:gap-8"
            initial={shouldReduceMotion ? false : { opacity: 0, y: 24, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.985 }}
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { duration: 0.36, ease: REVEAL_EASE }
            }
          >
            {/* Top Framing Bar */}
            <div className="flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-baseline gap-3 text-[11px] uppercase tracking-[0.12em] leading-none">
                <span className="text-[#111111] tabular-nums">
                  {pad((activeIndex ?? 0) + 1)} / {pad(projects.length)}
                </span>
                <span className="text-[#111111]/55">{edgeType}</span>
                <span className="hidden sm:inline text-[#111111]/40 tabular-nums">
                  {project.year}
                </span>
              </div>

              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="Close project preview"
                className="inline-flex items-center min-h-[44px] px-2 -mr-2 text-[11px] uppercase tracking-[0.14em] leading-none text-[#111111] bg-transparent border-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
              >
                <TS caps={true}>Close</TS>
              </button>
            </div>

            {/* Main Split Editorial Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)] gap-8 lg:gap-12 items-start">
              {/* Left: Media Stage & Self-Healing Thumbnail Gallery */}
              <div className="flex flex-col gap-4 min-w-0">
                <div className="relative w-full aspect-[16/10] bg-[#111111]/[0.04] overflow-hidden">
                  <AnimatePresence mode="wait">
                    {currentSlide && (
                      <motion.img
                        key={currentSlide.src}
                        src={currentSlide.src}
                        alt={currentSlide.alt}
                        referrerPolicy="no-referrer"
                        onError={() => markSrcFailed(currentSlide.src)}
                        className="w-full h-full object-cover object-center"
                        initial={shouldReduceMotion ? false : { opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={
                          shouldReduceMotion
                            ? { duration: 0 }
                            : { duration: 0.25, ease: REVEAL_EASE }
                        }
                      />
                    )}
                  </AnimatePresence>
                </div>

                {/* Caption + Slide Counter */}
                <div className="flex items-baseline justify-between gap-4 text-[11px] leading-relaxed">
                  <span className="text-[#111111]/60 truncate">
                    {currentSlide?.caption || project.summary}
                  </span>
                  <span className="uppercase tracking-[0.1em] text-[#111111]/45 tabular-nums shrink-0">
                    {pad(Math.min(activeSlideIndex + 1, Math.max(1, verifiedSlides.length)))} /{" "}
                    {pad(Math.max(1, verifiedSlides.length))}
                  </span>
                </div>

                {/* Thumbnail Strip (shown when multiple verified slides are available) */}
                {verifiedSlides.length > 1 && (
                  <div
                    role="group"
                    aria-label="Project gallery thumbnails"
                    className="grid grid-cols-3 sm:grid-cols-4 gap-3 pt-1"
                  >
                    {verifiedSlides.map((slide, idx) => {
                      const selected = idx === activeSlideIndex;
                      return (
                        <button
                          key={slide.src}
                          type="button"
                          onClick={() => setActiveSlideIndex(idx)}
                          aria-label={`View image ${idx + 1} of ${verifiedSlides.length}: ${slide.alt}`}
                          aria-pressed={selected}
                          className={`group relative aspect-[16/10] w-full p-0 overflow-hidden bg-[#111111]/[0.05] cursor-pointer transition-opacity duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${
                            selected
                              ? "opacity-100 outline-1 outline-[#111111] outline-offset-2"
                              : "opacity-55 hover:opacity-90"
                          }`}
                        >
                          <img
                            src={slide.src}
                            alt=""
                            aria-hidden="true"
                            referrerPolicy="no-referrer"
                            onError={() => markSrcFailed(slide.src)}
                            className="w-full h-full object-cover object-center"
                          />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right: Overview, Key Metrics & Quick Actions */}
              <div className="flex flex-col gap-6 min-w-0">
                <div className="flex flex-col gap-3">
                  <h2
                    id={`quickview-title-${project.slug}`}
                    className="m-0 text-[#111111] font-sans [text-wrap:balance]"
                    style={{
                      fontFamily: "var(--font-sans)",
                      fontWeight: 250,
                      fontVariationSettings: "'wght' 250",
                      fontSize: "clamp(1.85rem, 3.2vw, 2.75rem)",
                      lineHeight: 1.0,
                      letterSpacing: "-0.04em",
                    }}
                  >
                    {project.title}
                  </h2>

                  <p className="m-0 text-[14px] md:text-[15px] leading-[1.6] text-[#111111]/75 max-w-[46ch]">
                    {project.summary}
                  </p>
                </div>

                {/* Key Metrics Grid (factual data from project record) */}
                <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-5">
                  <div className="min-w-0">
                    <dt className="text-[11px] uppercase tracking-[0.09em] text-[#111111]/55 mb-1.5">
                      Year
                    </dt>
                    <dd
                      className="m-0 text-[22px] leading-none text-[#111111] tabular-nums"
                      style={{
                        fontFamily: "var(--font-sans)",
                        fontWeight: 250,
                        fontVariationSettings: "'wght' 250",
                        letterSpacing: "-0.02em",
                      }}
                    >
                      {project.year}
                    </dd>
                  </div>

                  <div className="min-w-0">
                    <dt className="text-[11px] uppercase tracking-[0.09em] text-[#111111]/55 mb-1.5">
                      Stack depth
                    </dt>
                    <dd
                      className="m-0 text-[22px] leading-none text-[#111111] tabular-nums"
                      style={{
                        fontFamily: "var(--font-sans)",
                        fontWeight: 250,
                        fontVariationSettings: "'wght' 250",
                        letterSpacing: "-0.02em",
                      }}
                    >
                      {pad(stackCount)}{" "}
                      <span className="text-[12px] uppercase tracking-[0.08em] text-[#111111]/55">
                        tools
                      </span>
                    </dd>
                  </div>

                  <div className="min-w-0">
                    <dt className="text-[11px] uppercase tracking-[0.09em] text-[#111111]/55 mb-1.5">
                      Key features
                    </dt>
                    <dd
                      className="m-0 text-[22px] leading-none text-[#111111] tabular-nums"
                      style={{
                        fontFamily: "var(--font-sans)",
                        fontWeight: 250,
                        fontVariationSettings: "'wght' 250",
                        letterSpacing: "-0.02em",
                      }}
                    >
                      {pad(featureCount)}{" "}
                      <span className="text-[12px] uppercase tracking-[0.08em] text-[#111111]/55">
                        shipped
                      </span>
                    </dd>
                  </div>

                  <div className="min-w-0">
                    <dt className="text-[11px] uppercase tracking-[0.09em] text-[#111111]/55 mb-1.5">
                      Category
                    </dt>
                    <dd className="m-0 text-[12px] uppercase tracking-[0.06em] leading-[1.35] text-[#111111]">
                      {project.tags?.join(" · ") || edgeType}
                    </dd>
                  </div>
                </dl>

                {/* Role & Stack Details */}
                <div className="flex flex-col gap-3">
                  <div>
                    <span className="block text-[11px] uppercase tracking-[0.09em] text-[#111111]/55 mb-1">
                      Role
                    </span>
                    <span className="block text-[13px] leading-[1.5] text-[#111111]">
                      {project.role}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] uppercase tracking-[0.09em] text-[#111111]/55 mb-1">
                      Technologies
                    </span>
                    <span className="block text-[13px] leading-[1.5] text-[#111111]/85">
                      {project.stack.join(" · ")}
                    </span>
                  </div>
                </div>

                {/* Top 3 Highlighted Capabilities */}
                {project.features && project.features.length > 0 && (
                  <div className="flex flex-col gap-2.5">
                    <span className="text-[11px] uppercase tracking-[0.09em] text-[#111111]/55">
                      Highlights
                    </span>
                    <ul className="list-none m-0 p-0 flex flex-col gap-2">
                      {project.features.slice(0, 3).map((feat, idx) => (
                        <li
                          key={feat.title}
                          className="flex items-baseline gap-3 text-[13px] leading-[1.45] text-[#111111]/85"
                        >
                          <span className="font-editorial-italic italic text-[14px] text-[#111111]/50 tabular-nums shrink-0">
                            {pad(idx + 1)}
                          </span>
                          <span>{feat.title}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Action Row */}
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-2">
                  <Link
                    to={`/work/${project.slug}`}
                    onClick={onClose}
                    className="inline-flex items-center justify-center min-h-[44px] bg-[#111111] text-[#F5F4F0] px-6 py-3 text-[11px] font-medium uppercase tracking-[0.14em] leading-none no-underline whitespace-nowrap transition-opacity duration-300 hover:opacity-88 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
                  >
                    <TS caps={true}>Full case study</TS>
                  </Link>

                  {project.liveUrl && (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center min-h-[44px] text-[12px] text-[#111111] no-underline whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
                    >
                      <TS reverse>Live site</TS>
                    </a>
                  )}

                  {project.githubUrl && (
                    <a
                      href={project.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center min-h-[44px] text-[12px] text-[#111111] no-underline whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
                    >
                      <TS reverse>GitHub</TS>
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Project Switcher */}
            {hasPrevProject && (
              <div className="flex items-center justify-between gap-4 pt-2 shrink-0 text-[11px] uppercase tracking-[0.12em]">
                <button
                  type="button"
                  onClick={() => onSelectProject(prevProjectIndex)}
                  className="inline-flex items-center gap-2 min-h-[44px] px-0 bg-transparent border-0 text-[#111111]/75 hover:text-[#111111] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                >
                  <span className="tabular-nums text-[#111111]/45">
                    {pad(prevProjectIndex + 1)}
                  </span>
                  <TS caps={true}>Previous</TS>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectProject(nextProjectIndex)}
                  className="inline-flex items-center gap-2 min-h-[44px] px-0 bg-transparent border-0 text-[#111111]/75 hover:text-[#111111] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                >
                  <TS caps={true}>Next</TS>
                  <span className="tabular-nums text-[#111111]/45">
                    {pad(nextProjectIndex + 1)}
                  </span>
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export default ProjectQuickView;
