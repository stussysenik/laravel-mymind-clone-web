/**
 * Pure, render-free helpers for deriving a card's image carousel.
 *
 * Extracted from the inline logic that used to live in CardDetailModal so the
 * modal and the full-screen lightbox share one ordered, de-duplicated image
 * list and one video-slide predicate. No React, no DOM — unit-testable.
 *
 * See openspec/changes/restore-card-detail-media-and-progress-visibility
 * (design.md D2/D3) for the ordering rule and video detection.
 */
import type { Card, CardMetadata } from '@/lib/types'

/** Reel/short-form URLs whose first frame is a video thumbnail, not a still. */
const REEL_URL_RE = /\/(reels?|shorts)\//i

/**
 * Build the ordered, de-duplicated list of image URLs for a card.
 *
 * Ordering rule (ported from the old Redwood modal):
 * - When `metadata.images` is non-empty, use it; if `imageUrl` is a distinct
 *   non-Supabase/original frame, prepend it in place of the first frame
 *   (the original CDN frame is preferred over a re-hosted thumbnail).
 * - When `metadata.images` is empty, use `[imageUrl]`.
 * - When there is no image at all, the list is empty.
 *
 * Falsy entries are dropped and duplicates removed while preserving order.
 */
export function cardImageList(card: Pick<Card, 'imageUrl' | 'metadata'> | null | undefined): string[] {
  const imageUrl = card?.imageUrl ?? null
  const metaImages = Array.isArray(card?.metadata?.images)
    ? (card!.metadata.images as string[]).filter((u): u is string => typeof u === 'string' && u.length > 0)
    : []

  let list: string[]
  if (metaImages.length > 0) {
    if (imageUrl && metaImages[0] && !metaImages[0].includes('supabase')) {
      list = [imageUrl, ...metaImages.slice(1)]
    } else {
      list = metaImages
    }
  } else {
    list = imageUrl ? [imageUrl] : []
  }

  const seen = new Set<string>()
  const deduped: string[] = []
  for (const url of list) {
    if (url && !seen.has(url)) {
      seen.add(url)
      deduped.push(url)
    }
  }
  return deduped
}

/**
 * Whether the slide at `index` is a video frame.
 *
 * A slide is a video when `metadata.mediaTypes[index] === 'video'` or
 * `metadata.videoPositions` includes `index`. Index 0 additionally counts as a
 * video for reel/short-form URLs (the first frame is a video thumbnail).
 */
export function isVideoSlide(
  metadata: CardMetadata | null | undefined,
  index: number,
  url?: string | null,
): boolean {
  const mediaTypes = metadata?.mediaTypes
  if (Array.isArray(mediaTypes) && mediaTypes[index] === 'video') return true

  const positions = metadata?.videoPositions
  if (Array.isArray(positions) && positions.includes(index)) return true

  if (index === 0 && url && REEL_URL_RE.test(url)) return true

  return false
}
