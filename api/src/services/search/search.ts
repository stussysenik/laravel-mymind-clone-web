import type { QueryResolvers } from 'types/graphql'

import { Prisma } from '@prisma/client'

import {
  getEmbeddingAvailability,
  getEmbeddingCompatibility,
} from 'src/lib/ai/embeddings'
import { querySemanticSimilar } from 'src/lib/ai/vectorStore'
import { db } from 'src/lib/db'

const normalizeSearchToken = (value: string) => value.trim().replace(/^#+/, '')
const normalizeTagToken = (value: string) =>
  normalizeSearchToken(value).toLowerCase()

import {
  SEARCH_SIGNAL_WEIGHTS,
  addSemanticSignal,
  buildKeywordAndTagSignals,
  summarizeReasons,
  type RetrievalReason,
  type RetrievalSignals,
} from './retrievalContract'

const normalizeSearchToken = (value: string) => value.trim().replace(/^#+/, '')
const normalizeTagToken = (value: string) =>
  normalizeTag(normalizeSearchToken(value))

type SearchCardsArgs = {
  query?: string | null
  type?: string | null
  tag?: string | null
  limit?: number | null
  mode?: string | null
}

type SearchRow = {
  id: string
  user_id: string
  type: string
  title: string | null
  content: string | null
  url: string | null
  image_url: string | null
  metadata: Prisma.JsonValue | null
  tags: string[] | null
  created_at: Date
  updated_at: Date
  deleted_at: Date | null
  archived_at: Date | null
  text_rank?: number | string | null
  exact_title_match?: boolean | null
  title_prefix_match?: boolean | null
  title_like_match?: boolean | null
  content_like_match?: boolean | null
  exact_tag_match?: boolean | null
}

type SearchCardRecord = {
  id: string
  userId: string
  type: string
  title: string | null
  content: string | null
  url: string | null
  imageUrl: string | null
  metadata: Prisma.JsonValue
  tags: string[]
  createdAt: Date
  updatedAt: Date
  deletedAt: Date | null
  archivedAt: Date | null
}

function toMetadataObject(
  metadata: Prisma.JsonValue | null | undefined
): Prisma.JsonObject {
  return metadata &&
    typeof metadata === 'object' &&
    !Array.isArray(metadata)
    ? (metadata as Prisma.JsonObject)
    : {}
}

type SearchDiagnostics = {
  query: string | null
  normalizedQueryTag: string | null
  tagFilter: string | null
  embedding: ReturnType<typeof getEmbeddingCompatibility>
  candidateCounts: {
    keyword: number
    semantic: number
    ranked: number
  }
  skipped: Array<{
    stage: 'semantic'
    reason: string
    ids?: string[]
  }>
  results: Array<{
    rank: number
    id: string
    title: string | null
    url: string | null
    tags: string[]
    embeddingStatus: string | null
    embeddingProvider: string | null
    embeddingModel: string | null
    embeddingDimension: number | null
    signals: RetrievalSignals
    reasons: string[]
  }>
}

type SearchCardsDetailedResult = {
  cards: SearchCardRecord[]
  total: number
  mode: 'browse' | 'search' | 'semantic-hybrid'
  diagnostics: SearchDiagnostics | null
}

function getVisibleTags(
  tags: string[] | null | undefined,
  metadata: Record<string, unknown> | null,
  url: string | null
) {
  const authorHandle =
    typeof metadata?.authorHandle === 'string'
      ? metadata.authorHandle
      : typeof metadata?.author === 'string'
        ? metadata.author
        : null
  const authorName =
    typeof metadata?.authorName === 'string' ? metadata.authorName : null
  const platform =
    typeof metadata?.platform === 'string' ? metadata.platform : null

  return stripGeneratedTagNoise(tags || [], {
    platform,
    url,
    authorHandle,
    authorName,
  })
}

function mapSearchRow(row: SearchRow) {
  const metadata = toMetadataObject(row.metadata)

  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    title: row.title,
    content: row.content,
    url: row.url,
    imageUrl: row.image_url,
    metadata,
    tags: getVisibleTags(row.tags, metadata, row.url),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    archivedAt: row.archived_at,
  }
}

function mapCardRecord(card: {
  id: string
  userId: string
  type: string
  title: string | null
  content: string | null
  url: string | null
  imageUrl: string | null
  metadata: unknown
  tags: string[]
  createdAt: Date
  updatedAt: Date
  deletedAt: Date | null
  archivedAt: Date | null
}): SearchCardRecord {
  const metadata = toMetadataObject(card.metadata as Prisma.JsonValue | null)

  return {
    ...card,
    metadata,
    tags: getVisibleTags(card.tags, metadata, card.url),
  }
}

function buildKeywordWhereSql(
  userId: string,
  type: string | null | undefined,
  normalizedFilterTag: string | null,
  mode?: string | null
): Prisma.Sql {
  const clauses: Prisma.Sql[] = [
    Prisma.sql`user_id = ${userId}`,
  ]

  if (mode === 'ARCHIVE') {
    clauses.push(Prisma.sql`archived_at IS NOT NULL`)
    clauses.push(Prisma.sql`deleted_at IS NULL`)
  } else if (mode === 'TRASH') {
    clauses.push(Prisma.sql`deleted_at IS NOT NULL`)
  } else {
    clauses.push(Prisma.sql`archived_at IS NULL`)
    clauses.push(Prisma.sql`deleted_at IS NULL`)
  }

  if (type) {
    clauses.push(Prisma.sql`type = ${type}`)
  }

  if (normalizedFilterTag) {
    clauses.push(
      Prisma.sql`EXISTS (
        SELECT 1
        FROM unnest(tags) AS tag_filter_value
        WHERE lower(tag_filter_value) = ${normalizedFilterTag}
      )`
    )
  }

  return Prisma.join(clauses, ' AND ')
}

export const searchCardsForUserDetailed = async (
  userId: string,
  { query, type, tag, limit = 50, mode: searchMode }: SearchCardsArgs
): Promise<SearchCardsDetailedResult> => {
  const hasSearchQuery = !!query?.trim()
  const effectiveLimit = Math.min(Math.max(limit ?? 50, 1), 100)

  const where: any = {
    userId,
  }

  if (searchMode === 'ARCHIVE') {
    where.archivedAt = { not: null }
    where.deletedAt = null
  } else if (searchMode === 'TRASH') {
    where.deletedAt = { not: null }
  } else {
    where.deletedAt = null
    where.archivedAt = null
  }

  if (type) {
    where.type = type
  }

  if (tag) {
    where.tags = { has: normalizeTagToken(tag) }
  }

  let cards: SearchCardRecord[] = []
  let total = 0
  let mode: SearchCardsDetailedResult['mode'] = 'browse'
  let diagnostics: SearchDiagnostics | null = null

  if (query && query.trim()) {
    // Full-text search via raw SQL
    const searchQuery = normalizeSearchToken(query)
    const likePattern = `%${searchQuery}%`

    if (type) {
      cards = await db.$queryRaw<any[]>`
        SELECT * FROM cards
        WHERE user_id = ${userId}
          AND deleted_at IS NULL
          AND archived_at IS NULL
          AND type = ${type}
          AND (
            to_tsvector('english', COALESCE(title, '') || ' ' || COALESCE(content, ''))
            @@ plainto_tsquery('english', ${searchQuery})
            OR title ILIKE ${likePattern}
            OR content ILIKE ${likePattern}
            OR EXISTS (
              SELECT 1
              FROM unnest(tags) AS tag_value
              WHERE lower(tag_value) = ${normalizeTagToken(searchQuery)}
            )
          )
        ORDER BY created_at DESC
        LIMIT ${limit}
      `
    } else {
      cards = await db.$queryRaw<any[]>`
        SELECT * FROM cards
        WHERE user_id = ${userId}
          AND deleted_at IS NULL
          AND archived_at IS NULL
          AND (
            to_tsvector('english', COALESCE(title, '') || ' ' || COALESCE(content, ''))
            @@ plainto_tsquery('english', ${searchQuery})
            OR title ILIKE ${likePattern}
            OR content ILIKE ${likePattern}
            OR EXISTS (
              SELECT 1
              FROM unnest(tags) AS tag_value
              WHERE lower(tag_value) = ${normalizeTagToken(searchQuery)}
            )
          )
        ORDER BY created_at DESC
        LIMIT ${limit}
      `
    }

    const sourceHasEmbedding = hasEmbedding.length > 0 && hasEmbedding[0].has
    let rows: any[]

    if (sourceHasEmbedding && sourceTags.length > 0) {
      rows = await db.$queryRaw<any[]>`
        WITH source AS (
          SELECT embedding, tags
          FROM cards
          WHERE id = ${cardId}::uuid
        ),
        candidates AS (
          SELECT
            c.id,
            c.user_id,
            c.type,
            c.title,
            c.content,
            c.url,
            c.image_url,
            c.metadata,
            c.tags,
            c.created_at,
            c.updated_at,
            c.deleted_at,
            c.archived_at,
            1 - POWER(c.embedding <-> s.embedding, 2) / 2 AS semantic_signal,
            CASE
              WHEN cardinality(c.tags) = 0 AND cardinality(s.tags) = 0 THEN 0.0
              ELSE (
                SELECT COUNT(*)::float
                FROM unnest(c.tags) ct
                WHERE ct = ANY(s.tags)
              ) / GREATEST(
                (
                  SELECT COUNT(DISTINCT val)::float
                  FROM (
                    SELECT unnest(c.tags) AS val
                    UNION
                    SELECT unnest(s.tags) AS val
                  ) u
                ),
                1.0
              )
            END AS tag_signal
          FROM cards c, source s
          WHERE c.user_id = ${userId}
            AND c.id != ${cardId}::uuid
            AND c.deleted_at IS NULL
            AND c.archived_at IS NULL
            AND c.embedding IS NOT NULL
          ORDER BY c.embedding <-> s.embedding
          LIMIT ${candidatePool}
        )
        SELECT *,
          ${SEARCH_SIGNAL_WEIGHTS.similarSemanticWeight} * semantic_signal +
          ${SEARCH_SIGNAL_WEIGHTS.similarTagWeight} * tag_signal AS hybrid_score
        FROM candidates
        ORDER BY hybrid_score DESC
        LIMIT ${limit}
      `
    } else if (sourceHasEmbedding) {
      rows = await db.$queryRaw<any[]>`
        WITH source AS (
          SELECT embedding
          FROM cards
          WHERE id = ${cardId}::uuid
        )
        SELECT
          c.id,
          c.user_id,
          c.type,
          c.title,
          c.content,
          c.url,
          c.image_url,
          c.metadata,
          c.tags,
          c.created_at,
          c.updated_at,
          c.deleted_at,
          c.archived_at,
          1 - POWER(c.embedding <-> s.embedding, 2) / 2 AS semantic_signal
        FROM cards c, source s
        WHERE c.user_id = ${userId}
          AND c.id != ${cardId}::uuid
          AND c.deleted_at IS NULL
          AND c.archived_at IS NULL
          AND c.embedding IS NOT NULL
        ORDER BY c.embedding <-> s.embedding
        LIMIT ${limit}
      `
    } else if (sourceTags.length > 0) {
      rows = await db.$queryRaw<any[]>`
        SELECT
          c.id,
          c.user_id,
          c.type,
          c.title,
          c.content,
          c.url,
          c.image_url,
          c.metadata,
          c.tags,
          c.created_at,
          c.updated_at,
          c.deleted_at,
          c.archived_at,
          CASE
            WHEN cardinality(c.tags) = 0 THEN 0.0
            ELSE (
              SELECT COUNT(*)::float
              FROM unnest(c.tags) ct
              WHERE ct = ANY(${sourceTags}::text[])
            ) / GREATEST(
              (
                SELECT COUNT(DISTINCT val)::float
                FROM (
                  SELECT unnest(c.tags) AS val
                  UNION
                  SELECT unnest(${sourceTags}::text[]) AS val
                ) u
              ),
              1.0
            )
          END AS tag_signal
        FROM cards c
        WHERE c.user_id = ${userId}
          AND c.id != ${cardId}::uuid
          AND c.deleted_at IS NULL
          AND c.archived_at IS NULL
        ORDER BY tag_signal DESC
        LIMIT ${limit}
      `
    } else {
      return []
    }

    const similarResults = rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      type: row.type,
      title: row.title,
      content: row.content,
      url: row.url,
      imageUrl: row.image_url,
      metadata: row.metadata || {},
      tags: getVisibleTags(row.tags, row.metadata, row.url),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at,
      archivedAt: row.archived_at,
    }))

  return {
    cards,
    total: cards.length,
    mode: query ? 'search' : 'browse',
  }
}

