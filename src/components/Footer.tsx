/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from "react";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { scrollToTop } from "../lib/scroll";
import { getLenis } from "../lib/lenis";
import HL from "./HL";
import { TS } from "./TS";
import { ItemReveal, LineReveal } from "./Reveal";
import siteContent from "../content/site";

function formatDamascusTime(date: Date): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Damascus",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(date);
  } catch {
    return date.toTimeString().slice(0, 8);
  }
}

function isDamascusWorkingHours(date: Date): boolean {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Damascus",
      hour: "2-digit",
      weekday: "short",
      hour12: false,
    }).formatToParts(date);
    const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 12);
    const weekday = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
    // Sunday–Thursday 09:00–19:00 Asia/Damascus
    const isWorkday = weekday !== "Fri" && weekday !== "Sat";
    return isWorkday && hour >= 9 && hour < 19;
  } catch {
    const h = date.getHours();
    return h >= 9 && h < 19;
  }
}

export interface FooterProps {
  isCurtain?: boolean;
}

/**
 * Editorial Dark Footer World
 * Only #111111 and #F5F4F0. No divider lines, arrows, icons, or underlines.
 * Layout (top to bottom):
 * 1. Huge italic serif email spanning most of the width; hover swaps to thin Inter; click copies -> "Copied"
 * 2. Live Damascus local time (11px uppercase, 1s tick)
 * 3. LinkedIn, GitHub, Privacy as 11px uppercase plain text with italic serif hover
 * 4. Full-width Canvas 2D bold Inter "RAZAN AZIZIEH" rendered with flowing horizontal lines
 *    masked inside the letters, settling to solid #F5F4F0 as the footer reveals, rippling on hover.
 *    Clicking the name smooth-scrolls back to the top; hovering reveals "BACK TO TOP" above it.
 */
