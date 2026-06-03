/**
 * enrichmentMachine — Manages the AI enrichment pipeline lifecycle.
 *
 * Every card that enters the system goes through:
 *   pending → scraping → classifying → embedding → complete
 *
 * Each stage can fail independently; the machine handles retry and fallback.
 * Components observe this machine to render enrichment progress in the UI.
 *
 * States
 * ──────
 * idle
 *   ↓ SAVE_CARD
 * pending → scraping → classifying → embedding → complete
 *                ↘    ↘     ↘        ↘      ↘
 *             [stage]_retry → back to stage
 *                   ↘    ↘
 *             [stage]_failed → fallback → complete (degraded)
 */

import { setup, assign } from 'xstate'

export type EnrichmentStage =
  | 'idle'
  | 'pending'
  | 'scraping'
  | 'classifying'
  | 'embedding'
  | 'complete'
  | 'failed'

export interface EnrichmentContext {
  cardId: string | null
  stage: EnrichmentStage
  stageProgress: number
  error: string | null
  retryCount: number
  degradationFlags: {
    scrapeFailed: boolean
    classifyFailed: boolean
    embedFailed: boolean
  }
}

export type EnrichmentEvent =
  | { type: 'SAVE_CARD'; cardId: string }
  | { type: 'SCRAPE_START' }
  | { type: 'SCRAPE_DONE' }
  | { type: 'SCRAPE_FAILED' }
  | { type: 'CLASSIFY_START' }
  | { type: 'CLASSIFY_DONE' }
  | { type: 'CLASSIFY_FAILED' }
  | { type: 'EMBED_START' }
  | { type: 'EMBED_DONE' }
  | { type: 'EMBED_FAILED' }
  | { type: 'COMPLETE' }
  | { type: 'RETRY' }
  | { type: 'RESET' }

const initialDegradation = {
  scrapeFailed: false,
  classifyFailed: false,
  embedFailed: false,
}

