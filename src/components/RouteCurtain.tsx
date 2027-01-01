/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { useLocation, type Location } from "react-router-dom";
import { motion } from "motion/react";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { scrollToSection, snapToSectionIfNeeded } from "../lib/scroll";
import { getLenis } from "../lib/lenis";

const CURTAIN_EASE = [0.22, 1, 0.36, 1] as const;
const CURTAIN_DURATION = 0.6;
const CURTAIN_REVEAL_HANDOFF_MS = 220;

type CurtainPhase = "idle" | "covering" | "revealing";

const RouteRevealContext = createContext<boolean>(true);

/**
 * True once the current route is visible (immediately on initial load or
 * reduced motion; after the transition curtain begins wiping away on route changes).
 */
export function useRouteRevealed(): boolean {
  return useContext(RouteRevealContext);
}

export interface RouteCurtainProps {
  children: (displayLocation: Location) => React.ReactNode;
}

/**
 * Full-screen #111111 route transition curtain.
 * On route change: panel wipes up over the old page (0.6s, cubic-bezier(0.22, 1, 0.36, 1)),
 * swaps in the new route underneath, jumps cleanly to the target section/top, then wipes away upward.
 * Never blocks initial page load and bypasses animation under prefers-reduced-motion
 * while still performing the exact section scroll after the new route mounts.
 */
export function RouteCurtain({ children }: RouteCurtainProps) {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();

  const [displayLocation, setDisplayLocation] = useState<Location>(location);
  const [phase, setPhase] = useState<CurtainPhase>("idle");
  const [routeRevealed, setRouteRevealed] = useState<boolean>(true);

  const pendingLocationRef = useRef<Location>(location);
  const coverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handoffTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settleTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const rafRef = useRef<number | null>(null);
  const raf2Ref = useRef<number | null>(null);

  const clearTimers = () => {
    if (coverTimerRef.current !== null) {
      clearTimeout(coverTimerRef.current);
      coverTimerRef.current = null;
    }
    if (revealTimerRef.current !== null) {
      clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
    if (handoffTimerRef.current !== null) {
      clearTimeout(handoffTimerRef.current);
      handoffTimerRef.current = null;
    }
    settleTimersRef.current.forEach((t) => clearTimeout(t));
    settleTimersRef.current = [];
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (raf2Ref.current !== null) {
      cancelAnimationFrame(raf2Ref.current);
      raf2Ref.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, []);

  const scrollToDestination = (nextLoc: Location, onDone?: () => void) => {
    let userInteracted = false;
    const markUserInteracted = () => {
      userInteracted = true;
      window.removeEventListener("wheel", markUserInteracted);
      window.removeEventListener("touchstart", markUserInteracted);
      window.removeEventListener("keydown", markUserInteracted);
    };

    window.addEventListener("wheel", markUserInteracted, { passive: true, once: true });
    window.addEventListener("touchstart", markUserInteracted, { passive: true, once: true });
    window.addEventListener("keydown", markUserInteracted, { passive: true, once: true });

    const cleanupListeners = () => {
      window.removeEventListener("wheel", markUserInteracted);
      window.removeEventListener("touchstart", markUserInteracted);
      window.removeEventListener("keydown", markUserInteracted);
    };

    // Wait two rAFs so React commits the new route and StackPanel/Layout measure accurately
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      raf2Ref.current = requestAnimationFrame(() => {
        raf2Ref.current = null;
        const navState = nextLoc.state as { scrollTo?: string } | null;
        const targetId = navState?.scrollTo || (nextLoc.hash ? nextLoc.hash.replace("#", "") : "");

        const lenis = getLenis();
        if (lenis) {
          try {
            lenis.resize();
          } catch {
            // safe fallback
          }
        }

        if (targetId) {
          scrollToSection(targetId, { immediate: true });

          // Re-verify after fonts/layout/images finish settling unless the user scrolled manually
          [150, 400].forEach((delay, idx, arr) => {
            const timer = setTimeout(() => {
              if (!userInteracted) {
                snapToSectionIfNeeded(targetId);
              }
              if (idx === arr.length - 1) {
                cleanupListeners();
              }
            }, delay);
            settleTimersRef.current.push(timer);
          });
        } else {
          if (lenis) {
            lenis.scrollTo(0, { immediate: true, force: true });
          } else {
            window.scrollTo({ top: 0, left: 0, behavior: "instant" });
          }
          cleanupListeners();
        }

        onDone?.();
      });
    });
  };

  useEffect(() => {
    pendingLocationRef.current = location;

    const pathChanged = location.pathname !== displayLocation.pathname;

    if (!pathChanged) {
      // Same pathname (hash/search/state update): sync immediately without curtain
      if (
        location.key !== displayLocation.key ||
        location.hash !== displayLocation.hash ||
        location.search !== displayLocation.search
      ) {
        setDisplayLocation(location);
      }
      return;
    }

    clearTimers();

    if (shouldReduceMotion) {
      setDisplayLocation(location);
      setPhase("idle");
      setRouteRevealed(true);
      scrollToDestination(location);
      return;
    }

    setPhase("covering");
    setRouteRevealed(false);

    coverTimerRef.current = setTimeout(() => {
      coverTimerRef.current = null;
      const nextLoc = pendingLocationRef.current;
      setDisplayLocation(nextLoc);

      scrollToDestination(nextLoc, () => {
        setPhase("revealing");

        handoffTimerRef.current = setTimeout(() => {
          handoffTimerRef.current = null;
          setRouteRevealed(true);
        }, CURTAIN_REVEAL_HANDOFF_MS);

        revealTimerRef.current = setTimeout(() => {
          revealTimerRef.current = null;
          setRouteRevealed(true);
          setPhase("idle");
        }, CURTAIN_DURATION * 1000 + 30);
      });
    }, CURTAIN_DURATION * 1000);
  }, [location, displayLocation.pathname, displayLocation.key, displayLocation.hash, displayLocation.search, shouldReduceMotion]);

  return (
    <RouteRevealContext.Provider value={shouldReduceMotion || phase === "idle" || routeRevealed}>
      {children(displayLocation)}

      {!shouldReduceMotion && phase !== "idle" && (
        <motion.div
          key={phase}
          aria-hidden="true"
          initial={{ y: phase === "covering" ? "100%" : "0%" }}
          animate={{ y: phase === "covering" ? "0%" : "-100%" }}
          transition={{ duration: CURTAIN_DURATION, ease: CURTAIN_EASE }}
          className="fixed inset-0 z-[1900] bg-[#111111] pointer-events-auto"
          style={{ willChange: "transform" }}
        />
      )}
    </RouteRevealContext.Provider>
  );
}

export default RouteCurtain;
