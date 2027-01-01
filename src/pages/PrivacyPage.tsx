/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import TS from "../components/TS";
import { ItemReveal, LineReveal } from "../components/Reveal";
import siteContent from "../content/site";

interface PrivacySection {
  label: string;
  content: React.ReactNode;
}

const SECTIONS: PrivacySection[] = [
  {
    label: "Summary",
    content: "This site has no forms, cookies, analytics or tracking.",
  },
  {
    label: "What is stored",
    content:
      "The site uses your browser's session storage only for temporary UI state: a flag so the intro animation does not replay during the same visit, and scroll positions so navigating back returns you to where you left off. This stays on your device and is cleared when you close the tab.",
  },
  {
    label: "Clipboard",
    content:
      "When you click the email address in the footer to copy it, the site writes that address to your clipboard. It never reads from your clipboard.",
  },
  {
    label: "Animations",
    content:
      "The subtle wave lines and footer wordmark are drawn locally in your browser using HTML5 Canvas. No data is collected or sent anywhere, and animations pause or simplify when reduced motion is enabled.",
  },
  {
    label: "Fonts",
    content: "Fonts are bundled with and served from this site. No request is sent to Google Fonts or any external font provider.",
  },
  {
    label: "Hosting",
    content:
      "This site is hosted on GitHub Pages. As the host, GitHub may log technical data such as your IP address when you visit. How GitHub handles it is described in GitHub's privacy statement.",
  },
  {
    label: "Email",
    content: "If you email me, I use your address only to reply.",
  },
  {
    label: "External links",
    content:
      "Links to LinkedIn, GitHub and project demos lead to sites with their own privacy policies.",
  },
  {
    label: "Contact",
    content: (
      <a
        href={`mailto:${siteContent.socials.email}`}
        aria-label={`Send email to ${siteContent.socials.email}`}
        className="text-[#111111] inline-block no-underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
      >
        <TS>{siteContent.socials.email}</TS>
      </a>
    ),
  },
  {
    label: "Last updated",
    content: "October 2026.",
  },
];

/**
 * Privacy Page (/privacy)
 * - Normal flow (no sticky panels)
 * - Thin Inter display heading, 11px uppercase metadata, comfortable reading column
 * - MaskReveal 0.9s cubic-bezier(0.22, 1, 0.36, 1)
 * - #F5F4F0 / #111111 only, no divider lines, arrows, or underlines
 */
export function PrivacyPage() {
  return (
    <div
      data-theme="light"
      className="relative w-full min-h-screen bg-[#F5F4F0] text-[#111111] overflow-x-clip"
    >
      <Helmet>
        <title>Privacy — Razan Azizieh</title>
        <meta
          name="description"
          content="Privacy policy for Razan Azizieh's portfolio site. This site has no forms, cookies, analytics or tracking."
        />
        <meta property="og:title" content="Privacy — Razan Azizieh" />
        <meta
          property="og:description"
          content="Privacy policy for Razan Azizieh's portfolio site. This site has no forms, cookies, analytics or tracking."
        />
      </Helmet>

      {/* Right vertical rotated edge label */}
      <span
        aria-hidden="true"
        className="work-poster-edge hidden lg:block absolute top-52 right-5 z-10 pointer-events-none select-none text-[11px] uppercase tracking-[0.14em] leading-none text-[#111111]/55 whitespace-nowrap"
      >
        Site notes · Privacy
      </span>

      <div className="w-full max-w-[1600px] mx-auto px-6 sm:px-12 md:px-16 lg:px-20 pt-28 pb-24 md:pt-36 md:pb-32">
        {/* Top back link */}
        <div className="mb-14 md:mb-20">
          <LineReveal delay={0}>
            <Link
              to="/"
              aria-label="Return to home"
              className="inline-flex items-center min-h-[44px] text-[11px] uppercase tracking-[0.1em] text-[#111111] no-underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
            >
              <TS caps={true}>Home</TS>
            </Link>
          </LineReveal>
        </div>

        {/* Heading */}
        <header className="mb-20 md:mb-28 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <h1
            className="m-0 p-0 text-[#111111] font-sans"
            style={{
              fontFamily: "var(--font-sans)",
              fontWeight: 200,
              fontVariationSettings: "'wght' 200",
              fontSize: "clamp(3rem, 8.5vw, 7.5rem)",
              lineHeight: 0.94,
              letterSpacing: "-0.045em",
            }}
          >
            <LineReveal delay={0.07}>Privacy</LineReveal>
          </h1>

          <div className="flex flex-col items-start md:items-end gap-1.5 md:pb-2">
            <LineReveal delay={0.14}>
              <span className="font-editorial-italic italic font-normal text-[20px] md:text-[24px] leading-none text-[#111111]">
                Plain terms
              </span>
            </LineReveal>
            <LineReveal delay={0.21}>
              <span className="text-[11px] uppercase tracking-[0.1em] text-[#111111]/55">
                No cookies or tracking
              </span>
            </LineReveal>
          </div>
        </header>

        {/* Policy Details in Normal Flow */}
        <section
          data-theme="light"
          aria-label="Privacy Policy Details"
          className="flex flex-col gap-12 md:gap-16"
        >
          {SECTIONS.map((section, idx) => {
            const delay = Math.min(idx * 0.07, 0.28);

            return (
              <ItemReveal
                key={section.label}
                delay={delay}
                className="grid grid-cols-1 md:grid-cols-12 gap-y-2.5 md:gap-x-8 items-baseline"
              >
                <div className="md:col-span-4">
                  <LineReveal delay={delay}>
                    <h2 className="m-0 text-[11px] uppercase tracking-[0.1em] text-[#111111]/55 font-normal">
                      {section.label}
                    </h2>
                  </LineReveal>
                </div>

                <div className="md:col-span-8 max-w-[58ch]">
                  <LineReveal delay={delay + 0.07}>
                    <div className="text-[16px] md:text-[17px] leading-[1.7] text-[#111111]/90 font-normal">
                      {section.content}
                    </div>
                  </LineReveal>
                </div>
              </ItemReveal>
            );
          })}
        </section>
      </div>
    </div>
  );
}

export default PrivacyPage;
