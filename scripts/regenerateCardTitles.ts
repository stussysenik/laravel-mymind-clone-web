import type { ScrapedContent } from 'api/src/lib/scraper/scraper'

import {
  buildHeuristicSourceTitle,
  compactTitleText,
  isWeakTitle,
  needsTitleRegeneration,
  normalizeTitleText,
  pickBestTitleCandidate,
  toPersistedTitleSource,
} from 'api/src/lib/ai/titleOptimization'
import { db } from 'api/src/lib/db'
import { scrapeUrl } from 'api/src/lib/scraper/scraper'

type Args = {
  apply: boolean
  all: boolean
  limit: number | null
  userId: string | null
}

type CardMetadata = Record<string, unknown>

type Candidate = {
  id: string
  userId: string
  title: string | null
  content: string | null
  url: string | null
  type: string
  metadata: CardMetadata | null
}

type TitleRegenerationResult = {
  id: string
  before: string | null
  after: string | null
  changed: boolean
  selectedSource: string | null
  scrapedTitle: string | null
  scrapedDescription: string | null
  scrapeError?: string | null
}

function parseArgs(argv: string[]): Args {
  const separatorIndex = argv.lastIndexOf('--')
  const effectiveArgv =
    separatorIndex >= 0 ? argv.slice(separatorIndex + 1) : argv

  let apply = false
  let all = false
  let limit: number | null = null
  let userId: string | null = null

  for (let index = 0; index < effectiveArgv.length; index += 1) {
    const value = effectiveArgv[index]

    if (value === '--apply') {
      apply = true
      continue
    }

    if (value === '--all') {
      all = true
      continue
    }

    if (value === '--limit') {
      const parsed = Number.parseInt(effectiveArgv[index + 1] || '', 10)
      if (Number.isFinite(parsed) && parsed > 0) {
        limit = parsed
      }
      index += 1
      continue
    }

    if (value === '--user-id') {
      userId = effectiveArgv[index + 1] || null
      index += 1
    }
  }

  return { apply, all, limit, userId }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function pickString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function deriveCanonicalDescription(
  title: string | null,
  description: string | null,
  content: string | null
): string | null {
  const normalizedTitle = pickString(title)
  const explicitDescription = pickString(description)

  if (explicitDescription) {
    return explicitDescription
  }

  const normalizedContent = pickString(content)
  if (!normalizedContent) {
    return null
  }

  const excerpt = normalizedContent
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
    .find((part) => !normalizedTitle || part !== normalizedTitle)

  if (!excerpt) {
    return null
  }

  return excerpt.length > 280
    ? excerpt.slice(0, 279).trimEnd() + '…'
    : excerpt
}

async function resolveUserId(explicitUserId: string | null): Promise<string | null> {
  if (explicitUserId) {
    return explicitUserId
  }

  const latestCard = await db.card.findFirst({
    orderBy: { createdAt: 'desc' },
    select: { userId: true },
  })

  return latestCard?.userId || null
}

function shouldProcessCard(card: Candidate, all: boolean): boolean {
  if (all) {
    return true
  }

  return !!card.url && needsTitleRegeneration(card.title)
}

async function loadCandidates(args: Args): Promise<Candidate[]> {
  const resolvedUserId = await resolveUserId(args.userId)
  if (!resolvedUserId) {
    throw new Error('Unable to resolve a user id for title regeneration')
  }

  const cards = await db.card.findMany({
    where: {
      userId: resolvedUserId,
      deletedAt: null,
      archivedAt: null,
    },
    orderBy: { createdAt: 'desc' },
    ...(args.limit ? { take: args.limit } : {}),
    select: {
      id: true,
      userId: true,
      title: true,
      content: true,
      url: true,
      type: true,
      metadata: true,
    },
  })

  return cards
    .map((card) => ({
      ...card,
      metadata: isRecord(card.metadata) ? card.metadata : null,
    }))
    .filter((card) => shouldProcessCard(card, args.all))
}

async function tryScrape(url: string | null): Promise<{
  scraped: ScrapedContent | null
  error: string | null
}> {
  if (!url) {
    return { scraped: null, error: null }
  }

  try {
    return { scraped: await scrapeUrl(url), error: null }
  } catch (error) {
    return {
      scraped: null,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

function resolveAuthor(
  metadata: CardMetadata | null,
  scraped: ScrapedContent | null
): string | null {
  return (
    pickString(scraped?.authorHandle) ||
    pickString(scraped?.authorName) ||
    pickString(scraped?.author) ||
    pickString(metadata?.authorHandle) ||
    pickString(metadata?.authorName) ||
    pickString(metadata?.author) ||
    null
  )
}

function resolveSelectedTitle(args: {
  card: Candidate
  metadata: CardMetadata
  scraped: ScrapedContent | null
}) {
  const scrapedDescription = deriveCanonicalDescription(
    pickString(args.scraped?.title) || pickString(args.metadata.scrapedTitle),
    pickString(args.scraped?.description) ||
      pickString(args.metadata.scrapedDescription),
    pickString(args.scraped?.content) || pickString(args.card.content)
  )

  const heuristicTitle = buildHeuristicSourceTitle({
    content:
      pickString(args.scraped?.content) ||
      pickString(args.card.content) ||
      scrapedDescription,
    summary:
      pickString(args.scraped?.description) ||
      pickString(args.metadata.scrapedDescription) ||
      pickString(args.metadata.summary),
    url: args.card.url,
    author: resolveAuthor(args.metadata, args.scraped),
  })

  const selection = pickBestTitleCandidate([
    {
      title: args.card.title,
      source: 'existing',
    },
    {
      title:
        pickString(args.scraped?.title) || pickString(args.metadata.scrapedTitle),
      source: 'scraped',
    },
    {
      title: heuristicTitle,
      source: 'heuristic',
    },
  ])

  return {
    selection,
    selectedTitle: compactTitleText(selection.selected?.title) || null,
    selectedSource: selection.selected?.source || null,
    scrapedDescription,
  }
}

function buildNextMetadata(args: {
  metadata: CardMetadata
  scraped: ScrapedContent | null
  selectedTitle: string | null
  selectedSource: string | null
  scrapedDescription: string | null
  titleCandidates: ReturnType<typeof pickBestTitleCandidate>['candidates']
}): CardMetadata {
  const liveScrapedTitle = pickString(args.scraped?.title)
  const currentScrapedTitle = pickString(args.metadata.scrapedTitle)
  const nextScrapedTitle =
    (liveScrapedTitle && !isWeakTitle(liveScrapedTitle) && liveScrapedTitle) ||
    (currentScrapedTitle &&
      !isWeakTitle(currentScrapedTitle) &&
      currentScrapedTitle) ||
    args.selectedTitle

  const nextMetadata: CardMetadata = {
    ...args.metadata,
    titleSource: args.selectedTitle
      ? toPersistedTitleSource(
          (args.selectedSource as Parameters<typeof toPersistedTitleSource>[0]) ||
            'heuristic'
        )
      : args.metadata.titleSource || 'fallback',
    titleDiagnostics:
      args.titleCandidates.length > 0
        ? {
            selected: args.selectedTitle,
            selectedSource: args.selectedSource,
            candidates: args.titleCandidates.slice(0, 5),
          }
        : args.metadata.titleDiagnostics,
  }

  if (nextScrapedTitle) {
    nextMetadata.scrapedTitle = nextScrapedTitle
  }

  if (args.scrapedDescription) {
    nextMetadata.scrapedDescription = args.scrapedDescription
  }

  return nextMetadata
}

async function regenerateCardTitle(card: Candidate): Promise<TitleRegenerationResult> {
  const metadata = isRecord(card.metadata) ? { ...card.metadata } : {}
  const before = normalizeTitleText(card.title)
  const { scraped, error } = await tryScrape(card.url)
  const { selection, selectedTitle, selectedSource, scrapedDescription } =
    resolveSelectedTitle({
      card,
      metadata,
      scraped,
    })

  if (!selectedTitle || isWeakTitle(selectedTitle)) {
    return {
      id: card.id,
      before,
      after: before,
      changed: false,
      selectedSource,
      scrapedTitle:
        pickString(scraped?.title) || pickString(metadata.scrapedTitle),
      scrapedDescription,
      scrapeError: error,
    }
  }

  const after = normalizeTitleText(selectedTitle)
  const changed = before !== after

  if (changed) {
    await db.card.update({
      where: { id: card.id },
      data: {
        title: after,
        metadata: buildNextMetadata({
          metadata,
          scraped,
          selectedTitle: after,
          selectedSource,
          scrapedDescription,
          titleCandidates: selection.candidates,
        }),
      },
    })
  } else if (
    error === null &&
    (!pickString(metadata.scrapedTitle) || !pickString(metadata.scrapedDescription))
  ) {
    await db.card.update({
      where: { id: card.id },
      data: {
        metadata: buildNextMetadata({
          metadata,
          scraped,
          selectedTitle: after,
          selectedSource,
          scrapedDescription,
          titleCandidates: selection.candidates,
        }),
      },
    })
  }

  return {
    id: card.id,
    before,
    after,
    changed,
    selectedSource,
    scrapedTitle: pickString(scraped?.title) || pickString(metadata.scrapedTitle),
    scrapedDescription,
    scrapeError: error,
  }
}

export default async () => {
  const args = parseArgs(process.argv.slice(2))
  const candidates = await loadCandidates(args)

  if (!args.apply) {
    const preview = []

    for (const card of candidates.slice(0, 10)) {
      const metadata = isRecord(card.metadata) ? { ...card.metadata } : {}
      const { scraped, error } = await tryScrape(card.url)
      const { selection, selectedTitle, selectedSource, scrapedDescription } =
        resolveSelectedTitle({
          card,
          metadata,
          scraped,
        })

      preview.push({
        id: card.id,
        before: normalizeTitleText(card.title),
        proposed: selectedTitle,
        changed: normalizeTitleText(card.title) !== selectedTitle,
        selectedSource,
        scrapedTitle:
          pickString(scraped?.title) || pickString(metadata.scrapedTitle),
        scrapedDescription,
        candidates: selection.candidates.slice(0, 5),
        scrapeError: error,
      })
    }

    console.log(
      JSON.stringify(
        {
          mode: 'dry-run',
          applyWith:
            'yarn rw exec regenerateCardTitles -- --apply [--limit N] [--all] [--user-id UUID]',
          all: args.all,
          count: candidates.length,
          sample: preview,
        },
        null,
        2
      )
    )
    return
  }

  const results: TitleRegenerationResult[] = []

  for (const card of candidates) {
    results.push(await regenerateCardTitle(card))
  }

  console.log(
    JSON.stringify(
      {
        mode: 'apply',
        all: args.all,
        processed: results.length,
        changed: results.filter((item) => item.changed).length,
        unchanged: results.filter((item) => !item.changed).length,
        sample: results.slice(0, 25),
      },
      null,
      2
    )
  )
}
