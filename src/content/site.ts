/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface NavItem {
  id: string;
  label: string;
  hash: string;
}

export interface CapabilityColumn {
  title: string;
  items: string[];
}

export type WordmarkVariant = "contained" | "bleed" | "hybrid";

export const siteContent = {
  stackedPanels: true,
  wordBand: false,
  meta: {
    name: "Razan Azizieh",
    title: "Razan Azizieh — Developer",
    description:
      "Developer in Damascus building React interfaces with an eye for detail. Background in mathematics and computer science.",
    canonicalUrl: "https://razanazizieh.github.io/portfolio/",
    ogImage: "https://razanazizieh.github.io/portfolio/og.png",
  },

  socials: {
    email: "razan_az@outlook.com",
    linkedin: {
      label: "LinkedIn",
      url: "https://linkedin.com/in/razanazizieh",
    },
    github: {
      label: "GitHub",
      url: "https://github.com/razanazizieh",
    },
    location: "Remote · UTC+3",
  },

  nav: {
    items: [
      { id: "work", label: "Work", hash: "#work" },
      { id: "about", label: "About", hash: "#about" },
      { id: "journal", label: "Journal", hash: "#journal" },
      { id: "contact", label: "Contact", hash: "#contact" },
    ] as NavItem[],
  },

  hero: {
    name: "Razan Azizieh",
    availability: "Available for work",
  },

  statement: {
    sentence:
      "Interfaces should stay fast and *calm* under pressure. Built with clear structure, responsive feedback, and steady states.",
  },

  about: {
    title: "About",
    paragraph:
      "I'm a front-end developer with a background in mathematics and computer science, and a master's focused on distributed systems. I enjoy creating fresh, unconventional interfaces with clean code. I work with React and JavaScript, and I'm learning the back end so I can build the full product from start to finish.",
    capabilities: [
      {
        title: "Interface",
        items: ["React", "JavaScript", "HTML & CSS"],
      },
      {
        title: "Working with",
        items: ["REST APIs", "Git & GitHub", "Figma"],
      },
      {
        title: "Foundations",
        items: ["Mathematics", "Computer Science", "Distributed systems"],
      },
      {
        title: "Learning",
        items: ["NestJS", "TypeScript"],
      },
    ] as CapabilityColumn[],
  },

  contact: {
    label: "Contact",
    headline: "Got something to build?",
    sentence: "A role, a project, a question or just a hello. I'd like to hear from you.",
    email: "razan_az@outlook.com",
    location: "Remote · UTC+3",
  },

  wordmark: {
    text: "RAZAN AZIZIEH",
    variant: "contained" as WordmarkVariant,
  },

  footer: {
    wordmark: "RAZAN AZIZIEH",
    year: "2026",
  },
} as const;

export default siteContent;
