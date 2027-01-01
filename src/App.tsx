/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useEffect } from "react";
import { Routes, Route, Navigate, useLocation, useNavigationType, useParams } from "react-router-dom";
import { HelmetProvider, Helmet } from "react-helmet-async";

import Layout from "./components/Layout";
import Hero from "./sections/Hero";
import Work from "./sections/Work";
import Statement from "./sections/Statement";
import About from "./sections/About";
import JournalSection from "./sections/JournalSection";
import Contact from "./sections/Contact";
import PerfDebug from "./components/PerfDebug";
import NavDebug from "./components/NavDebug";
import PageTransition from "./components/PageTransition";
import RouteCurtain from "./components/RouteCurtain";
import KeywordMarquee from "./components/KeywordMarquee";
import { StackPanelsContainer, StackPanel } from "./components/StackPanel";
import WordBand from "./components/WordBand";
import { useSmoothScroll, getLenis } from "./hooks/useSmoothScroll";
import { useRevealEngine, triggerRevealCheck } from "./hooks/useRevealEngine";
import { scrollToSection } from "./lib/scroll";
import { initGlobalPrefetch } from "./lib/prefetch";
import { unlockScroll } from "./lib/scrollLock";
import siteContent from "./content/site";
import { getProjectBySlug } from "./data/projects";
import { getEntryBySlug } from "./data/journal";
import JournalListPage from "./pages/JournalListPage";
import JournalEntryPage from "./pages/JournalEntryPage";

// Lazy-loaded pages
const WorkPage = React.lazy(() => import("./pages/WorkPage"));
const ProjectPage = React.lazy(() => import("./pages/ProjectPage"));
const PrivacyPage = React.lazy(() => import("./pages/PrivacyPage"));
const NotFound = React.lazy(() => import("./pages/NotFound"));

/**
 * Normalizes trailing slashes (e.g. /journal/ -> /journal, /work/slug/ -> /work/slug)
 */
function TrailingSlashHandler() {
  const location = useLocation();
  if (location.pathname.length > 1 && location.pathname.endsWith("/")) {
    const cleanPath = location.pathname.replace(/\/+$/, "") || "/";
    return <Navigate to={cleanPath + location.search + location.hash} replace />;
  }
  return null;
}

/**
 * Minimal error boundary so a failed lazy chunk load or runtime error on
 * a refreshed sub-page never leaves a blank hanging screen.
 */
