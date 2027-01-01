Live site: https://razanazizieh.github.io/portfolio/

# Razan Azizieh — Portfolio

Personal portfolio and technical case studies of Razan Azizieh — Front-end Developer grounded in distributed systems, expanding into back end and APIs.

## Overview

A minimal, editorial portfolio showcasing web applications, interactive case studies, and writing. Built on a strict monochrome palette — obsidian dark bookends (`#111111`) framing warm paper interior sections (`#F5F4F0`) — with zero decorative boxes, borders, or visual noise.

Highlights include:
- **Opening Hero**: Full-viewport `#111111` stage with staggered display typography (`Razan Azizieh`), a monumental edge-to-edge `PORTFOLIO` backdrop (dynamically fitted across every screen size), and interactive floating project discs and `mix-blend-difference` words that invert cleanly over the oversized lettering.
- **Bookend Scroll Transitions**: Smooth sticky shrink-and-reveal choreography between `Hero → Work` and `Contact → Footer` across desktop, tablet, and mobile.
- **Editorial Navigation & Type Swaps**: Borderless full-screen mobile menu, adaptive dark/light header contrast, and paired `Inter Tight` ↔ `Instrument Serif Italic` clip-path hover swaps across links and the closing footer wordmark.
- **Monochrome Branding**: Bold upright `Inter Tight` `R` favicon and PWA icon set (`#F5F4F0` on `#111111`), matching `#111111` `404` page, and live Damascus local time in the footer.

## Stack

- **Framework**: React 19, TypeScript
- **Bundler & Tooling**: Vite 6, Tailwind CSS 4
- **Animation & Scrolling**: Motion (Framer Motion), Lenis (smooth scroll)
- **Routing & Head**: React Router 7 (`react-router-dom`), React Helmet Async
- **Typography**: Self-hosted Inter Tight Variable, Instrument Serif, and Amiri via Fontsource

## Scripts

```bash
# Start local development server
npm run dev

# Preview production build locally
npm run preview

# Regenerate PNG/ICO icon variants from font source
npm run icons

# Regenerate favicon SVG and all icon variants
npm run favicon

# Regenerate Open Graph (OG) editorial card image
npm run og

# Typecheck and lint codebase
npm run typecheck
npm run lint

# Format check
npm run format

# Placeholder and copy quality scan
npm run check

# Security and secret pattern scanner
npm run check:secrets

# Production build (Vite bundle + 404.html copy + static route prerender)
npm run build

# Comprehensive verification pipeline (typecheck + lint + check + build + check:secrets)
npm run verify
```

## Folder Structure

```
├── .github/              # GitHub Actions deployment workflows
├── public/               # Static assets, favicons, OG image, images, manifest, robots.txt, sitemap.xml
├── scripts/              # Build, prerender, icon/OG generation, and verification/security scripts
├── src/
│   ├── assets/           # Bundled local media assets
│   ├── components/       # UI primitives (Nav, Footer, HeroPlayground, HeroSplash, WorkShowcase, StackPanel, TS, HL, Words, Layout)
│   ├── sections/         # Home landing panels (Hero, Work, Statement, About, JournalSection, Contact)
│   ├── pages/            # Route views (WorkPage, ProjectPage, JournalListPage, JournalEntryPage, PrivacyPage, NotFound)
│   ├── hooks/            # Custom React hooks (smooth scroll, reduced motion, media query, reveal engine)
│   ├── lib/              # Core utilities and singletons (Lenis instance, scroll easing, scroll lock, prefetch)
│   ├── data/             # Structured case studies and journal entries
│   ├── content/          # Global site metadata, biography, navigation, and contact configuration
│   └── styles/           # Design system tokens (tokens.css) alongside src/index.css
```

## Deployment

Deployed to GitHub Pages via GitHub Actions for repository `razanazizieh/portfolio` (`Settings → Pages → Source: GitHub Actions`).

Run `npm run verify` before publishing to execute type checking, linting, placeholder scanning, production build (including prerendered routes and `404.html` SPA fallback), and secret hygiene scanning. No environment variables or API keys are required.

## Font Credits

- **Inter Tight**: Designed by Rasmus Andersson. Licensed under SIL Open Font License (OFL), distributed via `@fontsource-variable/inter-tight`.
- **Instrument Serif**: Designed by Instrument. Licensed under SIL Open Font License (OFL), distributed via `@fontsource/instrument-serif`.
- **Amiri**: Designed by Khaled Hosny. Licensed under SIL Open Font License (OFL), distributed via `@fontsource/amiri`.

## License & Author

Designed and developed by Razan Azizieh.
