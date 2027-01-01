/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {
  createContext,
  useContext,
  useRef,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from "react";
import siteContent from "../content/site";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { getLenis } from "../lib/lenis";
import { findStickyBlockers } from "../lib/scroll";

interface PanelEntry {
  id: string;
  order: number;
  name: string;
  isFinal?: boolean;
  el: HTMLElement | null;
  innerEl: HTMLElement | null;
}

interface StackContextValue {
  isStacked: boolean;
  registerPanel: (entry: PanelEntry) => void;
  unregisterPanel: (id: string) => void;
}

const StackContext = createContext<StackContextValue>({
  isStacked: false,
  registerPanel: () => {},
  unregisterPanel: () => {},
});

export interface StackPanelsContainerProps {
  children: ReactNode;
}

/**
 * StackPanelsContainer:
 * Matches the Work poster sticky stacking language for homepage sections on DESKTOP (>= 1024px)
 * when site.stackedPanels is true and prefers-reduced-motion is false:
 * - Sections that fit within one viewport stick at top: 0 (min-height: 100svh); as the next panel
 *   slides over, the covered panel scales 1 -> 0.95 and dims via a #111111 veil (0 -> 0.2 opacity).
 * - Sections taller than one viewport remain in normal flow (no sticky) so no content is cut off.
 * - Normal flow on mobile (< 1024px) and under prefers-reduced-motion.
 */
export function StackPanelsContainer({ children }: StackPanelsContainerProps) {
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const shouldReduceMotion = useReducedMotion();
  const isStacked = Boolean(siteContent.stackedPanels && isDesktop && !shouldReduceMotion);

  const panelsRef = useRef<Map<string, PanelEntry>>(new Map());
  const containerRef = useRef<HTMLDivElement>(null);
  const [showDebug, setShowDebug] = useState(false);
  const debugOverlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      setShowDebug(params.get("debug") === "stack");
    }
  }, []);

  const registerPanel = useCallback((entry: PanelEntry) => {
    panelsRef.current.set(entry.id, entry);
  }, []);

  const unregisterPanel = useCallback((id: string) => {
    panelsRef.current.delete(id);
  }, []);

  const cachedHeights = useRef<number[]>([]);
  const cachedStaticTops = useRef<number[]>([]);
  const cachedFitsViewport = useRef<boolean[]>([]);
  const sortedPanelsRef = useRef<PanelEntry[]>([]);

  const measurePanels = useCallback(() => {
    if (typeof window === "undefined") return;

    const list: PanelEntry[] = (
      Array.from(panelsRef.current.values()) as PanelEntry[]
    ).sort((a, b) => a.order - b.order);
    sortedPanelsRef.current = list;

    const vh = window.innerHeight || 900;
    const heights: number[] = [];
    const fitsList: boolean[] = [];

    list.forEach((panel) => {
      const el = panel.el;
      const inner = panel.innerEl;
      if (!el) {
        heights.push(0);
        fitsList.push(false);
        return;
      }

      if (!isStacked) {
        el.style.position = "relative";
        el.style.top = "";
        el.style.zIndex = "";
        el.style.setProperty("--panel-h", "");
        el.style.setProperty("--cover", "0");
        el.dataset.stickyActive = "false";
        if (inner) {
          inner.style.transform = "";
          inner.style.transformOrigin = "";
          inner.style.willChange = "";
        }
        heights.push(el.offsetHeight);
        fitsList.push(false);
        return;
      }

      const contentH = inner ? inner.scrollHeight : el.offsetHeight;
      const fits = contentH <= vh + 2;
      const h = Math.max(el.offsetHeight, contentH);
      heights.push(h);
      fitsList.push(fits);

      const blockers = findStickyBlockers(el);
      if (import.meta.env.DEV && blockers.length > 0) {
        console.warn(`[StackPanel: ${panel.name}] Sticky blockers detected:`, blockers);
      }

      el.style.setProperty("--panel-h", `${h}px`);
      el.style.backgroundColor = panel.name.toLowerCase() === "contact" ? "transparent" : "#F5F4F0";
      el.style.zIndex = `${panel.order}`;

      if (!panel.isFinal && fits) {
        el.style.position = "sticky";
        el.style.top = "0px";
        el.dataset.stickyActive = "true";
        if (inner) {
          inner.style.transform = "scale(calc(1 - 0.05 * var(--cover, 0)))";
          inner.style.transformOrigin = "center top";
          inner.style.willChange = "transform";
        }
      } else {
        // Normal flow when taller than viewport (preserves nested position: sticky tracks) or when final panel
        el.style.position = "relative";
        el.style.top = "";
        el.dataset.stickyActive = "false";
        if (inner) {
          inner.style.transform = "";
          inner.style.transformOrigin = "";
          inner.style.willChange = "";
        }
      }
    });

    cachedHeights.current = heights;
    cachedFitsViewport.current = fitsList;

    if (containerRef.current) {
      const containerRect = containerRef.current.getBoundingClientRect();
      const containerTop = containerRect.top + window.scrollY;
      const staticTops: number[] = [];
      let currentTop = containerTop;

      list.forEach((_, idx) => {
        staticTops.push(currentTop);
        currentTop += heights[idx] || 0;
      });

      cachedStaticTops.current = staticTops;
    }
  }, [isStacked]);

  const updateCovers = useCallback(() => {
    if (!isStacked || typeof window === "undefined") return;

    const list = sortedPanelsRef.current;
    if (list.length === 0) return;

    const scrollY = window.scrollY;
    const vh = window.innerHeight || 900;
    const staticTops = cachedStaticTops.current;
    const heights = cachedHeights.current;
    const fitsList = cachedFitsViewport.current;

    const debugInfo: {
      name: string;
      order: number;
      h: number;
      mode: string;
      cover: string;
    }[] = [];

    for (let i = 0; i < list.length; i++) {
      const panel = list[i];
      const el = panel.el;
      if (!el) continue;

      let cover = 0;
      const isStickyPanel = Boolean(!panel.isFinal && fitsList[i]);

      if (isStickyPanel && i < list.length - 1) {
        const nextPanelStaticTop = staticTops[i + 1] ?? (staticTops[i] + (heights[i] || 0));
        const nextPanelTopInViewport = nextPanelStaticTop - scrollY;

        if (nextPanelTopInViewport <= 0) {
          cover = 1;
        } else if (nextPanelTopInViewport >= vh) {
          cover = 0;
        } else {
          cover = (vh - nextPanelTopInViewport) / vh;
        }

        cover = Math.min(1, Math.max(0, cover));
      }

      el.style.setProperty("--cover", cover.toFixed(4));

      if (showDebug) {
        debugInfo.push({
          name: panel.name,
          order: panel.order,
          h: heights[i] || 0,
          mode: isStickyPanel ? "sticky" : "normal-flow",
          cover: cover.toFixed(2),
        });
      }
    }

    if (showDebug && debugOverlayRef.current) {
      debugOverlayRef.current.innerHTML = `
        <div style="font-weight: 700; margin-bottom: 4px; padding-bottom: 2px;">
          STACK DEBUG (?debug=stack)
        </div>
        <div style="margin-bottom: 4px; color: #F5F4F0;">
          Viewport: ${vh}px | scrollY: ${Math.round(scrollY)}px
        </div>
        ${debugInfo
          .map(
            (d) =>
              `<div style="font-family: monospace; white-space: nowrap;">
                [${d.order}] ${d.name.padEnd(9)}: h=${d.h}px ${d.mode} cover=${d.cover}
              </div>`
          )
          .join("")}
      `;
    }
  }, [isStacked, showDebug]);

  useEffect(() => {
    measurePanels();
    updateCovers();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        measurePanels();
        updateCovers();
      });

      if (containerRef.current) {
        ro.observe(containerRef.current);
      }

      sortedPanelsRef.current.forEach((p) => {
        if (p.el) ro?.observe(p.el);
        if (p.innerEl) ro?.observe(p.innerEl);
      });
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready
        .then(() => {
          measurePanels();
          updateCovers();
        })
        .catch(() => {});
    }

    let rafId: number | null = null;
    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        updateCovers();
      });
    };

    const onResize = () => {
      measurePanels();
      onScroll();
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("tab:restore", onResize, { passive: true });

    const lenis = getLenis();
    if (lenis) {
      lenis.on("scroll", onScroll);
    }

    return () => {
      ro?.disconnect();
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("tab:restore", onResize);
      if (lenis) {
        lenis.off("scroll", onScroll);
      }
    };
  }, [measurePanels, updateCovers]);

  return (
    <StackContext.Provider value={{ isStacked, registerPanel, unregisterPanel }}>
      <div ref={containerRef} className="relative z-20 w-full">
        {children}
      </div>

      {showDebug && (
        <div
          ref={debugOverlayRef}
          className="fixed bottom-4 left-4 z-[9999] bg-[#111111] text-[#F5F4F0] p-3 text-xs font-mono pointer-events-none"
          style={{ minWidth: "260px" }}
        />
      )}
    </StackContext.Provider>
  );
}

