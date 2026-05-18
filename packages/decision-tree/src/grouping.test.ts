// =============================================================================
// Decision Tree — Grouping Tests
// =============================================================================

import { describe, it, expect } from 'vitest'
import { computePreviewInfo, hasPreview, partitionByPreview, groupByType } from './grouping'
import type { Card } from './card'

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

function mkCard(overrides: Partial<Card> = {}): Card {
  return {
    id: 'card-1',
    userId: 'user-1',
    type: 'article',
    title: 'Test Card',
    content: null,
    url: null,
    imageUrl: null,
    metadata: {},
    tags: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    deletedAt: null,
    archivedAt: null,
    ...overrides,
  }
}

// ---------------------------------------------------------------------------
// computePreviewInfo
// ---------------------------------------------------------------------------

describe('computePreviewInfo', () => {
  it('returns HasPreview when imageUrl is set', () => {
    const card = mkCard({ imageUrl: 'https://example.com/img.jpg' })
    const result = computePreviewInfo(card)
    expect(result).toEqual({ _tag: 'HasPreview', url: 'https://example.com/img.jpg' })
  })

  it('returns HasMultiplePreviews when imageUrl and metadata.images are both set', () => {
    const card = mkCard({
      imageUrl: 'https://example.com/img1.jpg',
      metadata: { images: ['https://example.com/img2.jpg'] },
    })
    const result = computePreviewInfo(card)
    expect(result._tag).toBe('HasMultiplePreviews')
  })

  it('returns HasPreview for note cards with content', () => {
    const card = mkCard({
      type: 'note',
      content: 'This is a note',
      imageUrl: null,
    })
    const result = computePreviewInfo(card)
    expect(result).toEqual({ _tag: 'HasPreview', url: '__note_content__' })
  })

  it('returns HasPreview for note cards with title only', () => {
    const card = mkCard({
      type: 'note',
      title: 'Note Title',
      content: null,
      imageUrl: null,
    })
    const result = computePreviewInfo(card)
    expect(result).toEqual({ _tag: 'HasPreview', url: '__note_content__' })
  })

  it('returns PreviewLoading when processing is true', () => {
    const card = mkCard({
      imageUrl: null,
      metadata: { processing: true, enrichmentStage: 'scraping' },
    })
    const result = computePreviewInfo(card)
    expect(result._tag).toBe('PreviewLoading')
    expect((result as { enrichmentStage: string }).enrichmentStage).toBe('scraping')
  })

  it('returns PreviewLoading when enrichmentStage is scraping', () => {
    const card = mkCard({
      imageUrl: null,
      metadata: { enrichmentStage: 'analyzing' },
    })
    const result = computePreviewInfo(card)
    expect(result._tag).toBe('PreviewLoading')
  })

  it('returns PreviewFailed when enrichment has error', () => {
    const card = mkCard({
      imageUrl: null,
      metadata: { enrichmentError: 'Scraping failed' },
    })
    const result = computePreviewInfo(card)
    expect(result._tag).toBe('PreviewFailed')
    expect((result as unknown as { errors: readonly string[] }).errors).toContain('Scraping failed')
  })

  it('returns NoPreview when no image and no enrichment data', () => {
    const card = mkCard({ imageUrl: null, metadata: {} })
    const result = computePreviewInfo(card)
    expect(result).toEqual({ _tag: 'NoPreview' })
  })

  it('detects images from metadata.images even without imageUrl', () => {
    const card = mkCard({
      imageUrl: null,
      metadata: { images: ['https://example.com/from-meta.jpg'] },
    })
    const result = computePreviewInfo(card)
    expect(result._tag).toBe('HasPreview')
    expect((result as { url: string }).url).toBe('https://example.com/from-meta.jpg')
  })

  it('returns PreviewLoading for pending carousel', () => {
    const card = mkCard({
      imageUrl: null,
      metadata: { isCarousel: true, carouselPending: true },
    })
    const result = computePreviewInfo(card)
    expect(result._tag).toBe('PreviewLoading')
  })
})

// ---------------------------------------------------------------------------
// hasPreview
// ---------------------------------------------------------------------------

