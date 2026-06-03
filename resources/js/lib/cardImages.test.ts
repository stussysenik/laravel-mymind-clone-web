import { describe, it, expect } from 'vitest'
import type { Card, CardMetadata } from '@/lib/types'
import { cardImageList, isVideoSlide } from '@/lib/cardImages'

function makeCard(partial: Partial<Card>): Card {
  return {
    id: 'c1',
    userId: 'u1',
    type: 'website',
    title: null,
    content: null,
    url: null,
    imageUrl: null,
    metadata: {},
    tags: [],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    deletedAt: null,
    archivedAt: null,
    ...partial,
  }
}

describe('cardImageList', () => {
  it('returns every frame of a multi-image carousel in order', () => {
    const card = makeCard({
      imageUrl: 'https://cdn.example.com/a.jpg',
      metadata: { images: ['https://cdn.example.com/a.jpg', 'https://cdn.example.com/b.jpg', 'https://cdn.example.com/c.jpg', 'https://cdn.example.com/d.jpg'] },
    })
    expect(cardImageList(card)).toEqual([
      'https://cdn.example.com/a.jpg',
      'https://cdn.example.com/b.jpg',
      'https://cdn.example.com/c.jpg',
      'https://cdn.example.com/d.jpg',
    ])
  })

  it('prepends a distinct original imageUrl over a non-supabase first frame', () => {
    const card = makeCard({
      imageUrl: 'https://original.cdn/first.jpg',
      metadata: { images: ['https://thumb.cdn/0.jpg', 'https://thumb.cdn/1.jpg'] },
    })
    // first frame (0.jpg) is replaced by the original imageUrl
    expect(cardImageList(card)).toEqual([
      'https://original.cdn/first.jpg',
      'https://thumb.cdn/1.jpg',
    ])
  })

  it('keeps metadata.images as-is when the first frame is a supabase URL', () => {
    const card = makeCard({
      imageUrl: 'https://original.cdn/first.jpg',
      metadata: { images: ['https://xyz.supabase.co/0.jpg', 'https://xyz.supabase.co/1.jpg'] },
    })
    expect(cardImageList(card)).toEqual([
      'https://xyz.supabase.co/0.jpg',
      'https://xyz.supabase.co/1.jpg',
    ])
  })

  it('falls back to [imageUrl] when metadata.images is empty', () => {
    const card = makeCard({ imageUrl: 'https://cdn.example.com/solo.jpg', metadata: { images: [] } })
    expect(cardImageList(card)).toEqual(['https://cdn.example.com/solo.jpg'])
  })

  it('returns [] when there is no image at all', () => {
    expect(cardImageList(makeCard({ imageUrl: null, metadata: {} }))).toEqual([])
    expect(cardImageList(null)).toEqual([])
  })

  it('de-duplicates while preserving order and drops falsy entries', () => {
    const card = makeCard({
      imageUrl: 'https://xyz.supabase.co/dup.jpg',
      metadata: { images: ['https://xyz.supabase.co/dup.jpg', '', 'https://cdn/b.jpg', 'https://cdn/b.jpg'] as string[] },
    })
    expect(cardImageList(card)).toEqual(['https://xyz.supabase.co/dup.jpg', 'https://cdn/b.jpg'])
  })
})

describe('isVideoSlide', () => {
  it('detects a video via mediaTypes', () => {
    const meta: CardMetadata = { mediaTypes: ['image', 'video', 'image'] }
    expect(isVideoSlide(meta, 0)).toBe(false)
    expect(isVideoSlide(meta, 1)).toBe(true)
    expect(isVideoSlide(meta, 2)).toBe(false)
  })

  it('detects a video via videoPositions', () => {
    const meta: CardMetadata = { videoPositions: [2, 4] }
    expect(isVideoSlide(meta, 2)).toBe(true)
    expect(isVideoSlide(meta, 4)).toBe(true)
    expect(isVideoSlide(meta, 1)).toBe(false)
  })

  it('treats index 0 as video for reel URLs', () => {
    expect(isVideoSlide({}, 0, 'https://www.instagram.com/reel/abc123/')).toBe(true)
    expect(isVideoSlide({}, 1, 'https://www.instagram.com/reel/abc123/')).toBe(false)
    expect(isVideoSlide({}, 0, 'https://www.instagram.com/p/abc123/')).toBe(false)
  })

  it('returns false when there are no video signals', () => {
    expect(isVideoSlide({}, 0)).toBe(false)
    expect(isVideoSlide(null, 0)).toBe(false)
    expect(isVideoSlide(undefined, 3)).toBe(false)
  })
})
