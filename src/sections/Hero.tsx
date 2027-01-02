/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { getLenis } from "../lib/lenis";
import { scrollToSection } from "../lib/scroll";
import { unlockScroll } from "../lib/scrollLock";
import { TS } from "../components/TS";
import { HeroSplash } from "../components/HeroSplash";
import {
  HeroPlayground,
  type HeroPlaygroundHandle,
} from "../components/HeroPlayground";

const SPLASH_SESSION_KEY = "razan_hero_splash_seen";

type HeroWindow = Window & {
  __appReady?: boolean;
  __heroNavReady?: boolean;
  __heroIntroActive?: boolean;
};

function dispatchReadySignals(): void {
  if (typeof window === "undefined") return;
  const win = window as HeroWindow;
  win.__heroIntroActive = false;
  if (!win.__appReady) {
    win.__appReady = true;
    window.dispatchEvent(new CustomEvent("app:ready"));
  }
  win.__heroNavReady = true;
  window.dispatchEvent(new CustomEvent("hero:nav-ready"));
  document.documentElement.classList.add("hero-done");
}

function shouldPlaySplash(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(SPLASH_SESSION_KEY) !== "1";
  } catch {
    return true;
  }
}

const EASE_EDITORIAL = "cubic-bezier(0.22, 1, 0.36, 1)";

/**
 * Opening Dark Bookend Hero (#111111):
 * - Trending editorial spatial depth: a colossal, edge-to-edge monochrome "PORTFOLIO"
 *   sits across the lower-center stage (z-[6]) while unboxed interactive discs & words
 *   float and overlap directly in front of the massive letters (z-20).
 * - Pure #111111 / #F5F4F0 monochrome — zero boxes, zero stripes, zero duplicate copy.
 * - Smooth sticky bookend shrink as the #F5F4F0 Work curtain glides up over it.
 */
