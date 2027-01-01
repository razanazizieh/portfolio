/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import learningBackEndCover from "../assets/images/backend_systems_clean_1798119335255.webp";

export interface Block {
  type: "p" | "h2" | "quote" | "code" | "image";
  text?: string;
  code?: string;
  language?: string;
  src?: string;
  alt?: string;
  caption?: string;
}

export interface Entry {
  slug: string;
  title: string;
  date: string; // ISO date format YYYY-MM-DD
  summary: string;
  readingMinutes: number;
  cover?: string;
  coverAlt?: string;
  coverWidth?: number;
  coverHeight?: number;
  body: Block[];
}

export const entries: Entry[] = [
  {
    slug: 'the-life-i-thought-i-would-have',
    title: 'The life I thought I would have',
    date: '2026-11-08',
    readingMinutes: 2,
    cover: '/images/life-imagined-unfolding.webp',
    coverAlt: 'A Different Kind of Becoming',
    coverWidth: 1376,
    coverHeight: 768,
    summary: 'Reflections on the path once imagined, the circumstances that changed what was possible, and the unexpected discoveries of an unfolding journey.',
    body: [
      {
        type: 'p',
        text: 'Sometimes I imagine what my life might have looked like if I had studied the subject I once pictured myself pursuing.'
      },
      {
        type: 'p',
        text: 'In my imagination, that life was full of color. I could almost see it: different experiences, new places, interesting people, and a version of myself following a path that felt naturally familiar. It seemed beautiful, exciting, and somehow easier to picture.'
      },
      {
        type: 'p',
        text: "But life in my country had other plans. Circumstances changed what was possible, and the path I eventually took wasn't the one I had chosen at the beginning. Getting here meant taking a longer route, discovering new things along the way, and making choices I hadn't originally imagined."
      },
      {
        type: 'p',
        text: 'I sometimes wonder what that other life would have been like. Would I have loved it as much as I imagined? Would it have been everything I pictured, or would I have eventually found myself looking for something different?'
      },
      {
        type: 'p',
        text: "I don't really know."
      },
      {
        type: 'p',
        text: 'What I do know is that my life now looks nothing like the picture I once had. Every day brings something unfamiliar: a new idea, a new skill, a different direction, or a small discovery I didn\'t expect. I still don\'t know exactly where I\'m going, but I find myself enjoying parts of the journey I never planned to take.'
      },
      {
        type: 'p',
        text: "I didn't choose how my story began, but I have more say in how it unfolds now."
      },
      {
        type: 'p',
        text: 'And sometimes, I still like to imagine that colorful life I could have had, while wondering what new colors this one might bring.'
      }
    ]
  },
  {
    slug: 'why-im-learning-the-back-end',
    title: 'The other side of the screen',
    date: '2026-10-29',
    readingMinutes: 1,
    cover: learningBackEndCover,
    coverAlt: 'A matte black developer laptop showing a softly blurred code editor beside an open ivory notebook sketched with clean black-ink backend system architecture diagrams, database cylinders, and a drafting pen on a warm off-white desk',
    coverWidth: 1376,
    coverHeight: 768,
    summary: 'Starting something new can be surprising. I took my first steps into back-end development, and found a space that truly fits how I think.',
    body: [
      { 
        type: 'p', 
        text: 'I have always been drawn to structure and logic. While my core focus has been on building front-end interfaces, I was naturally curious about what happens on the other side of the system.' 
      },
      { 
        type: 'p', 
        text: 'Recently, I decided to take my very first steps into the back end using NestJS. What began as a small experiment turned out to be genuinely exciting.' 
      },
      { 
        type: 'p', 
        text: 'I found a pattern of thinking and structuring code that just clicked with me—it felt very aligned with my background.' 
      },
      { 
        type: 'p', 
        text: 'I am right at the beginning of this learning path, and I want to share my notes and discoveries here as I keep growing.' 
      }
    ]
  }
];

export function getEntries(): Entry[] {
  return entries;
}

export function getEntryBySlug(slug: string | undefined): Entry | undefined {
  if (!slug) return undefined;
  const list = getEntries();
  return list.find((e) => e.slug === slug.toLowerCase().trim());
}
