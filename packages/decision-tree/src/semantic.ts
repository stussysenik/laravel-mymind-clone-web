// =============================================================================
// Decision Tree — Semantic types (subset mirrored from api/src/lib/semantic.ts)
// =============================================================================

export type CardTypeRaw = 'article' | 'image' | 'note' | 'product' | 'book' | 'video' | 'audio' | 'social' | 'movie' | 'website'

export type EnrichmentStage = 'queued' | 'scraping' | 'analyzing' | 'extracting' | 'finalizing' | 'complete' | 'failed'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyEnrichmentStage = EnrichmentStage | (string & Record<never, any>)

export type EnrichmentSource = 'dspy' | 'glm' | 'fallback' | 'mixed'

export type TagSource = 'dspy' | 'glm' | 'fallback'

export type SummarySource = 'dspy' | 'glm' | 'fallback'

export type TitleSource = 'scraped' | 'dspy' | 'glm' | 'fallback'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyTitleSource = TitleSource | (string & Record<never, any>)

export type EmbeddingStatus = 'stored' | 'skipped' | 'failed'

export type VectorBackend = 'supabase' | 'pinecone'

export type PreviewSource = 'instagram-api' | 'twitter-api' | 'scraper' | 'playwright' | 'microlink' | 'user-upload' | 'unknown'

export type ProcessingState = 'idle' | 'processing' | 'slow' | 'stuck' | 'failed'
