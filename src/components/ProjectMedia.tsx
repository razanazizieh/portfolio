/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from "react";
import type { Project } from "../data/projects";
import { isFilled } from "../lib/isFilled";
import { useReducedMotion } from "../hooks/useReducedMotion";

export interface ProjectMediaProps {
  project: Project;
  /** Optional loading strategy for the fallback/poster image. */
  loading?: "eager" | "lazy";
  /** Optional fetch priority for the fallback/poster image. */
  fetchPriority?: "high" | "low" | "auto";
  /** Use an overlay pattern (card/row posters) or replacement mode (case study hero). */
  mode?: "overlay" | "replace";
  /** Custom class names for the rendered <img> element. */
  imgClassName?: string;
  /** Custom inline style for the rendered <img> element. */
  imgStyle?: React.CSSProperties;
  /** Custom class names for the rendered <video> element. */
  videoClassName?: string;
  /** Custom inline style for the rendered <video> element. */
  videoStyle?: React.CSSProperties;
  /** When true (replace mode), play/pause the video via IntersectionObserver. */
  observeVisibility?: boolean;
  /** Optional callback fired when the image fails to load. */
  onImageError?: () => void;
  /** Responsive sizes attribute paired with project.imageSrcSet. */
  sizes?: string;
  /** Intrinsic image width for layout stability. */
  width?: number;
  /** Intrinsic image height for layout stability. */
  height?: number;
}

/**
 * Shared project image/video renderer.
 * Renders a <video> ONLY when `project.videoAvailable === true` and `project.video.src`
 * is present, preventing 404 requests for missing video files across WorkShowcase,
 * WorkPage, and ProjectPage.
 */
export function ProjectMedia({
  project,
  loading = "lazy",
  fetchPriority = "auto",
  mode = "overlay",
  imgClassName = "work-poster-media block w-full h-auto",
  imgStyle,
  videoClassName = "work-poster-media absolute inset-0 w-full h-full object-contain object-center",
  videoStyle,
  observeVisibility = false,
  onImageError,
  sizes = "(max-width: 767px) calc(100vw - 40px), (max-width: 1600px) 48vw, 720px",
  width,
  height,
}: ProjectMediaProps) {
  const [videoReady, setVideoReady] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const shouldReduceMotion = useReducedMotion();

  const videoSrc = project.video?.src;
  const shouldRenderVideo = Boolean(
    project.videoAvailable === true &&
      videoSrc &&
      isFilled(videoSrc) &&
      !videoError
  );

  useEffect(() => {
    setVideoReady(false);
    setVideoError(false);
  }, [project.slug, videoSrc, project.videoAvailable]);

  useEffect(() => {
    if (!observeVisibility || !shouldRenderVideo || shouldReduceMotion) return;
    const videoEl = videoRef.current;
    if (!videoEl) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          videoEl.play().catch(() => {});
        } else {
          videoEl.pause();
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(videoEl);
    return () => observer.disconnect();
  }, [observeVisibility, shouldRenderVideo, shouldReduceMotion]);

  if (mode === "replace" && shouldRenderVideo && videoSrc) {
    return (
      <video
        ref={videoRef}
        src={videoSrc}
        poster={project.video?.poster ?? project.image}
        muted
        loop
        playsInline
        preload="metadata"
        onCanPlay={() => setVideoReady(true)}
        onError={() => setVideoError(true)}
        className={videoClassName}
        style={videoStyle}
      />
    );
  }

  return (
    <>
      {project.image && (
        <img
          src={project.image}
          srcSet={project.imageSrcSet}
          sizes={project.imageSrcSet ? sizes : undefined}
          alt={project.title}
          referrerPolicy="no-referrer"
          width={width ?? project.imageWidth ?? 1920}
          height={height ?? project.imageHeight ?? 1080}
          loading={loading}
          fetchPriority={fetchPriority}
          decoding="async"
          onError={onImageError}
          className={imgClassName}
          style={imgStyle}
        />
      )}

      {mode === "overlay" && shouldRenderVideo && videoSrc && (
        <video
          ref={videoRef}
          autoPlay={!shouldReduceMotion}
          loop
          muted
          playsInline
          preload="metadata"
          poster={project.video?.poster ?? project.image}
          onCanPlay={() => setVideoReady(true)}
          onError={() => setVideoError(true)}
          aria-hidden="true"
          className={`${videoClassName} ${videoReady ? "opacity-100" : "opacity-0"}`}
          style={videoStyle}
        >
          <source src={videoSrc} type="video/mp4" />
        </video>
      )}
    </>
  );
}

export default ProjectMedia;
