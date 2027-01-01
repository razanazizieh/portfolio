/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface InlineSegment {
  text: string;
  italic: boolean;
  link?: boolean;
}

/**
 * Splits text containing *italic* and {link} into an array of InlineSegment.
 * - *text* marks an italic segment
 * - {text} marks an inline link segment
 * Strips literal asterisks and curly braces.
 */
export function parseInline(text: string): InlineSegment[] {
  if (!text || typeof text !== 'string') return [];
  const segments: InlineSegment[] = [];
  const regex = /(\*([^*]+)\*|\{([^}]+)\})/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        text: text.slice(lastIndex, match.index),
        italic: false,
        link: false,
      });
    }
    if (match[2] !== undefined) {
      // *italic*
      segments.push({
        text: match[2],
        italic: true,
        link: false,
      });
    } else if (match[3] !== undefined) {
      // {link}
      segments.push({
        text: match[3],
        italic: false,
        link: true,
      });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    segments.push({
      text: text.slice(lastIndex),
      italic: false,
      link: false,
    });
  }

  return segments;
}

export default parseInline;
