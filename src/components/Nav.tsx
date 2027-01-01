/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { scrollToSection, scrollToTop, useScrollSpy } from "../lib/scroll";
import { lockScroll, unlockScroll } from "../lib/scrollLock";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { TS } from "./TS";
import siteContent, { NavItem } from "../content/site";


/**
 * Editorial Fixed Nav (Fixed, top 0, height 64px, z-index 1000)
 * - The nav, the mobile menu button and the menu overlay: position fixed, z-index 1000
 * - Every section and the Work stage: z-index <= 10
 * - Uses centralized scrollLock("menu") module
 * - Name in nav links to "/" and calls scrollToTop when on "/"
 * - Nav links "Work", "About", "Journal", "Contact" are <a href="/#id"> with onClick preventDefault:
 *   on "/" calls scrollToSection(id); on any other route navigate('/', { state: { scrollTo: id } })
 * - Mobile menu: dark #111111 curtain matching Hero/Splash/Footer; on link click close menu and restore scrolling, then call scrollToSection/navigate
 */
export function Nav() {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const isHome = location.pathname === "/";
  const shouldReduceMotion = useReducedMotion();

  const headerRef = useRef<HTMLElement | null>(null);
  const [isWordmarkIntersecting, setIsWordmarkIntersecting] = useState(false);
  const [navTone, setNavTone] = useState<"dark" | "light">(() => (isHome ? "dark" : "light"));
  const [isNavVisible, setIsNavVisible] = useState(() => {
    if (typeof window === "undefined") return true;
    if (!isHome || shouldReduceMotion) return true;
    return Boolean((window as unknown as { __heroNavReady?: boolean }).__heroNavReady);
  });
  const [isPastHero, setIsPastHero] = useState<boolean>(() => !isHome);
  const activeSection = useScrollSpy(isHome);

  // Detect the data-theme of the section directly beneath the header's vertical center
  useEffect(() => {
    if (typeof window === "undefined") {
      setNavTone("light");
      return;
    }

    const detectTone = (): "dark" | "light" => {
      const headerEl = headerRef.current;
      const rect = headerEl?.getBoundingClientRect();
      const y =
        rect && rect.height > 0
          ? Math.max(rect.height / 2, rect.top + rect.height / 2)
          : 32;
      const x = Math.round(window.innerWidth / 2);

      if (typeof document.elementsFromPoint === "function") {
        const stack = document.elementsFromPoint(x, y);
        for (const el of stack) {
          if (el.closest("[data-chrome]") || el.closest("#preloader-overlay")) continue;
          const themed = el.closest<HTMLElement>("[data-theme]");
          if (!themed) continue;

          if (themed.id === "hero") {
            const heroCard = themed.querySelector<HTMLElement>("[data-hero-card]");
            if (heroCard) {
              const cardRect = heroCard.getBoundingClientRect();
              if (cardRect.top > y || cardRect.bottom < y) {
                return "light";
              }
            }
            return themed.getAttribute("data-theme") === "light" ? "light" : "dark";
          }

          const theme = themed.getAttribute("data-theme");
          if (theme === "dark" || theme === "light") {
            return theme;
          }
        }
      }

      if (isHome && window.scrollY < 40) return "dark";
      return "light";
    };

    let rafId: number | null = null;
    const updateTone = () => {
      const next = detectTone();
      setNavTone((prev) => (prev === next ? prev : next));
    };

    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        updateTone();
      });
    };

    // Match the dark bookend Hero immediately before first scroll, then verify live DOM
    setNavTone(isHome && window.scrollY < 40 ? "dark" : detectTone());
    updateTone();
    const r1 = requestAnimationFrame(() => {
      updateTone();
    });
    const t1 = window.setTimeout(updateTone, 150);

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    window.addEventListener("app:ready", scheduleUpdate);
    window.addEventListener("hero:nav-ready", scheduleUpdate);
    window.addEventListener("hero:theme-change", scheduleUpdate);

    if (document.fonts?.ready) {
      document.fonts.ready.then(scheduleUpdate).catch(() => {});
    }

    return () => {
      cancelAnimationFrame(r1);
      window.clearTimeout(t1);
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      window.removeEventListener("app:ready", scheduleUpdate);
      window.removeEventListener("hero:nav-ready", scheduleUpdate);
      window.removeEventListener("hero:theme-change", scheduleUpdate);
    };
  }, [location.pathname, isHome, shouldReduceMotion]);

  // Hide top-left logo only when scrolled down into the dark footer curtain where the giant wordmark appears
  useEffect(() => {
    if (location.pathname === "/404") {
      setIsWordmarkIntersecting(false);
      return;
    }

    let rafId: number | null = null;

    const updateFooterOverlap = () => {
      const footerEl = document.querySelector<HTMLElement>("footer[aria-label='Footer']");
      if (!footerEl) {
        setIsWordmarkIntersecting(false);
        return;
      }
      const docHeight = document.documentElement.scrollHeight;
      const vh = window.innerHeight || 900;
      const isCurtainFooter = window.getComputedStyle(footerEl).position === "fixed";
      if (isCurtainFooter) {
        const trackStart = Math.max(0, docHeight - vh * 1.0);
        const revealAmount = window.scrollY + vh - trackStart;
        setIsWordmarkIntersecting(revealAmount > vh * 0.45);
      } else {
        const rect = footerEl.getBoundingClientRect();
        setIsWordmarkIntersecting(rect.top < vh * 0.5);
      }
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        updateFooterOverlap();
      });
    };

    updateFooterOverlap();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [location.pathname]);

  // Smart logo: hidden while Hero is in view on "/", slides & fades in once scrolled past Hero; always visible on other routes
  useEffect(() => {
    if (!isHome) {
      setIsPastHero(true);
      return;
    }

    if (typeof window === "undefined") {
      setIsPastHero(false);
      return;
    }

    let rafId: number | null = null;

    const updatePastHero = () => {
      const workEl = document.getElementById("work");
      const vh = window.innerHeight || 900;
      const past = workEl
        ? workEl.getBoundingClientRect().top <= 64
        : window.scrollY >= vh - 64;
      setIsPastHero((prev) => (prev === past ? prev : past));
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        updatePastHero();
      });
    };

    updatePastHero();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [isHome, location.pathname]);

  // Fade nav and logo in cleanly alongside Hero tagline (1.5s failsafe)
  useEffect(() => {
    if (!isHome || shouldReduceMotion) {
      setIsNavVisible(true);
      return;
    }

    const win = window as unknown as { __heroNavReady?: boolean; __appReady?: boolean };
    if (win.__heroNavReady) {
      setIsNavVisible(true);
      return;
    }

    let failsafeTimer: ReturnType<typeof setTimeout> | null = null;
    const showNav = () => {
      setIsNavVisible(true);
      if (failsafeTimer !== null) {
        clearTimeout(failsafeTimer);
        failsafeTimer = null;
      }
    };

    const startFailsafe = () => {
      if (failsafeTimer !== null) clearTimeout(failsafeTimer);
      failsafeTimer = setTimeout(showNav, 1500);
    };

    window.addEventListener("hero:nav-ready", showNav, { once: true });
    if (win.__appReady) {
      startFailsafe();
    } else {
      window.addEventListener("app:ready", startFailsafe, { once: true });
      failsafeTimer = setTimeout(showNav, 6500);
    }

    return () => {
      window.removeEventListener("hero:nav-ready", showNav);
      window.removeEventListener("app:ready", startFailsafe);
      if (failsafeTimer !== null) clearTimeout(failsafeTimer);
    };
  }, [isHome, shouldReduceMotion]);

  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);

  const navItems = siteContent.nav.items;
  const { email, linkedin, github } = siteContent.socials;

  // Set dataset.mobileMenu to hide scroll-progress bar while open
  useEffect(() => {
    if (isMobileOpen) {
      document.body.dataset.mobileMenu = "open";
    } else {
      delete document.body.dataset.mobileMenu;
    }
    return () => {
      delete document.body.dataset.mobileMenu;
    };
  }, [isMobileOpen]);

  // Close mobile menu on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isMobileOpen) {
        setIsMobileOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileOpen]);

  // Lock scroll via centralized module and trap focus when mobile menu is open
  useEffect(() => {
    if (isMobileOpen) {
      lockScroll("menu");

      const handleTabKey = (e: KeyboardEvent) => {
        if (e.key !== "Tab") return;

        const focusable = [
          menuButtonRef.current,
          ...(overlayRef.current
            ? Array.from(
                overlayRef.current.querySelectorAll<HTMLElement>(
                  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
                )
              )
            : []),
        ].filter(Boolean) as HTMLElement[];

        if (focusable.length === 0) return;

        const firstElement = focusable[0];
        const lastElement = focusable[focusable.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            e.preventDefault();
            lastElement.focus();
          }
        } else {
          if (document.activeElement === lastElement) {
            e.preventDefault();
            firstElement.focus();
          }
        }
      };

      window.addEventListener("keydown", handleTabKey);
      return () => {
        window.removeEventListener("keydown", handleTabKey);
        unlockScroll("menu");
      };
    } else {
      unlockScroll("menu");
    }
  }, [isMobileOpen]);

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileOpen(false);
    unlockScroll("menu");
  }, [location.pathname]);

  // Close if resized to >=768px
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mediaQuery = window.matchMedia("(min-width: 768px)");
    const handleMediaChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setIsMobileOpen(false);
        unlockScroll("menu");
      }
    };
    mediaQuery.addEventListener("change", handleMediaChange);
    return () => mediaQuery.removeEventListener("change", handleMediaChange);
  }, []);

  const handleDesktopSectionClick = (e: React.MouseEvent<HTMLElement>, id: string) => {
    e.preventDefault();
    if (isHome) {
      scrollToSection(id);
    } else {
      navigate("/", { state: { scrollTo: id, _t: Date.now() } });
    }
  };

  const handleMobileSectionClick = (e: React.MouseEvent<HTMLElement>, id: string) => {
    e.preventDefault();
    setIsMobileOpen(false);
    unlockScroll("menu");

    if (isHome) {
      // Wait one frame so mobile browsers release overflow:hidden before measuring target Y
      requestAnimationFrame(() => {
        scrollToSection(id);
      });
    } else {
      navigate("/", { state: { scrollTo: id, _t: Date.now() } });
    }
  };

  const handleNameClick = (e: React.MouseEvent<HTMLElement>) => {
    e.preventDefault();
    if (isMobileOpen) {
      setIsMobileOpen(false);
      unlockScroll("menu");
    }
    if (isHome) {
      requestAnimationFrame(() => {
        scrollToTop();
      });
    } else {
      navigate("/");
    }
  };

  const isItemActive = (item: NavItem) => {
    if (!isHome) {
      if (item.id === "work") {
        return location.pathname.startsWith("/work");
      }
      if (item.id === "journal") {
        return location.pathname.startsWith("/journal");
      }
      return false;
    }
    return activeSection === item.id;
  };

  const showName = isMobileOpen || (isNavVisible && isPastHero && !isWordmarkIntersecting);

  return (
    <>
      {/* Mobile Full-Screen Editorial Curtain (<768px): fixed, z-index 1000 */}
      <AnimatePresence>
        {isMobileOpen && (
          <motion.div
            id="mobile-navigation"
            ref={overlayRef}
            data-chrome
            data-theme="dark"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation Menu"
            initial={shouldReduceMotion ? false : { clipPath: "inset(0 0 100% 0)" }}
            animate={{ clipPath: "inset(0 0 0% 0)" }}
            exit={
              shouldReduceMotion
                ? { opacity: 0 }
                : {
                    clipPath: "inset(0 0 100% 0)",
                    transition: { duration: 0.38, ease: [0.76, 0, 0.24, 1] },
                  }
            }
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { duration: 0.55, ease: [0.76, 0, 0.24, 1] }
            }
            className="fixed inset-0 w-full h-[100dvh] bg-[#111111] text-[#F5F4F0] z-[1000] flex flex-col justify-between px-6 sm:px-10 overflow-y-auto overflow-x-hidden border-none outline-none shadow-none m-0"
            style={{
              paddingTop: "88px",
              paddingBottom: "max(28px, env(safe-area-inset-bottom, 28px))",
            }}
          >
            {/* Primary Navigation Links: borderless, quiet editorial rhythm matching the rest of the site */}
            <nav
              aria-label="Mobile Navigation"
              className="relative z-10 flex flex-col gap-1 my-auto"
            >
              {navItems.map((item, idx) => {
                const active = isItemActive(item);

                return (
                  <div key={`m-${item.id}`} className="overflow-hidden">
                    <motion.div
                      initial={shouldReduceMotion ? false : { y: "105%" }}
                      animate={{ y: "0%" }}
                      exit={
                        shouldReduceMotion
                          ? { opacity: 0 }
                          : { y: "-25%", opacity: 0, transition: { duration: 0.2 } }
                      }
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : {
                              duration: 0.62,
                              ease: [0.22, 1, 0.36, 1],
                              delay: 0.08 + idx * 0.05,
                            }
                      }
                      className="w-full"
                    >
                      <Link
                        to={`/#${item.id}`}
                        aria-current={active ? "true" : undefined}
                        onClick={(e) => handleMobileSectionClick(e, item.id)}
                        className="group w-fit text-left inline-flex items-baseline min-h-[48px] py-2 [@media(max-height:520px)]:py-1.5 [@media(max-height:520px)]:min-h-[40px] px-0 no-underline active:opacity-50 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5F4F0]"
                      >
                        <span
                          className={`block leading-[1.15] tracking-[-0.025em] transition-opacity duration-200 ${
                            active
                              ? "text-[#F5F4F0] opacity-100"
                              : "text-[#F5F4F0] opacity-70 group-hover:opacity-100"
                          }`}
                          style={{
                            fontFamily: "var(--font-sans)",
                            fontWeight: 200,
                            fontVariationSettings: "'wght' 200",
                            fontSize: "clamp(1.55rem, 6vw, 2.05rem)",
                          }}
                        >
                          <TS active={active}>{item.label}</TS>
                        </span>
                      </Link>
                    </motion.div>
                  </div>
                );
              })}
            </nav>

            {/* Bottom Editorial Band: borderless email, socials & location */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, transition: { duration: 0.15 } }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { duration: 0.52, delay: 0.24, ease: [0.22, 1, 0.36, 1] }
              }
              className="relative z-10 flex flex-col gap-3 pt-8 [@media(max-height:520px)]:pt-4 text-left shrink-0"
            >
              <a
                href={`mailto:${email}`}
                aria-label={`Send email to ${email}`}
                className="font-editorial-italic italic font-normal text-[clamp(1.2rem,4.8vw,1.45rem)] leading-none tracking-[-0.015em] text-[#F5F4F0]/90 hover:opacity-70 transition-opacity no-underline w-fit py-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5F4F0]"
              >
                {email}
              </a>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-6">
                  <a
                    href={linkedin.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] uppercase tracking-[0.12em] leading-none text-[#F5F4F0]/65 hover:text-[#F5F4F0] active:opacity-50 min-h-[40px] inline-flex items-center no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5F4F0]"
                    style={{ fontFamily: "var(--font-sans)", fontWeight: 400 }}
                  >
                    {linkedin.label}
                  </a>
                  <a
                    href={github.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] uppercase tracking-[0.12em] leading-none text-[#F5F4F0]/65 hover:text-[#F5F4F0] active:opacity-50 min-h-[40px] inline-flex items-center no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5F4F0]"
                    style={{ fontFamily: "var(--font-sans)", fontWeight: 400 }}
                  >
                    {github.label}
                  </a>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fixed Nav Bar (Fixed, top 0, height 64px, z-index 1000) — seamless at top, clean tonal backing on scroll */}
      <header
        ref={headerRef}
        data-chrome
        data-tone={isMobileOpen ? "dark" : navTone}
        className={`site-nav fixed top-0 left-0 right-0 z-[1000] h-16 transition-[background-color] duration-300 ease-out ${
          isMobileOpen || !isPastHero
            ? "bg-transparent"
            : navTone === "dark"
            ? "bg-[#111111]/95 backdrop-blur-md"
            : "bg-[#F5F4F0]/95 backdrop-blur-md"
        }`}
      >
        <div className="relative z-10 w-full max-w-[1600px] h-full mx-auto px-6 md:px-12 flex justify-between items-center">
          {/* Smart Logo Left: hidden on Hero, fades/slides in past Hero; always visible on other routes */}
          <div
            aria-hidden={!showName}
            style={{
              opacity: showName ? 1 : 0,
              transform: showName
                ? "translate3d(0, 0, 0)"
                : shouldReduceMotion
                ? "translate3d(0, 0, 0)"
                : "translate3d(0, -10px, 0)",
              transition: shouldReduceMotion
                ? "none"
                : "opacity 400ms cubic-bezier(0.22, 1, 0.36, 1), transform 400ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            className={showName ? "pointer-events-auto" : "pointer-events-none"}
          >
            <Link
              to="/"
              onClick={handleNameClick}
              tabIndex={showName ? 0 : -1}
              aria-label="Razan Azizieh - Return to top"
              className="t-ui min-h-[44px] min-w-[44px] inline-flex items-center no-underline"
            >
              <TS>{siteContent.meta.name}</TS>
            </Link>
          </div>

          {/* Desktop Nav (>=768px): Work, About, Journal, Contact as <a href="/#id"> */}
          <nav
            aria-label="Primary"
            className={`hidden md:flex items-center gap-8 t-ui transition-opacity duration-500 ease-out ${
              isNavVisible ? "opacity-100 visible" : "opacity-0 invisible pointer-events-none"
            }`}
          >
            {navItems.map((item) => {
              const active = isItemActive(item);

              return (
                <Link
                  key={item.id}
                  to={`/#${item.id}`}
                  data-active={active ? "true" : undefined}
                  tabIndex={isNavVisible ? 0 : -1}
                  onClick={(e) => handleDesktopSectionClick(e, item.id)}
                  className="min-h-[44px] inline-flex items-center no-underline cursor-pointer focus-visible:outline"
                >
                  <TS active={active}>{item.label}</TS>
                </Link>
              );
            })}
          </nav>

          {/* Mobile "Menu" / "Close" Text Button (<768px): t-ui font, z-index 1000 */}
          <div
            className={`md:hidden transition-opacity duration-500 ease-out ${
              isNavVisible ? "opacity-100 visible" : "opacity-0 invisible pointer-events-none"
            }`}
          >
            <button
              ref={menuButtonRef}
              type="button"
              tabIndex={isNavVisible ? 0 : -1}
              onClick={() => {
                setIsMobileOpen((prev) => !prev);
              }}
              aria-expanded={isMobileOpen}
              aria-controls="mobile-navigation"
              aria-label={isMobileOpen ? "Close navigation menu" : "Open navigation menu"}
              className="relative z-[1000] min-w-[44px] min-h-[44px] flex items-center justify-end bg-transparent border-none p-0 t-ui cursor-pointer focus-visible:outline select-none"
            >
              {isMobileOpen ? "Close" : "Menu"}
            </button>
          </div>
        </div>
      </header>
    </>
  );
}

export default Nav;
