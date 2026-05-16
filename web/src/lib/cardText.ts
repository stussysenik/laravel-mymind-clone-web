import { decodeHtmlEntities } from './textUtils'

const INVISIBLE_TEXT_RE = /[\u200B-\u200D\u2060\uFEFF]/g
const HORIZONTAL_WHITESPACE_RE = /[^\S\n]+/g
const EXCESS_PARAGRAPH_BREAKS_RE = /\n{3,}/g

function normalizeUnicode(value: string): string {
  try {
    return value.normalize('NFKC')
  } catch {
    return value
  }
}

function normalizeBaseText(value: string): string {
  return decodeHtmlEntities(normalizeUnicode(value))
    .replace(/\r\n?/g, '\n')
    .replace(INVISIBLE_TEXT_RE, '')
}

export function normalizeCardTitleText(
  value: string | null | undefined,
  fallback: string = ''
): string {
  if (typeof value !== 'string') {
    return fallback
  }

  const normalized = normalizeBaseText(value).replace(/\s+/g, ' ').trim()
  return normalized || fallback
}

export function normalizeCardBodyText(
  value: string | null | undefined,
  fallback: string = ''
): string {
  if (typeof value !== 'string') {
    return fallback
  }

  const normalized = normalizeBaseText(value)
    .split('\n')
    .map((line) => line.replace(HORIZONTAL_WHITESPACE_RE, ' ').trim())
    .join('\n')
    .replace(EXCESS_PARAGRAPH_BREAKS_RE, '\n\n')
    .trim()

  return normalized || fallback
}

export type CardTextMetadata = {
  scrapedTitle?: string | null
  scrapedDescription?: string | null
  summary?: string | null
}

const TITLE_STOPWORDS = new Set([
  'a',
  'an',
  'and',
  'as',
  'at',
  'by',
  'for',
  'from',
  'in',
  'into',
  'of',
  'on',
  'or',
  'the',
  'to',
  'via',
  'with',
])

const TITLE_NOISE_PREFIXES = [
  /^new:\s+/i,
  /^saved:\s+/i,
  /^bookmark:\s+/i,
  /^how\s+[a-z'’]+\s+is\s+this\b[\s!?.,:;-]*/i,
  /^your\s+new\s+favo(?:u)?rite\b[\s!?.,:;-]*/i,
  /^giveaway\b[\s!?.,:;-]*/i,
]

function takeFirstMeaningfulParagraph(value: string): string {
  const parts = value
    .split('\n')
    .map((part) => part.trim())
    .filter(Boolean)

  return parts[0] || value
}

function truncateText(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value
  }

  return value.slice(0, maxLength - 1).trimEnd() + '…'
}

function normalizeTitleWords(value: string): string[] {
  return value
    .replace(/[()[\]{}]+/g, ' ')
    .split(/\s+/)
    .map((word) =>
      word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}'’&+/-]+$/gu, '')
    )
    .filter(Boolean)
}

function trimBoundaryStopwords(words: string[], minWords: number): string[] {
  const next = [...words]

  while (
    next.length > minWords &&
    TITLE_STOPWORDS.has(next[0].toLowerCase())
  ) {
    next.shift()
  }

  while (
    next.length > minWords &&
    TITLE_STOPWORDS.has(next[next.length - 1].toLowerCase())
  ) {
    next.pop()
  }

  return next
}

function compactTitleWords(words: string[], minWords: number, maxWords: number) {
  const bounded = trimBoundaryStopwords(words, minWords)
  if (bounded.length <= maxWords) {
    return bounded
  }

  const compacted = bounded.slice(0, maxWords)
  const trimmed = trimBoundaryStopwords(compacted, minWords)

  return trimmed.length >= minWords ? trimmed : compacted
}