describe('hasPreview', () => {
  it('returns true for HasPreview', () => {
    expect(hasPreview({ _tag: 'HasPreview', url: 'test' })).toBe(true)
  })

  it('returns true for HasMultiplePreviews', () => {
    expect(hasPreview({ _tag: 'HasMultiplePreviews', urls: ['a', 'b'] })).toBe(true)
  })

  it('returns true for PreviewLoading', () => {
    expect(hasPreview({ _tag: 'PreviewLoading', enrichmentStage: 'scraping' })).toBe(true)
  })

  it('returns false for NoPreview', () => {
    expect(hasPreview({ _tag: 'NoPreview' })).toBe(false)
  })

  it('returns false for PreviewFailed', () => {
    expect(hasPreview({ _tag: 'PreviewFailed', errors: ['test'] })).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// partitionByPreview
// ---------------------------------------------------------------------------

describe('partitionByPreview', () => {
  it('splits cards into visual and non-visual groups', () => {
    const cards: Card[] = [
      mkCard({ id: '1', imageUrl: 'https://example.com/a.jpg' }),
      mkCard({ id: '2', imageUrl: null, metadata: {} }),
      mkCard({ id: '3', imageUrl: 'https://example.com/b.jpg' }),
      mkCard({ id: '4', imageUrl: null, metadata: { enrichmentError: 'fail' } }),
    ]

    const result = partitionByPreview(cards)

    expect(result.visualCards.items).toHaveLength(2)
    expect(result.visualCards.items.map((c) => c.id)).toEqual(['1', '3'])
    expect(result.nonVisualCards.items).toHaveLength(2)
    expect(result.nonVisualCards.items.map((c) => c.id)).toEqual(['2', '4'])
    expect(result.groups).toHaveLength(2)
  })

  it('only has visual group when all cards have previews', () => {
    const cards: Card[] = [
      mkCard({ id: '1', imageUrl: 'https://example.com/a.jpg' }),
      mkCard({ id: '2', imageUrl: 'https://example.com/b.jpg' }),
    ]

    const result = partitionByPreview(cards)

    expect(result.visualCards.items).toHaveLength(2)
    expect(result.nonVisualCards.items).toHaveLength(0)
    expect(result.groups).toHaveLength(1)
  })

  it('only has non-visual group when no cards have previews', () => {
    const cards: Card[] = [
      mkCard({ id: '1', imageUrl: null, metadata: {} }),
      mkCard({ id: '2', imageUrl: null, metadata: { enrichmentError: 'fail' } }),
    ]

    const result = partitionByPreview(cards)

    expect(result.visualCards.items).toHaveLength(0)
    expect(result.nonVisualCards.items).toHaveLength(2)
    expect(result.groups).toHaveLength(1)
    expect(result.groups[0]!.key).toBe('no-preview')
  })

  it('handles empty card list', () => {
    const result = partitionByPreview([])
    expect(result.visualCards.items).toHaveLength(0)
    expect(result.nonVisualCards.items).toHaveLength(0)
    expect(result.groups).toHaveLength(0)
  })

  it('treats processing cards as visual (they will have preview soon)', () => {
    const cards: Card[] = [
      mkCard({
        id: '1',
        imageUrl: null,
        metadata: { processing: true, enrichmentStage: 'analyzing' },
      }),
    ]

    const result = partitionByPreview(cards)
    expect(result.visualCards.items).toHaveLength(1)
    expect(result.nonVisualCards.items).toHaveLength(0)
  })
})

// ---------------------------------------------------------------------------
// groupByType
// ---------------------------------------------------------------------------

describe('groupByType', () => {
  it('groups cards by type', () => {
    const cards: Card[] = [
      mkCard({ id: '1', type: 'image', imageUrl: 'a.jpg' }),
      mkCard({ id: '2', type: 'image', imageUrl: 'b.jpg' }),
      mkCard({ id: '3', type: 'article', imageUrl: 'c.jpg' }),
    ]

    const groups = groupByType(cards)
    expect(groups).toHaveLength(2)
    expect(groups[0]!.key).toBe('image')
    expect(groups[0]!.items).toHaveLength(2)
    expect(groups[1]!.key).toBe('article')
    expect(groups[1]!.items).toHaveLength(1)
  })

  it('orders by visual priority', () => {
    const cards: Card[] = [
      mkCard({ id: '1', type: 'website', imageUrl: 'a.jpg' }),
      mkCard({ id: '2', type: 'image', imageUrl: 'b.jpg' }),
      mkCard({ id: '3', type: 'video', imageUrl: 'c.jpg' }),
    ]

    const groups = groupByType(cards)
    expect(groups[0]!.key).toBe('image')
    expect(groups[1]!.key).toBe('video')
    expect(groups[2]!.key).toBe('website')
  })
})
