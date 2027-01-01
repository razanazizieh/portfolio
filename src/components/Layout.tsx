/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { ReactNode } from "react";
import Nav from "./Nav";
import Footer from "./Footer";
import ScrollProgress from "./ScrollProgress";
import PerfOverlay from "./PerfOverlay";

export interface LayoutProps {
  children: ReactNode;
  chrome?: boolean;
  showFooter?: boolean;
}

/**
 * Unified Layout Component
 * - Accessibility: Skip link to #main, semantic <main id="main">, <nav aria-label="Primary">
 * - Chrome switch: controls visibility of Nav and ScrollProgress (chrome=false on 404)
 * - Curtain reveal footer (desktop, non-reduced-motion):
 *   Beige page content has 32px rounded bottom corners and lifts away through a 160svh scroll
 *   track (100svh reveal + 60svh extra fill scrub) revealing the fixed dark Footer behind it.
 * - Mobile & reduced-motion: normal flow so layout never misbehaves.
 */
export function Layout({
  children,
  chrome = true,
  showFooter = false,
}: LayoutProps) {
  return (
    <div className="min-h-screen font-sans antialiased selection:bg-[var(--ink)] selection:text-[#F5F4F0] bg-[#F5F4F0] text-[var(--ink)]">
      {/* Accessible Skip Link to #main */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[9999] focus:px-4 focus:py-2 focus:bg-[var(--ink)] focus:text-[#F5F4F0] focus:text-xs focus:outline-2 focus:outline-[#F5F4F0] focus:shadow-lg"
      >
        Skip to content
      </a>

      {chrome && (
        <>
          <ScrollProgress />
          <Nav />
        </>
      )}

      <main
        id="main"
        tabIndex={-1}
        className={`relative z-10 w-full focus:outline-none ${!chrome ? "h-[100dvh] max-h-[100dvh] overflow-hidden m-0 p-0" : "min-h-screen"}`}
      >
        {children}
      </main>

      {showFooter && <Footer />}

      <PerfOverlay />
    </div>
  );
}

export default Layout;
