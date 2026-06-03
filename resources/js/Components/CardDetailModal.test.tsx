import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import type { Card } from '@/lib/types'
import CardDetailModal from '@/Components/CardDetailModal'

function makeCard(partial: Partial<Card>): Card {
  return {
    id: 'c1',
    userId: 'u1',
    type: 'website',
    status: 'complete',
    title: 'Test Card',
    content: null,
    url: 'https://example.com',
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

const FOUR = ['https://cdn/0.jpg', 'https://cdn/1.jpg', 'https://cdn/2.jpg', 'https://cdn/3.jpg']

function activeSlideEl() {
  return document.querySelector('img.cursor-zoom-in') as HTMLImageElement | null
}

function activeSlideSrc() {
  return activeSlideEl()?.getAttribute('src')
}

function renderModal(card: Card) {
  return render(<CardDetailModal card={card} isOpen onClose={() => {}} />)
}

describe('CardDetailModal — carousel', () => {
  it('renders one dot per image and starts on the first slide', () => {
    renderModal(makeCard({ metadata: { images: FOUR } }))
    const dots = screen.getAllByRole('button', { name: /Go to (image|video) \d/ })
    expect(dots).toHaveLength(4)
    expect(activeSlideSrc()).toBe(FOUR[0])
  })

  it('next wraps from the last slide to the first', () => {
    renderModal(makeCard({ metadata: { images: FOUR } }))
    fireEvent.click(screen.getByRole('button', { name: 'Go to image 4' })) // jump to last
    expect(activeSlideSrc()).toBe(FOUR[3])
    fireEvent.click(screen.getByRole('button', { name: 'Next image' }))
    expect(activeSlideSrc()).toBe(FOUR[0])
  })

  it('clicking the 4th dot jumps to slide index 3', () => {
    renderModal(makeCard({ metadata: { images: FOUR } }))
    fireEvent.click(screen.getByRole('button', { name: 'Go to image 4' }))
    expect(activeSlideSrc()).toBe(FOUR[3])
  })

  it('suppresses arrow-key navigation while editing the title', () => {
    renderModal(makeCard({ metadata: { images: FOUR } }))
    fireEvent.click(screen.getByRole('button', { name: 'Edit title' }))
    // title input is now focused; arrow belongs to the field
    fireEvent.keyDown(document, { key: 'ArrowRight' })
    expect(activeSlideSrc()).toBe(FOUR[0])
  })

  it('advances on ArrowRight when not editing', () => {
    renderModal(makeCard({ metadata: { images: FOUR } }))
    fireEvent.keyDown(document, { key: 'ArrowRight' })
    expect(activeSlideSrc()).toBe(FOUR[1])
  })

  it('shows no carousel chrome for a single-image card', () => {
    renderModal(makeCard({ imageUrl: 'https://cdn/solo.jpg', metadata: {} }))
    expect(screen.queryByRole('button', { name: 'Next image' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Go to (image|video)/ })).toBeNull()
  })

  it('marks a video slide and tints its dot', () => {
    renderModal(
      makeCard({ metadata: { images: FOUR, mediaTypes: ['image', 'video', 'image', 'image'] } }),
    )
    // slide 0 is not a video
    expect(screen.queryByText('Video (thumbnail)')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Go to video 2' }))
    expect(screen.getByText('Video (thumbnail)')).toBeInTheDocument()
    const videoDot = screen.getByRole('button', { name: 'Go to video 2' })
    expect(videoDot.getAttribute('data-video')).toBe('true')
  })
})

describe('CardDetailModal — lightbox wiring', () => {
  it('opens the lightbox at the active slide and browses', () => {
    renderModal(makeCard({ metadata: { images: FOUR } }))
    fireEvent.click(screen.getByRole('button', { name: 'Go to image 3' })) // index 2
    fireEvent.click(activeSlideEl()!)
    const lightbox = screen.getByRole('dialog', { name: 'Image viewer' })
    expect(lightbox.querySelector('img')?.getAttribute('src')).toBe(FOUR[2])
    // Escape closes the lightbox but leaves the modal open
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Image viewer' })).toBeNull()
    expect(screen.getByText('Test Card')).toBeInTheDocument()
  })
})

describe('CardDetailModal — three-state fields', () => {
  it('processing + empty shows shimmer tags, fetching note, and the stage label', () => {
    renderModal(
      makeCard({
        status: 'processing',
        tags: [],
        content: null,
        metadata: { processing: true, enrichmentStage: 'analyzing' },
      }),
    )
    expect(screen.queryByPlaceholderText('Add tag...')).toBeNull()
    expect(screen.getByText('Fetching description…')).toBeInTheDocument()
    expect(screen.queryByText('No notes yet.')).toBeNull()
    expect(screen.getByText('Analyzing with AI')).toBeInTheDocument()
  })

  it('complete + empty shows the add affordance, "No notes yet.", and no indicator', () => {
    renderModal(makeCard({ status: 'complete', tags: [], metadata: {} }))
    expect(screen.getByPlaceholderText('Add tag...')).toBeInTheDocument()
    expect(screen.getByText('No notes yet.')).toBeInTheDocument()
    expect(screen.queryByText('Analyzing with AI')).toBeNull()
    expect(screen.queryByText('Fetching description…')).toBeNull()
  })

  it('failed + empty falls back to empty affordances with no fetching copy', () => {
    renderModal(
      makeCard({
        status: 'processing',
        tags: [],
        content: null,
        metadata: { processing: true, enrichmentError: 'boom', enrichmentStage: 'analyzing' },
      }),
    )
    expect(screen.getByPlaceholderText('Add tag...')).toBeInTheDocument()
    expect(screen.getByText('No notes yet.')).toBeInTheDocument()
    expect(screen.queryByText('Fetching description…')).toBeNull()
    expect(screen.queryByText('Analyzing with AI')).toBeNull()
  })
})