class RouteErrorBoundary extends React.Component {
  declare props: { children: React.ReactNode };
  state: { hasError: boolean } = { hasError: false };

  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error("[RouteErrorBoundary]", error, info);
    }
    if (typeof document !== "undefined") {
      document.documentElement.classList.add("fonts-ready", "hero-done");
      const overlay = document.getElementById("preloader-overlay");
      if (overlay) overlay.remove();
    }
    unlockScroll("preloader");
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full flex flex-col items-center justify-center gap-6 bg-[#F5F4F0] text-[var(--ink)] px-6 text-center">
          <p className="t-lead text-[var(--ink-2)]">Something went wrong loading this page.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="t-ui text-[var(--ink)] min-h-[44px] px-4 cursor-pointer bg-transparent border border-[var(--ink)]"
          >
            Reload page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

/**
 * Scroll restoration and navigation handler
 */
function ScrollRestorationHandler() {
  const location = useLocation();
  const navType = useNavigationType();
  const prevPathnameRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    const saveScroll = () => {
      try {
        sessionStorage.setItem(`scroll_${location.key}`, String(window.scrollY));
      } catch {
        // Safe guard
      }
    };

    window.addEventListener("scroll", saveScroll, { passive: true });
    return () => {
      saveScroll();
      window.removeEventListener("scroll", saveScroll);
    };
  }, [location.key]);

  React.useEffect(() => {
    const prevPath = prevPathnameRef.current;
    prevPathnameRef.current = location.pathname;
    const isInitialLoad = prevPath === null;
    const isCrossPageChange = prevPath !== null && prevPath !== location.pathname;

    let t300: ReturnType<typeof setTimeout> | null = null;

    if (navType === "POP") {
      let saved: string | null = null;
      try {
        saved = sessionStorage.getItem(`scroll_${location.key}`);
      } catch {
        saved = null;
      }
      if (saved !== null) {
        const y = parseFloat(saved);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const lenis = getLenis();
            if (lenis) {
              lenis.resize();
              lenis.scrollTo(y, { immediate: true, force: true });
            } else {
              window.scrollTo({ top: y, left: 0, behavior: "instant" });
            }
          });
        });
        return;
      }
    }

    // Cross-page transitions are mounted & scrolled cleanly by RouteCurtain
    if (isCrossPageChange) {
      return;
    }

    const state = location.state as { scrollTo?: string } | null;
    const targetId = state?.scrollTo || (location.hash ? location.hash.replace("#", "") : "");
    if (targetId) {
      const runScroll = () => {
        scrollToSection(targetId, { immediate: isInitialLoad });
      };
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(runScroll).catch(runScroll);
          } else {
            runScroll();
          }
        });
      });
      return;
    }

    if (navType === "PUSH") {
      const lenis = getLenis();
      if (lenis) {
        lenis.resize();
        lenis.scrollTo(0, { immediate: true, force: true });
      } else {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      }
    }

    // Item 1(d): after every route change (two rAFs and again at 300ms)
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        triggerRevealCheck();
      });
    });

    t300 = setTimeout(() => {
      triggerRevealCheck();
    }, 300);

    return () => {
      if (t300 !== null) clearTimeout(t300);
    };
  }, [location.pathname, location.hash, location.key, location.state, navType]);

  return null;
}

/**
 * Home View orchestrating stacking panels
 */
function HomePage() {
  return (
    <>
      <Helmet>
        <title>{siteContent.meta.title}</title>
        <meta name="description" content={siteContent.meta.description} />
        <meta property="og:title" content={siteContent.meta.title} />
        <meta property="og:description" content={siteContent.meta.description} />
        <meta name="twitter:title" content={siteContent.meta.title} />
        <meta name="twitter:description" content={siteContent.meta.description} />
      </Helmet>

      <Hero />

      <Work />

      <KeywordMarquee />

      {siteContent.wordBand ? (
        <>
          <StackPanelsContainer>
            <StackPanel order={1} name="Statement">
              <Statement />
            </StackPanel>

            {/* Normal-flow anchor marker for #about placed before About panel */}
            <span
              id="about"
              className="block h-0 w-0 invisible pointer-events-none"
              aria-hidden="true"
            />
            <StackPanel order={2} isFinal={true} name="About">
              <About />
            </StackPanel>
          </StackPanelsContainer>

          <WordBand />

          <StackPanelsContainer>
            {/* Normal-flow anchor marker for #journal placed before Journal panel */}
            <span
              id="journal"
              className="block h-0 w-0 invisible pointer-events-none"
              aria-hidden="true"
            />
            <StackPanel order={1} isFinal={true} name="Journal">
              <JournalSection />
            </StackPanel>
          </StackPanelsContainer>

          <Contact />
        </>
      ) : (
        <>
          <StackPanelsContainer>
            <StackPanel order={1} name="Statement">
              <Statement />
            </StackPanel>

            {/* Normal-flow anchor marker for #about placed before About panel */}
            <span
              id="about"
              className="block h-0 w-0 invisible pointer-events-none"
              aria-hidden="true"
            />
            <StackPanel order={2} name="About">
              <About />
            </StackPanel>

            {/* Normal-flow anchor marker for #journal placed before Journal panel */}
            <span
              id="journal"
              className="block h-0 w-0 invisible pointer-events-none"
              aria-hidden="true"
            />
            <StackPanel order={3} isFinal={true} name="Journal">
              <JournalSection />
            </StackPanel>
          </StackPanelsContainer>

          <Contact />
        </>
      )}
    </>
  );
}

/**
 * Case Study Route Wrapper: renders NotFound OUTSIDE Layout if slug is unknown
 */