export function Footer(_props: FooterProps) {
  const footerRef = useRef<HTMLElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const emailWrapRef = useRef<HTMLDivElement>(null);
  const emailBtnRef = useRef<HTMLAnchorElement>(null);

  const shouldReduceMotion = useReducedMotion();
  const [damascusTime, setDamascusTime] = useState<string>(() =>
    formatDamascusTime(new Date())
  );
  const [inWorkingHours, setInWorkingHours] = useState<boolean>(() =>
    isDamascusWorkingHours(new Date())
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === "undefined" ? true : navigator.onLine
  );
  const [isRevealed, setIsRevealed] = useState(() => shouldReduceMotion);
  const [emailFontSize, setEmailFontSize] = useState<number | null>(null);

  const { email, linkedin, github } = siteContent.socials;

  // Live Damascus local time and working-hours state updating every second
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setDamascusTime(formatDamascusTime(now));
      setInWorkingHours(isDamascusWorkingHours(now));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Track real browser network connectivity for the status indicator
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    setIsOnline(navigator.onLine);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);


  // Exact mirror of Hero's shrinking card:
  // Footer enters shrunk inside #F5F4F0 paper (scale 0.92, rounded top corners 32px, origin-bottom)
  // and expands smoothly to full-bleed #111111 as you reach the bottom across every screen size.
  useEffect(() => {
    const footerEl = footerRef.current;
    const surfaceEl = surfaceRef.current;
    if (!footerEl) return;

    if (shouldReduceMotion) {
      setIsRevealed(true);
      if (surfaceEl) {
        surfaceEl.style.transform = "";
        surfaceEl.style.borderRadius = "";
      }
      return;
    }

    let rafId: number | null = null;

    const updateProgress = () => {
      const vh = window.innerHeight || 900;
      const rect = footerEl.getBoundingClientRect();
      const span = Math.max(1, vh * 0.85);
      const expand = Math.min(1, Math.max(0, (vh - rect.top) / span));

      if (expand > 0.04) {
        setIsRevealed(true);
      }

      if (!surfaceEl) return;
      if (expand >= 0.999) {
        surfaceEl.style.transform = "";
        surfaceEl.style.borderRadius = "";
        return;
      }

      const eased = expand * expand * (3 - 2 * expand);
      const rem = 1 - eased;
      const scale = 1 - 0.08 * rem;
      const radius = 32 * rem;

      surfaceEl.style.transform = `scale(${scale.toFixed(4)})`;
      surfaceEl.style.borderRadius = `${radius.toFixed(1)}px ${radius.toFixed(1)}px 0px 0px`;
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        updateProgress();
      });
    };

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            setIsRevealed(true);
          }
        },
        { threshold: 0.05 }
      );
      io.observe(footerEl);
    }

    updateProgress();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    const lenis = getLenis();
    if (lenis) {
      lenis.on("scroll", onScroll);
    }

    return () => {
      io?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (lenis) {
        lenis.off("scroll", onScroll);
      }
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [shouldReduceMotion]);

  // Fit email so it spans most of the inner container width without overflow
  const fitEmail = useCallback(() => {
    const wrap = emailWrapRef.current;
    const btn = emailBtnRef.current;
    if (!wrap || !btn) return;

    const available = wrap.clientWidth;
    if (available <= 0) return;

    const restSpan = btn.querySelector<HTMLElement>(".footer-email-rest");
    if (!restSpan) return;

    const currentSize = parseFloat(window.getComputedStyle(btn).fontSize) || 64;
    const measured = restSpan.getBoundingClientRect().width;
    if (measured <= 0) return;

    const targetWidth = available * 0.92;
    const fitted = Math.min(
      Math.max(20, Math.floor(((targetWidth / measured) * currentSize) * 10) / 10),
      132
    );
    if (Number.isFinite(fitted)) {
      setEmailFontSize(fitted);
    }
  }, []);

  useEffect(() => {
    const fitAll = () => {
      fitEmail();
    };

    fitAll();
    const r1 = requestAnimationFrame(fitAll);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(fitAll);
      if (emailWrapRef.current) ro.observe(emailWrapRef.current);
    }

    if (document.fonts?.ready) {
      document.fonts.ready.then(fitAll).catch(() => {});
    }

    window.addEventListener("resize", fitAll, { passive: true });
    return () => {
      cancelAnimationFrame(r1);
      ro?.disconnect();
      window.removeEventListener("resize", fitAll);
    };
  }, [fitEmail]);

  return (
    <footer
      ref={footerRef}
      data-theme="dark"
      aria-label="Footer"
      className="footer-world relative z-20 w-full min-h-[100svh] bg-[#F5F4F0] overflow-clip"
    >
      <div
        ref={surfaceRef}
        className="relative w-full min-h-[100svh] bg-[#111111] text-[#F5F4F0] flex flex-col justify-between overflow-clip will-change-transform origin-bottom"
      >
      {/* Upper Editorial Band (items 1–3) */}
      <div className="w-full max-w-[1600px] mx-auto px-6 md:px-12 pt-14 sm:pt-16 md:pt-20 [@media(max-height:520px)]:pt-10 flex-1 flex flex-col justify-between gap-8 [@media(max-height:520px)]:gap-4">
        {/* 1. Huge italic serif email spanning width */}
        <div className="w-full flex flex-col gap-6 md:gap-8 mt-auto mb-auto">
          <div ref={emailWrapRef} className="w-full overflow-visible">
            <LineReveal active={isRevealed} delay={0.04}>
              <a
                ref={emailBtnRef}
                href={`mailto:${email}`}
                aria-label={`Send email to ${email}`}
                className="footer-email-btn inline-block bg-transparent border-none p-0 text-left no-underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[#F5F4F0]"
                style={emailFontSize ? { fontSize: `${emailFontSize}px` } : undefined}
              >
                <span className="footer-email-stack">
                  <span className="footer-email-rest">{email}</span>
                  <span className="footer-email-hover" aria-hidden="true">
                    {email}
                  </span>
                </span>
              </a>
            </LineReveal>
          </div>

          {/* 2. Live Damascus clock paired with the quiet pulsing status dot */}
          <ItemReveal
            active={isRevealed}
            delay={0.14}
            className="flex flex-wrap items-center gap-x-3 gap-y-2"
          >
            <span
              role="status"
              aria-live="polite"
              aria-label={`${siteContent.hero.availability} — ${isOnline ? "Online" : "Offline"}, ${inWorkingHours ? "Working hours" : "Off hours"}`}
              title={`${siteContent.hero.availability} · ${isOnline ? "Online" : "Offline"} · ${inWorkingHours ? "Working hours" : "Off hours"}`}
              className="relative inline-flex h-[7px] w-[7px] shrink-0 items-center justify-center"
            >
              {isOnline && !shouldReduceMotion && (
                <span className="absolute inset-0 rounded-full bg-[#F5F4F0] opacity-50 animate-ping" />
              )}
              <span
                className="relative inline-block h-[7px] w-[7px] rounded-full"
                style={{
                  backgroundColor: isOnline ? "#F5F4F0" : "rgba(245, 244, 240, 0.35)",
                }}
              />
            </span>
            <span className="text-[11px] uppercase tracking-[0.12em] leading-none text-[#F5F4F0]/75 tabular-nums whitespace-nowrap">
              Damascus {damascusTime}
            </span>
          </ItemReveal>
        </div>

        {/* 3. LinkedIn, GitHub, Privacy as 11px uppercase plain text */}
        <div className="w-full flex flex-wrap items-center gap-x-8 gap-y-2 pb-2 md:pb-3 text-[11px] uppercase tracking-[0.12em] leading-none text-[#F5F4F0]">
          <ItemReveal active={isRevealed} delay={0.2}>
            <HL
              href={linkedin.url}
              target="_blank"
              rel="noopener noreferrer"
              ariaLabel="LinkedIn"
              className="text-[#F5F4F0] min-h-[44px] inline-flex items-center"
            >
              {linkedin.label}
            </HL>
          </ItemReveal>
          <ItemReveal active={isRevealed} delay={0.26}>
            <HL
              href={github.url}
              target="_blank"
              rel="noopener noreferrer"
              ariaLabel="GitHub"
              className="text-[#F5F4F0] min-h-[44px] inline-flex items-center"
            >
              {github.label}
            </HL>
          </ItemReveal>
          <ItemReveal active={isRevealed} delay={0.32}>
            <HL
              to="/privacy"
              ariaLabel="Privacy"
              className="text-[#F5F4F0] min-h-[44px] inline-flex items-center"
            >
              Privacy
            </HL>
          </ItemReveal>
        </div>
      </div>

      {/* 4. Contemporary monumental display wordmark matching the Hero bookend & navbar TS hover */}
      <div className="w-full max-w-[1600px] mx-auto px-5 sm:px-10 md:px-14 lg:px-20 overflow-x-clip mt-4 md:mt-0 pb-[max(20px,env(safe-area-inset-bottom,20px))] lg:pb-[4.5vh]">
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Back to top"
          className="footer-wm-btn group relative block w-full bg-transparent border-none p-0 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5F4F0]"
        >
          <span
            aria-hidden="true"
            className="footer-wm-hint pointer-events-none block w-full text-center text-[11px] uppercase tracking-[0.14em] leading-none text-[#F5F4F0]/60 mb-2 md:mb-3 opacity-0 transition-opacity duration-300 ease-out group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            Back to top
          </span>

          <LineReveal active={isRevealed} delay={0.28}>
            <span
              className="w-full flex items-baseline justify-center gap-x-[0.2em] leading-[0.86] py-[0.04em]"
              style={{ fontSize: "clamp(2.8rem, min(13.4vw, 21svh), 13rem)" }}
            >
              <TS className="footer-wm-sans text-[#F5F4F0]">Razan</TS>
              <TS reverse className="footer-wm-serif text-[#F5F4F0]">Azizieh</TS>
            </span>
          </LineReveal>
        </button>
      </div>
      </div>
    </footer>
  );
}

export default Footer;
