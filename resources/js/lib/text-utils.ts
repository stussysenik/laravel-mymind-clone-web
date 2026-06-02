/**
 * MyMind Clone - Text Utilities
 *
 * Utility functions for text processing and normalization.
 */

/**
 * Decodes common HTML entities to their character equivalents.
 */
export function decodeHtmlEntities(text: string): string {
  if (!text) return ''

  const entities: Record<string, string> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&apos;': "'",
    '&nbsp;': ' ',
    '&#x27;': "'",
    '&#x2F;': '/',
    '&#60;': '<',
    '&#62;': '>',
  }

  return text.replace(
    /&(?:amp|lt|gt|quot|apos|nbsp|#39|#x27|#x2F|#60|#62);/gi,
    (match) => entities[match.toLowerCase()] || match
  )
}