export interface StackPanelProps {
  order: number;
  name: string;
  isFinal?: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * StackPanel:
 * Wraps an individual homepage editorial section.
 * Scales inner surface 1 -> 0.95 and fades a #111111 dimming veil (0 -> 0.2)
 * when covered on desktop and when the section fits within one viewport.
 */
export function StackPanel({
  order,
  name,
  isFinal = false,
  children,
  className = "",
}: StackPanelProps) {
  const { isStacked, registerPanel, unregisterPanel } = useContext(StackContext);
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = `stack-panel-${order}-${name.toLowerCase()}`;
    registerPanel({
      id,
      order,
      name,
      isFinal,
      el: outerRef.current,
      innerEl: innerRef.current,
    });

    return () => {
      unregisterPanel(id);
    };
  }, [order, name, isFinal, registerPanel, unregisterPanel]);

  const isTransparentExit = isStacked && name.toLowerCase() === "contact";

  const outerStyle: React.CSSProperties = {
    position: "relative",
    width: "100%",
    zIndex: isStacked ? order : undefined,
    backgroundColor: isTransparentExit ? "transparent" : "#F5F4F0",
  };

  const innerStyle: React.CSSProperties = {
    width: "100%",
  };

  return (
    <div
      ref={outerRef}
      data-stack-panel={name.toLowerCase()}
      data-stack-order={order}
      className={`stack-panel relative w-full ${isTransparentExit ? "bg-transparent" : "bg-[#F5F4F0]"} ${className}`}
      style={outerStyle}
    >
      <div
        ref={innerRef}
        className={`stack-panel-inner relative w-full overflow-clip ${isTransparentExit ? "bg-transparent" : "bg-[#F5F4F0]"}`}
        style={innerStyle}
      >
        {children}
      </div>
    </div>
  );
}

export default StackPanel;
