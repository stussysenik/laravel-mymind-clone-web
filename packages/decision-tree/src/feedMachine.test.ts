// @ts-nocheck — test file uses `as any` to provide mock actors; runtime behavior verified by vitest
// =============================================================================
// Decision Tree — Feed Machine Tests (actor-driven)
// =============================================================================

/* eslint-disable @typescript-eslint/no-explicit-any */

import { describe, it, expect } from 'vitest'
import { createActor, fromPromise } from 'xstate'
import { feedMachine } from './feedMachine'
import { partitionByPreview } from './grouping'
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
    imageUrl: 'https://example.com/img.jpg',
    metadata: {},
    tags: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    deletedAt: null,
    archivedAt: null,
    ...overrides,
  }
}

function mkCards(count: number): readonly Card[] {
  return Array.from({ length: count }, (_, i) =>
    mkCard({ id: `card-${i + 1}`, title: `Card ${i + 1}` }),
  )
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function createTestActor(fetchCardsImpl: (input: { page: number; pageSize: number; mode: string }) => Promise<{ cards: readonly Card[]; total: number; page: number; pageSize: number }>) {
  return createActor(
    feedMachine.provide({
      actors: {
        fetchCards: fromPromise(fetchCardsImpl),
      },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    }) as any,
  )
}

// ---------------------------------------------------------------------------
// State transitions
// ---------------------------------------------------------------------------

describe('feedMachine — state transitions', () => {
  it('starts in idle state', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const actor = createActor(feedMachine as any)
    actor.start()
    expect(actor.getSnapshot().value).toBe('idle')
  })

  it('transitions idle -> loading -> checking -> success via invoked actor', async () => {
    const cards = mkCards(3)

    const actor = createTestActor(async () => ({
      cards,
      total: 3,
      page: 1,
      pageSize: 24,
    }))
    actor.start()
    actor.send({ type: 'FETCH_CARDS', mode: 'DEFAULT' })

    // Wait for the invoked actor to complete
    await new Promise((resolve) => setTimeout(resolve, 10))

    const snapshot = actor.getSnapshot()
    expect(snapshot.matches('success')).toBe(true)
    expect(snapshot.context.cards).toHaveLength(3)
  })

  it('transitions to failure when fetchCard actor fails', async () => {
    const actor = createTestActor(async () => {
      throw new Error('Network error')
    })
    actor.start()
    actor.send({ type: 'FETCH_CARDS', mode: 'DEFAULT' })

    await new Promise((resolve) => setTimeout(resolve, 10))

    const snapshot = actor.getSnapshot()
    expect(snapshot.value).toBe('failure')
  })

  it('transitions to empty when fetchCard returns no cards', async () => {
    const actor = createTestActor(async () => ({
      cards: [] as readonly Card[],
      total: 0,
      page: 1,
      pageSize: 24,
    }))
    actor.start()
    actor.send({ type: 'FETCH_CARDS', mode: 'DEFAULT' })

    await new Promise((resolve) => setTimeout(resolve, 10))

    expect(actor.getSnapshot().value).toBe('empty')
  })

  it('retries from failure', async () => {
    let callCount = 0
    const actor = createTestActor(async () => {
      callCount++
      if (callCount === 1) throw new Error('Network error')
      return { cards: mkCards(2), total: 2, page: 1, pageSize: 24 }
    })
    actor.start()
    actor.send({ type: 'FETCH_CARDS', mode: 'DEFAULT' })
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(actor.getSnapshot().matches('failure')).toBe(true)

    actor.send({ type: 'RETRY' })
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(actor.getSnapshot().matches('success')).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// Card operations (from success state)
// ---------------------------------------------------------------------------

describe('feedMachine — card operations', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async function enterSuccess(): Promise<any> {
    const cards = mkCards(3)
    const actor = createTestActor(async () => ({
      cards,
      total: 3,
      page: 1,
      pageSize: 24,
    }))
    actor.start()
    actor.send({ type: 'FETCH_CARDS', mode: 'DEFAULT' })
    await new Promise((resolve) => setTimeout(resolve, 10))
    return actor
  }

  it('adds a card on CARD_SAVED', async () => {
    const actor = await enterSuccess()

    const newCard = mkCard({ id: 'new-card', title: 'New Card' })
    actor.send({ type: 'CARD_SAVED', card: newCard })

    const snapshot = actor.getSnapshot()
    expect(snapshot.context.cards).toHaveLength(4)
    expect(snapshot.context.cards[0]!.id).toBe('new-card')
  })

  it('removes a card on CARD_DELETED', async () => {
    const actor = await enterSuccess()

    actor.send({ type: 'CARD_DELETED', cardId: 'card-2' })

    const snapshot = actor.getSnapshot()
    expect(snapshot.context.cards).toHaveLength(2)
    expect(snapshot.context.cards.map((c) => c.id)).not.toContain('card-2')
  })

  it('updates a card on CARD_UPDATED', async () => {
    const actor = await enterSuccess()

    const cards = actor.getSnapshot().context.cards
    const updated = { ...cards[0]!, title: 'Updated Title' }
    actor.send({ type: 'CARD_UPDATED', card: updated })

    expect(actor.getSnapshot().context.cards[0]!.title).toBe('Updated Title')
  })

  it('handles REALTIME_UPDATE for partial updates', async () => {
    const actor = await enterSuccess()

    actor.send({
      type: 'REALTIME_UPDATE',
      partial: { id: 'card-1', title: 'Realtime Update' },
    })

    expect(actor.getSnapshot().context.cards[0]!.title).toBe('Realtime Update')
  })
})

// ---------------------------------------------------------------------------
// Modal state
// ---------------------------------------------------------------------------

describe('feedMachine — card modal', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async function enterSuccess(): Promise<any> {
    const cards = mkCards(3)
    const actor = createTestActor(async () => ({
      cards,
      total: 3,
      page: 1,
      pageSize: 24,
    }))
    actor.start()
    actor.send({ type: 'FETCH_CARDS', mode: 'DEFAULT' })
    await new Promise((resolve) => setTimeout(resolve, 10))
    return actor
  }

  it('opens and closes a card modal', async () => {
    const actor = await enterSuccess()

    actor.send({ type: 'OPEN_CARD', cardId: 'card-1' })
    expect(actor.getSnapshot().context.activeCardId).toBe('card-1')

    actor.send({ type: 'CLOSE_CARD' })
    expect(actor.getSnapshot().context.activeCardId).toBeNull()
  })

  it('switches between cards while modal is open', async () => {
    const actor = await enterSuccess()

    actor.send({ type: 'OPEN_CARD', cardId: 'card-1' })
    actor.send({ type: 'OPEN_CARD', cardId: 'card-2' })

    expect(actor.getSnapshot().context.activeCardId).toBe('card-2')
  })
})

// ---------------------------------------------------------------------------
// Grouping
// ---------------------------------------------------------------------------

describe('feedMachine — grouping derivation', () => {
  it('recomputes grouping after card saved', async () => {
    const cards = mkCards(2)
    const actor = createTestActor(async () => ({
      cards,
      total: 2,
      page: 1,
      pageSize: 24,
    }))
    actor.start()
    actor.send({ type: 'FETCH_CARDS', mode: 'DEFAULT' })
    await new Promise((resolve) => setTimeout(resolve, 10))

    const newCard = mkCard({
      id: 'no-preview-card',
      imageUrl: null,
      metadata: {},
    })
    actor.send({ type: 'CARD_SAVED', card: newCard })

    const snapshot = actor.getSnapshot()
    expect(snapshot.context.grouping).not.toBeNull()
    expect(snapshot.context.grouping!.nonVisualCards.items).toHaveLength(1)
    expect(snapshot.context.grouping!.visualCards.items).toHaveLength(2)
  })
})

// ---------------------------------------------------------------------------
// Pagination
// ---------------------------------------------------------------------------

describe('feedMachine — pagination', () => {
  it('sets pagination correctly', async () => {
    const actor = createTestActor(async () => ({
      cards: mkCards(24),
      total: 100,
      page: 1,
      pageSize: 24,
    }))
    actor.start()
    actor.send({ type: 'FETCH_CARDS', mode: 'DEFAULT' })
    await new Promise((resolve) => setTimeout(resolve, 10))

    expect(actor.getSnapshot().context.pagination.hasMore).toBe(true)
    expect(actor.getSnapshot().context.pagination.total).toBe(100)
  })

  it('sets hasMore false on last page', async () => {
    const actor = createTestActor(async () => ({
      cards: mkCards(4),
      total: 4,
      page: 1,
      pageSize: 24,
    }))
    actor.start()
    actor.send({ type: 'FETCH_CARDS', mode: 'DEFAULT' })
    await new Promise((resolve) => setTimeout(resolve, 10))

    expect(actor.getSnapshot().context.pagination.hasMore).toBe(false)
  })
})