export default function Hero() {
  const sectionRef = useRef<HTMLElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const posterStageRef = useRef<HTMLDivElement>(null);
  const singleWordRef = useRef<HTMLSpanElement>(null);
  const stackedTopRef = useRef<HTMLSpanElement>(null);
  const stackedBottomRef = useRef<HTMLSpanElement>(null);
  const playgroundRef = useRef<HeroPlaygroundHandle>(null);
  const isCoveredRef = useRef<boolean>(false);

  const shouldReduceMotion = useReducedMotion();
  const canShrinkHero = useMediaQuery("(min-height: 500px)");
  const isMobilePortrait = useMediaQuery("(max-width: 767px) and (min-height: 521px)");
  const isStacked = !shouldReduceMotion && canShrinkHero;

  const [showSplash, setShowSplash] = useState<boolean>(
    () => !shouldReduceMotion && shouldPlaySplash()
  );
  const [entered, setEntered] = useState<boolean>(() => shouldReduceMotion);

  useEffect(() => {
    if (typeof window === "undefined") return;
    unlockScroll("hero-intro");
    unlockScroll("preloader");
    document.documentElement.classList.remove("is-intro-paint");
    document.documentElement.classList.add("is-home-paint");

    if (shouldReduceMotion) {
      setShowSplash(false);
      setEntered(true);
      dispatchReadySignals();
      return () => {
        document.documentElement.classList.remove("is-home-paint");
      };
    }

    if (!showSplash) {
      const r1 = requestAnimationFrame(() => setEntered(true));
      const navTimer = window.setTimeout(() => dispatchReadySignals(), 180);
      return () => {
        cancelAnimationFrame(r1);
        window.clearTimeout(navTimer);
        document.documentElement.classList.remove("is-home-paint");
      };
    }

    try {
      window.sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
    } catch {
      // Safe guard
    }

    return () => {
      document.documentElement.classList.remove("is-home-paint");
    };
  }, [shouldReduceMotion, showSplash]);

  const handleSplashRevealStart = useCallback(() => {
    setEntered(true);
    dispatchReadySignals();
  }, []);

  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
  }, []);

  // Shrinking Hero card inside pure #F5F4F0 paper frame (exact match to reference):
  // As you scroll down, the whole dark Hero card scales inward (1 -> 0.92) with rounded bottom corners.
  useEffect(() => {
    const section = sectionRef.current;
    const surface = surfaceRef.current;
    if (!section || !surface || typeof window === "undefined") return;

    if (!isStacked) {
      surface.style.transform = "";
      surface.style.borderRadius = "";
      isCoveredRef.current = false;
      return;
    }

    let rafId: number | null = null;

    const applyShrink = () => {
      const rect = section.getBoundingClientRect();
      const span = Math.max(1, rect.height * 0.85);
      const progress = Math.min(1, Math.max(0, -rect.top / span));

      isCoveredRef.current = progress >= 0.98;

      if (progress <= 0.001) {
        surface.style.transform = "";
        surface.style.borderRadius = "";
        return;
      }

      const eased = progress * progress * (3 - 2 * progress);
      const scale = 1 - 0.08 * eased;
      const radius = 32 * eased;

      surface.style.transform = `scale(${scale.toFixed(4)})`;
      surface.style.borderRadius = `0px 0px ${radius.toFixed(1)}px ${radius.toFixed(1)}px`;
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        applyShrink();
      });
    };

    applyShrink();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    const lenis = getLenis();
    if (lenis) {
      lenis.on("scroll", onScroll);
    }

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (lenis) {
        lenis.off("scroll", onScroll);
      }
    };
  }, [isStacked]);

  // Fit PORTFOLIO (or stacked PORT / FOLIO on mobile portrait) edge-to-edge without forced reflows:
  // Batch all layout reads before any style writes and coalesce triggers into one rAF frame.
  useEffect(() => {
    const stage = posterStageRef.current;
    if (!stage || typeof window === "undefined") return;

    let rafId: number | null = null;

    const fitAll = () => {
      rafId = null;
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      if (w <= 0) return;
      const targetW = w * 0.985;

      const targets: Array<{ el: HTMLSpanElement; maxSize: number }> = [];
      if (isMobilePortrait) {
        const maxStacked = h > 0 ? h * 0.56 : 220;
        if (stackedTopRef.current) targets.push({ el: stackedTopRef.current, maxSize: maxStacked });
        if (stackedBottomRef.current) targets.push({ el: stackedBottomRef.current, maxSize: maxStacked });
      } else {
        const maxSingle = h > 0 ? h * 1.08 : 560;
        if (singleWordRef.current) targets.push({ el: singleWordRef.current, maxSize: maxSingle });
      }

      // Phase 1: Batch ALL reads before ANY writes
      const pendingWrites: Array<{ el: HTMLSpanElement; next: number }> = [];
      for (const { el, maxSize } of targets) {
        const measured = el.offsetWidth;
        if (measured <= 0) continue;
        const currentSize = parseFloat(window.getComputedStyle(el).fontSize) || 120;
        const next = Math.min(maxSize, Math.max(40, (targetW / measured) * currentSize));
        if (Number.isFinite(next) && Math.abs(next - currentSize) > 0.5) {
          pendingWrites.push({ el, next });
        }
      }

      // Phase 2: Apply ALL writes together
      for (const { el, next } of pendingWrites) {
        el.style.fontSize = `${next.toFixed(1)}px`;
      }
    };

    const scheduleFit = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(fitAll);
    };

    scheduleFit();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(scheduleFit);
      ro.observe(stage);
    }

    if (document.fonts?.ready) {
      document.fonts.ready.then(scheduleFit).catch(() => {});
    }

    window.addEventListener("resize", scheduleFit, { passive: true });
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener("resize", scheduleFit);
    };
  }, [isMobilePortrait]);

  const handleReset = useCallback(() => {
    playgroundRef.current?.reset();
  }, []);

  const handleContactClick = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    scrollToSection("contact");
  }, []);

  const handleWorkClick = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    scrollToSection("work");
  }, []);

  const handleAboutClick = useCallback(() => {
    scrollToSection("about");
  }, []);

  const isShown = entered || shouldReduceMotion;

  const revealBlock = (delayMs: number, offsetY = 18): React.CSSProperties => ({
    opacity: isShown ? 1 : 0,
    transform: isShown ? "translate3d(0, 0, 0)" : `translate3d(0, ${offsetY}px, 0)`,
    transition: shouldReduceMotion
      ? "none"
      : `opacity 820ms ${EASE_EDITORIAL} ${delayMs}ms, transform 960ms ${EASE_EDITORIAL} ${delayMs}ms`,
  });

  const revealMask = (delayMs: number, durationMs = 960): React.CSSProperties => ({
    transform: isShown ? "translate3d(0, 0%, 0)" : "translate3d(0, 108%, 0)",
    transition: shouldReduceMotion
      ? "none"
      : `transform ${durationMs}ms ${EASE_EDITORIAL} ${delayMs}ms`,
  });

  return (
    <section
      id="hero"
      ref={sectionRef}
      data-theme="dark"
      aria-label="Introduction"
      className={
        isStacked
          ? "relative z-10 w-full min-h-[100svh] h-[100svh] bg-[#F5F4F0] text-[#F5F4F0] overflow-clip"
          : "relative z-10 w-full min-h-[100svh] bg-[#111111] text-[#F5F4F0] overflow-clip"
      }
    >
      <h1 className="sr-only">
        Razan Azizieh — Portfolio of a front-end developer grounded in distributed systems
      </h1>

      {showSplash && (
        <HeroSplash
          onRevealStart={handleSplashRevealStart}
          onComplete={handleSplashComplete}
        />
      )}

      {/* Shrinking #111111 dark Hero card over the #F5F4F0 paper canvas */}
      <div
        ref={surfaceRef}
        style={{ contain: "layout style" }}
        className={
          isStacked
            ? "relative isolate w-full h-full bg-[#111111] overflow-clip will-change-transform origin-top flex flex-col justify-between"
            : "relative isolate w-full min-h-[100svh] bg-[#111111] overflow-clip flex flex-col justify-between"
        }
      >
        {/* Top quiet editorial band — clear breathing room above the monumental PORTFOLIO stage */}
        <div
          data-hero-card
          className="pointer-events-none relative z-30 w-full max-w-[1600px] mx-auto px-5 sm:px-10 md:px-14 lg:px-20 pt-[76px] sm:pt-24 md:pt-[92px] [@media(max-height:520px)]:pt-[60px] flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 sm:gap-8 select-none shrink-0"
        >
          {/* Identity anchor — larger display scale so the name commands clear hierarchy */}
          <div className="flex flex-col items-start gap-2 shrink-0">
            <div className="overflow-hidden py-2 -my-2 min-h-[calc(1.65rem*0.94+1rem)]">
              <button
                type="button"
                onClick={handleAboutClick}
                aria-label="Razan Azizieh — jump to About"
                className="footer-wm-btn pointer-events-auto bg-transparent border-none p-0 text-left flex items-baseline gap-2.5 sm:gap-3.5 leading-[0.94] text-[#F5F4F0] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5F4F0]"
                style={{
                  fontSize: "clamp(1.65rem, min(3.4vw, 7.2svh), 3rem)",
                  ...revealMask(80, 860),
                }}
              >
                <TS className="footer-wm-sans">Razan</TS>
                <TS reverse className="footer-wm-serif">
                  Azizieh
                </TS>
              </button>
            </div>
            <div className="overflow-hidden py-0.5 -my-0.5 min-h-[calc(1.4em+0.25rem)]">
              <span
                className="block text-[10px] sm:text-[11px] leading-[1.4] uppercase tracking-[0.12em] text-[#F5F4F0]/72"
                style={revealMask(170, 820)}
              >
                Front-end developer
              </span>
            </div>
            <div className="overflow-hidden py-0.5 -my-0.5 min-h-[calc(1.4em+0.25rem)] [@media(max-height:520px)]:min-h-0">
              <span
                className="block text-[10px] sm:text-[10.5px] leading-[1.4] uppercase tracking-[0.12em] text-[#F5F4F0]/58 [@media(max-height:520px)]:hidden"
                style={revealMask(220, 820)}
              >
                Expanding · Back end &amp; APIs
              </span>
            </div>
          </div>

          {/* Right concise statement — intentionally stepped lower than the name for editorial asymmetry */}
          <p
            className="m-0 sm:pt-8 md:pt-11 lg:pt-14 max-w-[30ch] sm:text-right text-[#F5F4F0]/80 [@media(max-height:520px)]:hidden"
            style={{
              fontFamily: "var(--font-sans)",
              fontWeight: 200,
              fontVariationSettings: "'wght' 200",
              fontSize: "clamp(14px, 1.45vw, 19px)",
              lineHeight: 1.35,
              letterSpacing: "-0.02em",
              ...revealBlock(220, 16),
            }}
          >
            Grounded in{" "}
            <span className="font-editorial-italic italic font-normal text-[1.08em] text-[#F5F4F0]">
              distributed systems,
            </span>{" "}
            building interfaces where clarity and motion move as one.
          </p>
        </div>

        {/* CENTER STAGE: Edge-to-edge "PORTFOLIO" backdrop spanning full viewport width */}
        <div
          ref={posterStageRef}
          aria-hidden="true"
          className="pointer-events-none relative w-full flex-1 min-h-[180px] sm:min-h-[200px] [@media(max-height:520px)]:min-h-0 flex flex-col justify-center sm:justify-end px-0 pb-1 sm:pb-[2svh] [@media(max-height:520px)]:justify-center [@media(max-height:520px)]:pb-0 select-none overflow-x-clip"
        >
          {isMobilePortrait ? (
            <div className="w-full flex flex-col items-center justify-center leading-[0.82]">
              <div className="overflow-hidden w-full flex justify-center py-[0.02em]">
                <span
                  ref={stackedTopRef}
                  className="inline-block text-[#F5F4F0] uppercase whitespace-nowrap"
                  style={{
                    fontFamily: "var(--font-sans)",
                    fontWeight: 800,
                    fontVariationSettings: "'wght' 800",
                    fontSize: "clamp(5.2rem, 36vw, 11.5rem)",
                    letterSpacing: "-0.034em",
                    lineHeight: 0.84,
                    ...revealMask(60, 1020),
                  }}
                >
                  PORT
                </span>
              </div>
              <div className="overflow-hidden w-full flex justify-center -mt-[0.03em] py-[0.02em]">
                <span
                  ref={stackedBottomRef}
                  className="inline-block text-[#F5F4F0] uppercase whitespace-nowrap"
                  style={{
                    fontFamily: "var(--font-sans)",
                    fontWeight: 800,
                    fontVariationSettings: "'wght' 800",
                    fontSize: "clamp(4.8rem, 31vw, 10rem)",
                    letterSpacing: "-0.034em",
                    lineHeight: 0.86,
                    ...revealMask(150, 1020),
                  }}
                >
                  FOLIO
                </span>
              </div>
            </div>
          ) : (
            <div className="overflow-hidden w-full flex justify-center py-[0.02em]">
              <span
                ref={singleWordRef}
                className="inline-block text-[#F5F4F0] uppercase whitespace-nowrap leading-[0.85]"
                style={{
                  fontFamily: "var(--font-sans)",
                  fontWeight: 800,
                  fontVariationSettings: "'wght' 800",
                  fontSize: "clamp(4rem, 21.8vw, 32rem)",
                  letterSpacing: "-0.036em",
                  ...revealMask(80, 1040),
                }}
              >
                PORTFOLIO
              </span>
            </div>
          )}
        </div>

        {/* Bottom quiet strip (z-30): borderless actions + single non-redundant focus note */}
        <div
          className="pointer-events-none relative z-30 w-full max-w-[1600px] mx-auto px-5 sm:px-10 md:px-14 lg:px-20 flex items-center justify-between gap-4 pb-[max(14px,env(safe-area-inset-bottom,14px))] [@media(max-height:520px)]:pb-1.5 pt-2 shrink-0"
          style={revealBlock(420, 12)}
        >
          <a
            href="#contact"
            onClick={handleContactClick}
            className="pointer-events-auto inline-flex items-center min-h-[40px] sm:min-h-[44px] text-[var(--t-ui)] leading-[1.4] tracking-normal text-[#F5F4F0] hover:text-[#F5F4F0]/60 no-underline whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5F4F0]"
            style={{
              fontFamily: "var(--font-sans)",
              fontWeight: 350,
              fontVariationSettings: "'wght' 350",
            }}
          >
            <TS>Get in touch</TS>
          </a>

          <div className="flex items-center gap-6 sm:gap-8">
            <a
              href="#work"
              onClick={handleWorkClick}
              aria-label="Scroll to work"
              className="pointer-events-auto inline-flex items-center min-h-[40px] sm:min-h-[44px] text-[var(--t-ui)] leading-[1.4] tracking-normal text-[#F5F4F0]/65 hover:text-[#F5F4F0] no-underline whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5F4F0]"
              style={{
                fontFamily: "var(--font-sans)",
                fontWeight: 350,
                fontVariationSettings: "'wght' 350",
              }}
            >
              {"Scroll".split("").map((char, idx) => (
                <span
                  key={idx}
                  className="hero-scroll-letter"
                  style={{ animationDelay: `${idx * 65}ms` }}
                >
                  {char}
                </span>
              ))}
            </a>

            <button
              type="button"
              onClick={handleReset}
              disabled={shouldReduceMotion}
              className="pointer-events-auto bg-transparent border-none p-0 inline-flex items-center min-h-[40px] sm:min-h-[44px] text-[var(--t-ui)] leading-[1.4] tracking-normal text-[#F5F4F0]/55 hover:text-[#F5F4F0] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5F4F0]"
              style={{
                fontFamily: "var(--font-sans)",
                fontWeight: 350,
                fontVariationSettings: "'wght' 350",
              }}
            >
              <TS>Reset</TS>
            </button>
          </div>
        </div>

        {/* Interactive foreground physics layer: no z-index on container so mix-blend-difference blends directly with PORTFOLIO */}
        <HeroPlayground
          ref={playgroundRef}
          mode="float"
          reducedMotion={shouldReduceMotion}
          isCoveredRef={isCoveredRef}
          entered={isShown}
        />
      </div>
    </section>
  );
}

export { Hero };
