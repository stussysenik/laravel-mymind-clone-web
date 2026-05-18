// =============================================================================
// Decision Tree — Auto-grouping by preview availability
//
// Pure function: Card[] → GroupedCards
// Partition by whether a card has any usable visual preview.
// Items without previews auto-sink to a "No preview" section.
// =============================================================================

import type { Card, CardMetadata } from './card'
import type { CardGroup, GroupedCards, PreviewInfo } from './types'

// ---------------------------------------------------------------------------
// Preview detection
// ---------------------------------------------------------------------------

/**
 * Compute the preview state for a single card from its metadata.
 * The 6-tier fallback chain is: imageUrl → metadata.images[] → scraped image →
 * Microlink screenshot → note card rendering → gradient placeholder.
 *
 * This function determines which tier we're at.
 */
export function computePreviewInfo(card: Card): PreviewInfo {
  const meta = card.metadata
  const errors: string[] = []
  const urls: string[] = []

  // Tier 1: Primary imageUrl
  if (card.imageUrl) {
    urls.push(card.imageUrl)
  }

  // Tier 2: metadata.images[]
  const metaImages = meta.images ?? []
  for (const img of metaImages) {
    if (img && !urls.includes(img)) {
      urls.push(img)
    }
  }

  // Tier 3-4: Scraped image or screenshot — not directly detectable from metadata,
  // but if enrichment completed and we still have no images, preview is missing.
  // Tier 5: Note cards render their own content (always have visual).
  if (card.type === 'note' && (card.content || card.title)) {
    return { _tag: 'HasPreview', url: '__note_content__' }
  }

  // Is the card still being processed?
  if (meta.processing || meta.enrichmentStage === 'scraping' || meta.enrichmentStage === 'analyzing' || meta.enrichmentStage === 'extracting') {
    const stage: string | undefined = meta.enrichmentStage
    return { _tag: 'PreviewLoading', enrichmentStage: stage }
  }

  // Did enrichment fail?
  if (meta.enrichmentError || meta.enrichmentFailedAt) {
    errors.push(meta.enrichmentError ?? 'Enrichment failed')
  }

  // Carousel — pending extraction
  if (meta.isCarousel && (meta.carouselPending || !meta.carouselExtracted)) {
    return { _tag: 'PreviewLoading', enrichmentStage: 'carousel_extracting' }
  }

  // Do we have usable URLs?
  if (urls.length === 0) {
    return errors.length > 0
      ? { _tag: 'PreviewFailed', errors }
      : { _tag: 'NoPreview' }
  }

  return urls.length === 1
    ? { _tag: 'HasPreview', url: urls[0]! }
    : { _tag: 'HasMultiplePreviews', urls }
}

/**
 * Does the card have any kind of visual preview (including loading state)?
 * A card in preview-loading state IS treated as "has visual" because it WILL
 * have one soon — we don't want to flicker it to the bottom.
 */
export function hasPreview(preview: PreviewInfo): boolean {
  return preview._tag === 'HasPreview' || preview._tag === 'HasMultiplePreviews' || preview._tag === 'PreviewLoading'
}

// ---------------------------------------------------------------------------
// Grouping
// ---------------------------------------------------------------------------

/**
 * Partition cards into visual and non-visual groups.
 * Cards without previews auto-sink to a "No preview available" section.
 */
export function partitionByPreview(cards: readonly Card[]): GroupedCards {
  const visual: Card[] = []
  const nonVisual: Card[] = []

  for (const card of cards) {
    const preview = computePreviewInfo(card)
    if (hasPreview(preview)) {
      visual.push(card)
    } else {
      nonVisual.push(card)
    }
  }

  const visualGroup: CardGroup = {
    key: 'visual',
    label: visual.length > 0 ? `Cards · ${visual.length}` : 'Cards',
    hasPreview: true,
    items: visual,
  }

  const nonVisualGroup: CardGroup = {
    key: 'no-preview',
    label: nonVisual.length > 0 ? `No preview · ${nonVisual.length}` : 'No preview',
    hasPreview: false,
    items: nonVisual,
  }

  const groups: CardGroup[] = []
  if (visual.length > 0) groups.push(visualGroup)
  if (nonVisual.length > 0) groups.push(nonVisualGroup)

  return { visualCards: visualGroup, nonVisualCards: nonVisualGroup, groups }
}

/**
 * Sub-group visual cards by type for richer masonry ordering.
 * Returns groups ordered by visual priority (image > video > social > ... > website).
 */
export function groupByType(cards: readonly Card[]): readonly CardGroup[] {
  const TYPE_ORDER: Record<string, number> = {
    image: 0,
    video: 1,
    movie: 2,
    social: 3,
    product: 4,
    book: 5,
    article: 6,
    audio: 7,
    note: 8,
    website: 9,
  }

  const map = new Map<string, Card[]>()
  for (const card of cards) {
    const type = card.type ?? 'website'
    const list = map.get(type) ?? []
    list.push(card)
    map.set(type, list)
  }

  const groups: CardGroup[] = []
  for (const [type, items] of map.entries()) {
    groups.push({
      key: type,
      label: `${type.charAt(0).toUpperCase() + type.slice(1)}s · ${items.length}`,
      hasPreview: type === 'note' ? false : true,
      items,
    })
  }

  groups.sort((a, b) => (TYPE_ORDER[a.key] ?? 99) - (TYPE_ORDER[b.key] ?? 99))
  return groups
}