export const enrichmentMachine = setup({
  types: {
    context: {} as EnrichmentContext,
    events: {} as EnrichmentEvent,
  },

  actions: {
    setCardId: assign({
      cardId: ({ event }) => (event.type === 'SAVE_CARD' ? event.cardId : null),
    }),
    setStage: assign({
      stage: ({ event }) => {
        switch (event.type) {
          case 'SAVE_CARD': return 'pending'
          case 'SCRAPE_START': return 'scraping'
          case 'CLASSIFY_START': return 'classifying'
          case 'EMBED_START': return 'embedding'
          case 'COMPLETE': return 'complete'
          case 'SCRAPE_FAILED':
          case 'CLASSIFY_FAILED':
          case 'EMBED_FAILED': return 'failed'
          default: return 'idle' as EnrichmentStage
        }
      },
    }),
    setStageProgress: assign({
      stageProgress: ({ event }) => {
        switch (event.type) {
          case 'SCRAPE_START': return 0.15
          case 'SCRAPE_DONE': return 0.30
          case 'CLASSIFY_START': return 0.35
          case 'CLASSIFY_DONE': return 0.55
          case 'EMBED_START': return 0.60
          case 'EMBED_DONE': return 0.85
          case 'COMPLETE': return 1.0
          default: return 0
        }
      },
    }),
    flagDegradation: assign({
      degradationFlags: ({ context, event }) => ({
        ...context.degradationFlags,
        scrapeFailed: event.type === 'SCRAPE_FAILED' ? true : context.degradationFlags.scrapeFailed,
        classifyFailed: event.type === 'CLASSIFY_FAILED' ? true : context.degradationFlags.classifyFailed,
        embedFailed: event.type === 'EMBED_FAILED' ? true : context.degradationFlags.embedFailed,
      }),
    }),
    setError: assign({
      error: ({ event }) => {
        if ('error' in event && typeof event.error === 'string') return event.error
        switch (event.type) {
          case 'SCRAPE_FAILED': return 'Scraping failed'
          case 'CLASSIFY_FAILED': return 'Classification failed'
          case 'EMBED_FAILED': return 'Embedding generation failed'
          default: return null
        }
      },
    }),
    incrementRetry: assign({
      retryCount: ({ context }) => context.retryCount + 1,
    }),
    reset: assign({
      cardId: null,
      stage: 'idle' as EnrichmentStage,
      stageProgress: 0,
      error: null,
      retryCount: 0,
      degradationFlags: initialDegradation,
    }),
  },
}).createMachine({
  id: 'enrichment',
  initial: 'idle',
  context: {
    cardId: null,
    stage: 'idle',
    stageProgress: 0,
    error: null,
    retryCount: 0,
    degradationFlags: initialDegradation,
  },

  states: {
    idle: {
      on: {
        SAVE_CARD: {
          target: 'pending',
          actions: ['setCardId', 'setStage', 'reset'],
        },
      },
      entry: ['reset'],
    },

    pending: {
      on: {
        SCRAPE_START: { target: 'scraping', actions: ['setStage', 'setStageProgress'] },
        SCRAPE_FAILED: {
          target: 'pending',
          actions: ['flagDegradation', 'setError'],
          guard: ({ context }) => context.retryCount < 2,
        },
        SCRAPE_FAILED_NORETRY: {
          target: 'pending',
          actions: ['flagDegradation', 'setError'],
        },
      },
    },

    scraping: {
      on: {
        SCRAPE_DONE: {
          target: 'classifying',
          actions: ['setStage', 'setStageProgress'],
        },
        SCRAPE_FAILED: {
          target: 'scraping_retry',
          actions: ['flagDegradation', 'setError', 'setStage'],
        },
      },
    },

    scraping_retry: {
      entry: ['incrementRetry'],
      always: [
        {
          target: 'scraping',
          guard: ({ context }) => context.retryCount < 3,
        },
        {
          target: 'degraded',
          actions: assign({
            stage: 'scraping' as EnrichmentStage,
          }),
        },
      ],
    },

    classifying: {
      on: {
        CLASSIFY_DONE: {
          target: 'embedding',
          actions: ['setStage', 'setStageProgress'],
        },
        CLASSIFY_FAILED: {
          target: 'classifying_retry',
          actions: ['flagDegradation', 'setError', 'setStage'],
        },
      },
    },

    classifying_retry: {
      entry: ['incrementRetry'],
      always: [
        {
          target: 'classifying',
          guard: ({ context }) => context.retryCount < 3,
        },
        {
          target: 'degraded',
          actions: assign({
            stage: 'classifying' as EnrichmentStage,
          }),
        },
      ],
    },

    embedding: {
      on: {
        EMBED_DONE: {
          target: 'complete',
          actions: ['setStage', 'setStageProgress'],
        },
        EMBED_FAILED: {
          target: 'embedding_retry',
          actions: ['flagDegradation', 'setError', 'setStage'],
        },
      },
    },

    embedding_retry: {
      entry: ['incrementRetry'],
      always: [
        {
          target: 'embedding',
          guard: ({ context }) => context.retryCount < 3,
        },
        {
          target: 'degraded',
          actions: assign({
            stage: 'embedding' as EnrichmentStage,
          }),
        },
      ],
    },

    degraded: {
      on: {
        COMPLETE: { target: 'complete', actions: ['setStage', 'setStageProgress'] },
      },
      after: {
        500: { target: 'complete', actions: ['setStage', 'setStageProgress'] },
      },
    },

    complete: {
      after: {
        3000: { target: 'idle', actions: 'reset' },
      },
      on: {
        RESET: { target: 'idle', actions: 'reset' },
        SAVE_CARD: {
          target: 'pending',
          actions: ['setCardId', 'setStage', 'reset'],
        },
      },
    },

    failed: {
      on: {
        RETRY: { target: 'pending', actions: 'incrementRetry' },
        RESET: { target: 'idle', actions: 'reset' },
      },
    },
  },
})