function ProjectRouteWrapper() {
  const { slug } = useParams<{ slug: string }>();
  const project = getProjectBySlug(slug);

  if (!project) {
    return <NotFound />;
  }

  return (
    <Layout chrome={true} showFooter={true}>
      <PageTransition>
        <ProjectPage />
      </PageTransition>
    </Layout>
  );
}

/**
 * Journal Entry Route Wrapper: renders NotFound OUTSIDE Layout if slug is unknown
 */
function JournalEntryRouteWrapper() {
  const { slug } = useParams<{ slug: string }>();
  const entry = getEntryBySlug(slug);

  if (!entry) {
    return <NotFound />;
  }

  return (
    <Layout chrome={true} showFooter={true}>
      <PageTransition>
        <JournalEntryPage />
      </PageTransition>
    </Layout>
  );
}

export default function App() {
  useSmoothScroll(true);
  useRevealEngine();

  // Prefetch routes and images on interaction and idle
  useEffect(() => {
    initGlobalPrefetch();
  }, []);

  const location = useLocation();
  const isHome = location.pathname === "/";

  // Ensure the static HTML preloader overlay can never linger on any route,
  // and mark sub-pages ready immediately so lazy routes reveal without waiting.
  useEffect(() => {
    const initialOverlay = document.getElementById("preloader-overlay");
    if (initialOverlay) {
      initialOverlay.remove();
    }
    document.documentElement.classList.add("fonts-ready");

    if (!isHome) {
      document.documentElement.classList.remove("is-home-paint");
      document.documentElement.classList.add("hero-done");
      unlockScroll("preloader");
      unlockScroll("hero-intro");
      const win = window as Window & { __appReady?: boolean; __appReadyTime?: number };
      if (!win.__appReady) {
        win.__appReady = true;
        win.__appReadyTime = performance.now();
        window.dispatchEvent(new CustomEvent("app:ready"));
      }
    }
  }, [isHome]);

  return (
    <HelmetProvider>
      {/* Performance Diagnostic Overlay (?debug=perf) */}
      <PerfDebug />

      {/* Navigation Diagnostic Overlay (?debug=nav) */}
      <NavDebug />

      {/* Trailing slash redirection handler */}
      <TrailingSlashHandler />

      {/* Route Scroll & Restoration Handling */}
      <ScrollRestorationHandler />

      {/* Application Routes with Code Splitting, Error Boundary, Curtain & Transitions */}
      <RouteErrorBoundary>
        <RouteCurtain>
          {(displayLocation) => (
            <Suspense fallback={<div className="min-h-screen w-full bg-[#F5F4F0]" />}>
              <Routes location={displayLocation}>
                <Route
                  path="/"
                  element={
                    <Layout chrome={true} showFooter={true}>
                      <HomePage />
                    </Layout>
                  }
                />
                <Route
                  path="/work"
                  element={
                    <Layout chrome={true} showFooter={true}>
                      <PageTransition>
                        <WorkPage />
                      </PageTransition>
                    </Layout>
                  }
                />
                <Route
                  path="/work/:slug"
                  element={<ProjectRouteWrapper />}
                />
                <Route
                  path="/journal"
                  element={
                    <Layout chrome={true} showFooter={true}>
                      <PageTransition>
                        <JournalListPage />
                      </PageTransition>
                    </Layout>
                  }
                />
                <Route
                  path="/journal/:slug"
                  element={<JournalEntryRouteWrapper />}
                />
                <Route
                  path="/privacy"
                  element={
                    <Layout chrome={true} showFooter={true}>
                      <PageTransition>
                        <PrivacyPage />
                      </PageTransition>
                    </Layout>
                  }
                />
                <Route
                  path="/index.html"
                  element={<Navigate to="/" replace />}
                />
                <Route
                  path="*"
                  element={<NotFound />}
                />
              </Routes>
            </Suspense>
          )}
        </RouteCurtain>
      </RouteErrorBoundary>
    </HelmetProvider>
  );
}

export { App };
