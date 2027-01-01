/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const NAME_IN = 650;
export const EXIT_START = 1520;
export const EXIT_DURATION = 340;
export const LIFT_START = 1720;
export const LIFT = 880;

export const FONTS_FAILSAFE = 1200;
export const ANIMATION_FAILSAFE = 1600;
export const PRELOADER_FAILSAFE = 4200;

/**
 * Total sequence duration (ms after fonts-ready): 1720 + 880 = 2600ms.
 */
export const TOTAL_DURATION = LIFT_START + LIFT;

/**
 * Wait for the splash screen fonts (Inter Tight Variable, Instrument Serif italic)
 * and document.fonts.ready, capped by a 1200ms failsafe.
 */
export function waitForPreloaderFonts(): Promise<void> {
  if (
    typeof document === "undefined" ||
    !document.fonts ||
    typeof document.fonts.load !== "function"
  ) {
    return Promise.resolve();
  }

  let timer: ReturnType<typeof setTimeout> | null = null;

  const fontsPromise = Promise.all([
    document.fonts.load('200 1em "Inter Tight Variable"'),
    document.fonts.load('italic 1em "Instrument Serif"'),
    document.fonts.ready,
  ])
    .then(() => undefined)
    .catch(() => undefined);

  const timeoutPromise = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, FONTS_FAILSAFE);
  });

  return Promise.race([fontsPromise, timeoutPromise]).finally(() => {
    if (timer !== null) clearTimeout(timer);
  });
}