/**
 * Hybrid similar-cards query.
 *
 * Combines two signals with configurable weights:
 *   - Embedding cosine similarity via pgvector (<-> L2 distance, converted)
 *   - Tag overlap via Jaccard index (|intersection| / |union|)
 *
 * The raw SQL query handles the full scoring in Postgres so we only
 * transfer the final top-N rows over the wire.
 */
export const similarCards: QueryResolvers['similarCards'] = async ({
  cardId,
  limit = 6,
}) => {
  const userId = context.currentUser!.id

  // Verify ownership and fetch the source card's tags
  const sourceCard = await db.card.findFirst({
    where: { id: cardId, userId },
  })

  if (!sourceCard) {
    throw new Error('Card not found')
  }

  const sourceTags: string[] = (sourceCard.tags as string[]) || []

  // ── Hybrid query ───────────────────────────────────────────────────
  // We fetch a generous candidate pool (4x limit) from the embedding
  // index first, then re-rank with the hybrid score. Cards without an
  // embedding are excluded since we can't compute cosine similarity.
  //
  // Cosine similarity from L2 distance (pgvector <-> operator):
  //   cosine_sim = 1 - (distance^2 / 2)
  //   (valid when vectors are normalised, which OpenAI embeddings are)
  //
  // Jaccard index for tag overlap:
  //   |A ∩ B| / |A ∪ B|  (0 when both tag sets are empty)

  const candidatePool = Math.max(limit * 4, 24)

  try {
    // If the source card has no embedding, fall back to tag-only ranking
    const hasEmbedding = await db.$queryRaw<{ has: boolean }[]>`
      SELECT (embedding IS NOT NULL) AS has
      FROM cards
      WHERE id = ${cardId}::uuid
      LIMIT 1
    `

    const sourceHasEmbedding = hasEmbedding.length > 0 && hasEmbedding[0].has

    let rows: any[]

    if (sourceHasEmbedding && sourceTags.length > 0) {
      // Full hybrid: embedding similarity + tag Jaccard
      rows = await db.$queryRaw<any[]>`
        WITH source AS (
          SELECT embedding, tags
          FROM cards
          WHERE id = ${cardId}::uuid
        ),
        candidates AS (
          SELECT
            c.id,
            c.user_id,
            c.type,
            c.title,
            c.content,
            c.url,
            c.image_url,
            c.metadata,
            c.tags,
            c.created_at,
            c.updated_at,
            c.deleted_at,
            c.archived_at,
            1 - (c.embedding <-> s.embedding) / 2 AS embedding_sim,
            CASE
              WHEN cardinality(c.tags) = 0 AND cardinality(s.tags) = 0 THEN 0.0
              ELSE (
                SELECT COUNT(*)::float
                FROM unnest(c.tags) ct
                WHERE ct = ANY(s.tags)
              ) / GREATEST(
                (
                  SELECT COUNT(DISTINCT val)::float
                  FROM (
                    SELECT unnest(c.tags) AS val
                    UNION
                    SELECT unnest(s.tags) AS val
                  ) u
                ),
                1.0
              )
            END AS tag_jaccard
          FROM cards c, source s
          WHERE c.user_id = ${userId}
            AND c.id != ${cardId}::uuid
            AND c.deleted_at IS NULL
            AND c.archived_at IS NULL
            AND c.embedding IS NOT NULL
          ORDER BY c.embedding <-> s.embedding
          LIMIT ${candidatePool}
        )
        SELECT *,
          0.6 * embedding_sim + 0.4 * tag_jaccard AS hybrid_score
        FROM candidates
        ORDER BY hybrid_score DESC
        LIMIT ${limit}
      `
    } else if (sourceHasEmbedding) {
      // Embedding only (source has no tags)
      rows = await db.$queryRaw<any[]>`
        WITH source AS (
          SELECT embedding
          FROM cards
          WHERE id = ${cardId}::uuid
        )
        SELECT
          c.id,
          c.user_id,
          c.type,
          c.title,
          c.content,
          c.url,
          c.image_url,
          c.metadata,
          c.tags,
          c.created_at,
          c.updated_at,
          c.deleted_at,
          c.archived_at,
          1 - (c.embedding <-> s.embedding) / 2 AS embedding_sim
        FROM cards c, source s
        WHERE c.user_id = ${userId}
          AND c.id != ${cardId}::uuid
          AND c.deleted_at IS NULL
          AND c.archived_at IS NULL
          AND c.embedding IS NOT NULL
        ORDER BY c.embedding <-> s.embedding
        LIMIT ${limit}
      `
    } else if (sourceTags.length > 0) {
      // Tag-only fallback (source has no embedding)
      rows = await db.$queryRaw<any[]>`
        SELECT
          c.id,
          c.user_id,
          c.type,
          c.title,
          c.content,
          c.url,
          c.image_url,
          c.metadata,
          c.tags,
          c.created_at,
          c.updated_at,
          c.deleted_at,
          c.archived_at,
          CASE
            WHEN cardinality(c.tags) = 0 THEN 0.0
            ELSE (
              SELECT COUNT(*)::float
              FROM unnest(c.tags) ct
              WHERE ct = ANY(${sourceTags}::text[])
            ) / GREATEST(
              (
                SELECT COUNT(DISTINCT val)::float
                FROM (
                  SELECT unnest(c.tags) AS val
                  UNION
                  SELECT unnest(${sourceTags}::text[]) AS val
                ) u
              ),
              1.0
            )
          END AS tag_jaccard
        FROM cards c
        WHERE c.user_id = ${userId}
          AND c.id != ${cardId}::uuid
          AND c.deleted_at IS NULL
          AND c.archived_at IS NULL
        ORDER BY tag_jaccard DESC
        LIMIT ${limit}
      `
    } else {
      // No embedding and no tags -- nothing to match on
      return []
    }

    // Map snake_case DB columns to camelCase GraphQL fields
    return rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      type: row.type,
      title: row.title,
      content: row.content,
      url: row.url,
      imageUrl: row.image_url,
      metadata: row.metadata || {},
      tags: row.tags || [],
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at,
      archivedAt: row.archived_at,
    }))
  } catch (error) {
    logger.error({ cardId, err: error }, 'similarCards hybrid query failed')
    return []
  }
}
