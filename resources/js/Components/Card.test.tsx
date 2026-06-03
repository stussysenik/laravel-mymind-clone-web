import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { Card as CardType } from '@/lib/types'
import Card from '@/Components/Card'

function makeCard(partial: Partial<CardType>): CardType {
  return {
    id: 'c1',
    userId: 'u1',
    type: 'website',
    status: 'processing',
    title: 'A just-added link',
    content: null,
    url: 'https://www.theodinproject.com',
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

function shimmerBarCount(root: HTMLElement) {
  return root.querySelectorAll('span.bg-gray-100').length
}

describe('Card preview — processing parity', () => {
  it('a processing website card shows the stage badge and a tag shimmer', () => {
    const { container } = render(
      <Card card={makeCard({ metadata: { processing: true, enrichmentStage: 'scraping' } })} />,
    )
    // names the active stage, not a generic spinner
    expect(screen.getByText('Fetching content')).toBeInTheDocument()
    // shows the three-bar tag shimmer
    expect(shimmerBarCount(container)).toBe(3)
  })

  it('a complete website card with no tags shows neither badge nor shimmer', () => {
    const { container } = render(
      <Card card={makeCard({ status: 'complete', tags: [], metadata: {} })} />,
    )
    expect(screen.queryByText('Fetching content')).toBeNull()
    expect(shimmerBarCount(container)).toBe(0)
  })

  it('a processing website card and a processing Instagram card render equivalently', () => {
    const base = { processing: true, enrichmentStage: 'scraping' as const }

    const website = render(
      <Card card={makeCard({ url: 'https://www.theodinproject.com', metadata: { ...base } })} />,
    )
    const instagram = render(
      <Card card={makeCard({ type: 'instagram', url: 'https://www.instagram.com/p/abc/', metadata: { ...base } })} />,
    )

    // both surface the same stage label
    expect(screen.getAllByText('Fetching content')).toHaveLength(2)
    // both render the tag shimmer
    expect(shimmerBarCount(website.container)).toBe(3)
    expect(shimmerBarCount(instagram.container)).toBe(3)
  })
})