function buildUrlTitle(url: string | null | undefined): string {
  if (!url) {
    return ''
  }

  try {
    const parsed = new URL(url)
    const slug = parsed.pathname
      .split('/')
      .filter(Boolean)
      .reverse()
      .find((segment) => !/^(p|post|posts|reel|reels|status|\d+)$/i.test(segment))

    if (slug) {
      return slug
        .replace(/[-_]+/g, ' ')
        .replace(/\b\w/g, (char) => char.toUpperCase())
    }

    return parsed.hostname
      .replace(/^www\./, '')
      .split('.')
      .filter(Boolean)
      .slice(-2, -1)[0]
      ?.replace(/[-_]+/g, ' ')
      ?.replace(/\b\w/g, (char) => char.toUpperCase()) || ''
  } catch {
    return ''
  }
}

function buildTypeFallbackTitle(type: string | null | undefined): string {
  switch (type) {
    case 'note':
      return 'Quick Capture Note'
    case 'image':
      return 'Saved Visual Reference'
    case 'video':
      return 'Saved Video Reference'
    case 'movie':
      return 'Saved Film Reference'
    case 'book':
      return 'Saved Reading Reference'
    case 'product':
      return 'Saved Product Reference'
    case 'social':
      return 'Saved Social Reference'
    default:
      return 'Saved Web Reference'
  }
}

export function compactCardTitleText(
  value: string | null | undefined,
  fallback: string = ''
): string {
  const normalized = normalizeCardTitleText(value)
  if (!normalized) {
    return fallback
  }

  const stripped = TITLE_NOISE_PREFIXES.reduce(
    (current, pattern) => current.replace(pattern, ''),
    normalized
  )
  const segments = stripped
    .split(/\s*[|:–—·•]\s*/g)
    .map((segment) => normalizeCardTitleText(segment))
    .filter(Boolean)
  const skipShortSpeakerSegment =
    segments.length > 1 &&
    (segments[0]?.split(/\s+/).filter(Boolean).length || 0) <= 2
  const preferred =
    segments.find((segment) => {
      const wordCount = segment.split(/\s+/).filter(Boolean).length
      return wordCount >= 3 && wordCount <= 6
    }) ||
    (skipShortSpeakerSegment ? segments[1] : undefined) ||
    segments[0] ||
    stripped

  const words = normalizeTitleWords(preferred.replace(/^[#@]+/, ''))
  if (words.length === 0) {
    return preferred
  }

  return compactTitleWords(words, 3, 5).join(' ')
}

export function resolveCardTitleText(args: {
  title?: string | null
  content?: string | null
  url?: string | null
  type?: string | null
  metadata?: CardTextMetadata | null
}): string {
  const candidates = [
    args.title,
    args.metadata?.scrapedTitle,
    args.content?.split('\n')[0],
    buildUrlTitle(args.url),
    buildTypeFallbackTitle(args.type),
  ]

  for (const candidate of candidates) {
    const compacted = compactCardTitleText(candidate)
    if (compacted) {
      return compacted
    }
  }

  return buildTypeFallbackTitle(args.type)
}

export function resolveCardTitleTooltip(args: {
  title?: string | null
  metadata?: CardTextMetadata | null
  url?: string | null
  type?: string | null
  content?: string | null
}): string {
  const raw =
    normalizeCardTitleText(args.metadata?.scrapedTitle) ||
    normalizeCardTitleText(args.title)

  return raw || resolveCardTitleText(args)
}

export function resolveCardDescriptionText(args: {
  title?: string | null
  content?: string | null
  metadata?: CardTextMetadata | null
  fallback?: string
  maxLength?: number
}): string {
  const fallback = args.fallback || ''
  const maxLength = args.maxLength ?? 280
  const normalizedTitle = normalizeCardTitleText(args.title)
  const candidates = [
    args.metadata?.scrapedDescription,
    args.content,
    args.metadata?.summary,
  ]

  for (const candidate of candidates) {
    const normalized = normalizeCardBodyText(candidate)
    if (!normalized) {
      continue
    }

    const excerpt = takeFirstMeaningfulParagraph(normalized)
    if (!excerpt || excerpt === normalizedTitle) {
      continue
    }

    return truncateText(excerpt, maxLength)
  }

  return fallback
}
