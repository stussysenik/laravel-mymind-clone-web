export type TitleCandidateSource =
  | 'existing'
  | 'scraped'
  | 'classification'
  | 'local-ai'
  | 'dspy'
  | 'heuristic'

export type TitleCandidateInput = {
  title?: string | null
  source: TitleCandidateSource
  confidence?: number | null
}

export type RankedTitleCandidate = {
  title: string
  source: TitleCandidateSource
  confidence: number | null
  score: number
}

const GENERIC_TITLES = new Set([
  'untitled',
  'untitled note',
  'book',
  'link',
  'note',
  'post',
  'saved link',
  'saved item',
  'video',
  'website',
  'instagram post',
  'twitter post',
  'x post',
])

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

function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function stripWrappingPunctuation(value: string): string {
  return value.replace(/^["'`]+|["'`]+$/g, '').trim()
}

const COMMON_SECOND_LEVEL_DOMAINS = new Set([
  'ac',
  'co',
  'com',
  'edu',
  'gov',
  'net',
  'org',
])

function titleCaseWords(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

function countTitleWords(value: string): number {
  return value.split(/\s+/).filter(Boolean).length
}

function splitTitleSegments(value: string): string[] {
  return value
    .split(/\s*[|:–—·•]\s*/g)
    .map((segment) => normalizeTitleText(segment))
    .filter((segment): segment is string => !!segment)
}

function stripNoisePrefixes(value: string): string {
  return TITLE_NOISE_PREFIXES.reduce(
    (current, pattern) => current.replace(pattern, ''),
    value
  )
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

function compactWords(words: string[], minWords: number, maxWords: number): string[] {
  const bounded = trimBoundaryStopwords(words, minWords)
  if (bounded.length <= maxWords) {
    return bounded
  }

  const compacted = bounded.slice(0, maxWords)
  const trimmed = trimBoundaryStopwords(compacted, minWords)

  return trimmed.length >= minWords ? trimmed : compacted
}

function normalizeTitleCandidateShape(value: string): string {
  const stripped = stripNoisePrefixes(value)
  const segments = splitTitleSegments(stripped)
  const skipShortSpeakerSegment =
    segments.length > 1 && countTitleWords(segments[0] || '') <= 2
  const preferredSegment =
    segments.find((segment) => {
      const wordCount = countTitleWords(segment)
      return wordCount >= 3 && wordCount <= 6
    }) ||
    (skipShortSpeakerSegment ? segments[1] : undefined) ||
    segments[0] ||
    stripped

  const words = preferredSegment
    .replace(/^[#@]+/, '')
    .replace(/[()[\]{}]+/g, ' ')
    .split(/\s+/)
    .map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}'’&+/-]+$/gu, ''))
    .filter(Boolean)

  if (words.length === 0) {
    return preferredSegment
  }

  return compactWords(words, 3, 5).join(' ')
}

export function compactTitleText(value: string | null | undefined): string | null {
  const normalized = normalizeTitleText(value)
  if (!normalized) {
    return null
  }

  const compacted = normalizeTitleText(normalizeTitleCandidateShape(normalized))
  return compacted || normalized
}

function buildHostnameTitle(url: string): string | null {
  try {
    const parsed = new URL(url)
    const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '')
    const labels = hostname.split('.').filter(Boolean)

    if (labels.length === 0) {
      return null
    }

    let baseLabel = labels[0]

    if (labels.length >= 2) {
      const topLevel = labels[labels.length - 1]
      const secondLevel = labels[labels.length - 2]

      if (
        labels.length >= 3 &&
        topLevel.length === 2 &&
        COMMON_SECOND_LEVEL_DOMAINS.has(secondLevel)
      ) {
        baseLabel = labels[labels.length - 3]
      } else {
        baseLabel = secondLevel
      }
    }

    const normalized = normalizeTitleText(
      titleCaseWords(baseLabel.replace(/[-_]+/g, ' '))
    )

    return normalized && !isWeakTitle(normalized) ? normalized : null
  } catch {
    return null
  }
}

function isGenericPathSegment(value: string): boolean {
  const normalized = value.trim().toLowerCase()
  return (
    !normalized ||
    normalized === 'p' ||
    normalized === 'post' ||
    normalized === 'posts' ||
    normalized === 'reel' ||
    normalized === 'reels' ||
    normalized === 'status' ||
    normalized === 'item' ||
    /^\d+$/.test(normalized)
  )
}

function hasRepeatedBigram(value: string): boolean {
  const words = value
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.replace(/[^a-z0-9]+/g, ''))
    .filter(Boolean)

  if (words.length < 4 || words.length % 2 !== 0) {
    return false
  }

  const firstPair = words.slice(0, 2).join(' ')
  for (let index = 2; index < words.length; index += 2) {
    if (words.slice(index, index + 2).join(' ') !== firstPair) {
      return false
    }
  }

  return true
}

function stripAuthorPrefix(value: string, author: string | null | undefined): string {
  if (!author) {
    return value
  }

  const normalizedAuthor = collapseWhitespace(author.replace(/^@/, ''))
  const authorVariants = [
    normalizedAuthor,
    normalizedAuthor.toLowerCase(),
    `@${normalizedAuthor}`,
    `@${normalizedAuthor.toLowerCase()}`,
  ]

  for (const variant of authorVariants) {
    if (value.toLowerCase().startsWith(variant.toLowerCase())) {
      return value.slice(variant.length).replace(/^[\s\-:|·]+/, '').trim()
    }
  }

  return value
}

export function normalizeTitleText(value: string | null | undefined): string | null {
  if (typeof value !== 'string') {
    return null
  }

  const normalized = stripWrappingPunctuation(collapseWhitespace(value))
  return normalized || null
}

export function isWeakTitle(value: string | null | undefined): boolean {
  const normalized = normalizeTitleText(value)
  if (!normalized) {
    return true
  }

  const lower = normalized.toLowerCase()
  if (GENERIC_TITLES.has(lower)) {
    return true
  }

  if (lower.startsWith('untitled')) {
    return true
  }

  if (hasRepeatedBigram(lower)) {
    return true
  }

  if (
    lower === 'instagram' ||
    lower === 'twitter' ||
    lower === 'x' ||
    /^(instagram post[\s.:|,-]*){1,}$/i.test(lower)
  ) {
    return true
  }

  if (/^https?:\/\//i.test(normalized)) {
    return true
  }

  if (/^\d{8,}$/.test(normalized)) {
    return true
  }

  if (normalized.length < 4) {
    return true
  }

  const wordCount = countTitleWords(normalized)
  if (wordCount > 8 || normalized.length > 72) {
    return true
  }

  return false
}

function titleSourceScore(source: TitleCandidateSource): number {
  switch (source) {
    case 'dspy':
      return 30
    case 'scraped':
      return 24
    case 'local-ai':
      return 18
    case 'classification':
      return 16
    case 'heuristic':
      return 12
    case 'existing':
      return 4
  }
}

function scoreTitleCandidate(candidate: TitleCandidateInput): number {
  const title = compactTitleText(candidate.title)
  if (!title) {
    return Number.NEGATIVE_INFINITY
  }

  let score = titleSourceScore(candidate.source)
  const wordCount = countTitleWords(title)
  score += Math.min(title.length, 36) / 3

  if (!isWeakTitle(title)) {
    score += 100
  } else {
    score -= 100
  }

  if (wordCount >= 3 && wordCount <= 5) {
    score += 40
  } else if (wordCount === 2 || wordCount === 6) {
    score += 16
  } else if (wordCount > 6) {
    score -= 16
  }

  if (title.length >= 12 && title.length <= 48) {
    score += 20
  } else if (title.length > 60) {
    score -= 16
  }

  if (/\p{L}/u.test(title)) {
    score += 4
  }

  if (/[:\-|]/.test(title)) {
    score += 4
  }

  if (candidate.confidence) {
    score += candidate.confidence * 20
  }

  if (hasRepeatedBigram(title)) {
    score -= 80
  }

  return score
}

export function buildHeuristicSourceTitle(args: {
  content?: string | null
  summary?: string | null
  url?: string | null
  author?: string | null
}): string | null {
  const textCandidate = normalizeTitleText(
    stripAuthorPrefix(
      args.content?.split('\n')[0] || args.summary?.split('\n')[0] || '',
      args.author
    )
  )

  const compactTextCandidate = compactTitleText(textCandidate)
  if (compactTextCandidate && !isWeakTitle(compactTextCandidate)) {
    return compactTextCandidate
  }

  if (args.url) {
    try {
      const parsed = new URL(args.url)
      const slug = parsed.pathname
        .split('/')
        .filter(Boolean)
        .reverse()
        .find((segment) => !isGenericPathSegment(segment))
        ?.replace(/[-_]+/g, ' ')
      const normalizedSlug = normalizeTitleText(slug)
      const compactSlug = compactTitleText(normalizedSlug)
      if (compactSlug && !isWeakTitle(compactSlug)) {
        return compactSlug
      }
    } catch {
      // Ignore invalid URLs and fall through
    }

    const hostnameTitle = buildHostnameTitle(args.url)
    if (hostnameTitle) {
      return compactTitleText(hostnameTitle) || hostnameTitle
    }
  }

  return compactTextCandidate || null
}

export function rankTitleCandidates(
  candidates: TitleCandidateInput[]
): RankedTitleCandidate[] {
  const deduped = new Map<string, RankedTitleCandidate>()

  for (const candidate of candidates) {
    const title = compactTitleText(candidate.title)
    if (!title) {
      continue
    }

    const ranked: RankedTitleCandidate = {
      title,
      source: candidate.source,
      confidence:
        typeof candidate.confidence === 'number' ? candidate.confidence : null,
      score: scoreTitleCandidate({ ...candidate, title }),
    }

    const existing = deduped.get(title.toLowerCase())
    if (!existing || ranked.score > existing.score) {
      deduped.set(title.toLowerCase(), ranked)
    }
  }

  return Array.from(deduped.values()).sort((left, right) => right.score - left.score)
}

export function needsTitleRegeneration(value: string | null | undefined): boolean {
  const normalized = normalizeTitleText(value)
  if (!normalized) {
    return true
  }

  const compacted = compactTitleText(normalized)
  return isWeakTitle(normalized) || (!!compacted && compacted !== normalized)
}

export function pickBestTitleCandidate(
  candidates: TitleCandidateInput[]
): { selected: RankedTitleCandidate | null; candidates: RankedTitleCandidate[] } {
  const ranked = rankTitleCandidates(candidates)
  return {
    selected: ranked[0] || null,
    candidates: ranked,
  }
}

export function toPersistedTitleSource(
  source: TitleCandidateSource | null | undefined
): 'scraped' | 'dspy' | 'glm' | 'fallback' | 'local-ai' {
  switch (source) {
    case 'scraped':
      return 'scraped'
    case 'dspy':
      return 'dspy'
    case 'local-ai':
      return 'local-ai'
    case 'heuristic':
      return 'fallback'
    case 'classification':
      return 'glm'
    case 'existing':
    default:
      return 'scraped'
  }
}
