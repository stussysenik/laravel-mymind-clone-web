// =============================================================================
// Decision Tree — Card types (shared domain model)
// =============================================================================

import type {
  AnyEnrichmentStage,
  AnyTitleSource,
  CardTypeRaw,
  EnrichmentSource,
  PreviewSource,
  SummarySource,
  TagSource,
  EmbeddingStatus,
  VectorBackend,
} from './semantic'

export type CardType = CardTypeRaw

export interface CardMetadata {
  readonly summary?: string
  readonly colors?: readonly string[]
  readonly images?: readonly string[]
  readonly objects?: readonly string[]
  readonly ocrText?: string
  readonly texture?: string
  readonly composition?: string
  readonly visualElements?: readonly string[]
  readonly paletteType?: string
  readonly colorPalette?: ReadonlyArray<{ readonly hex: string; readonly hsl: { readonly h: number; readonly s: number; readonly l: number }; readonly weight: number }>
  readonly colorCategory?: 'warm' | 'cool' | 'monochrome' | 'vibrant' | 'muted' | 'mixed'
  readonly price?: string
  readonly author?: string
  readonly authorName?: string
  readonly authorHandle?: string
  readonly authorAvatar?: string
  readonly readingTime?: number
  readonly publishedAt?: string

  readonly platform?: string
  readonly duration?: string
  readonly viewCount?: string
  readonly subreddit?: string
  readonly upvotes?: string
  readonly comments?: string
  readonly rating?: string
  readonly year?: string
  readonly director?: string

  readonly processing?: boolean
  readonly enrichmentError?: string
  readonly enrichmentFailedAt?: string
  readonly enrichedAt?: string
  readonly note?: string
  readonly note_updated_at?: string
  readonly titleEditedAt?: string
  readonly summaryEditedAt?: string

  readonly isCarousel?: boolean
  readonly slideCount?: number
  readonly carouselPending?: boolean
  readonly carouselExtracted?: boolean
  readonly carouselExtractedAt?: string
  readonly carouselExtractionFailed?: boolean
  readonly carouselExtractionError?: string

  readonly enrichmentStage?: AnyEnrichmentStage
  readonly enrichmentSource?: EnrichmentSource
  readonly enrichmentConfidence?: number
  readonly tagsSource?: TagSource
  readonly summarySource?: SummarySource
  readonly titleSource?: AnyTitleSource
  readonly embeddingStored?: boolean
  readonly embeddingStatus?: EmbeddingStatus
  readonly embeddingError?: string
  readonly embeddingProvider?: string
  readonly embeddingModel?: string
  readonly vectorBackend?: VectorBackend
  readonly previewSource?: PreviewSource
  readonly previewAspectRatio?: string

  readonly engagement?: {
    readonly likes?: number | string
    readonly retweets?: number | string
    readonly views?: number | string
    readonly comments?: number | string
    readonly replies?: number | string
  }

  readonly mediaTypes?: ReadonlyArray<'image' | 'video'>
  readonly videoPositions?: readonly number[]
  readonly mediaPersisted?: boolean
  readonly originalCdnUrls?: readonly string[]

  readonly enrichmentTiming?: {
    readonly startedAt?: number
    readonly estimatedTotalMs?: number
    readonly platform?: string
    readonly scrapeMs?: number
    readonly classifyMs?: number
    readonly totalMs?: number
    readonly completedAt?: number
    readonly stageUpdatedAt?: number
  }
}

export interface Card {
  readonly id: string
  readonly userId: string
  readonly type: CardType
  readonly title: string | null
  readonly content: string | null
  readonly url: string | null
  readonly imageUrl: string | null
  readonly metadata: CardMetadata
  readonly tags: readonly string[]
  readonly createdAt: string
  readonly updatedAt: string
  readonly deletedAt: string | null
  readonly archivedAt: string | null
}
