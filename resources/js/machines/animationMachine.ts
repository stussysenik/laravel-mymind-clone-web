/**
 * animationMachine — Owns every animated state transition in the app.
 *
 * Nothing animates without going through this machine.
 * Components fire SHOW/HIDE — the machine decides the intermediate
 * states (revealing, concealing) and when the animation is complete.
 *
 * This prevents the classic React bug: "I set opacity:0, forgot to
 * wait for transition, then unmounted immediately."
 *
 * States
 * ──────
 *  hidden → revealing → visible → concealing → hidden
 */

import { setup, assign } from 'xstate'

// ---------------------------------------------------------------------------
// TYPES
// ---------------------------------------------------------------------------

export type AnimationVariant =
  | 'fade'
  | 'slideUp'
  | 'slideRight'
  | 'scale'
  | 'crossFade'

export interface AnimationMachineContext {
  variant:       AnimationVariant
  durationMs:    number
  /** Optional label used by loading overlays */
  currentLabel:  string
  nextLabel:     string
}

export type AnimationMachineEvent =
  | { type: 'SHOW'; label?: string }
  | { type: 'HIDE' }
  | { type: 'SET_LABEL'; label: string }
  | { type: 'TRANSITION_DONE' }

// ---------------------------------------------------------------------------
// MACHINE
// ---------------------------------------------------------------------------

export const createAnimationMachine = (
  variant:    AnimationVariant = 'fade',
  durationMs: number           = 320,
) =>
  setup({
    types: {
      context: {} as AnimationMachineContext,
      events:  {} as AnimationMachineEvent,
    },
    delays: {
      ANIM_DURATION: durationMs,
    },
  }).createMachine({
    id:      `animation_${variant}`,
    initial: 'hidden',
    context: {
      variant,
      durationMs,
      currentLabel: '',
      nextLabel:    '',
    },

    states: {
      hidden: {
        on: {
          SHOW: {
            target:  'revealing',
            actions: assign({
              currentLabel: ({ event }) => event.label ?? '',
            }),
          },
        },
      },

      revealing: {
        after: {
          ANIM_DURATION: 'visible',
        },
        on: {
          HIDE:           'hidden',
          TRANSITION_DONE:'visible',
        },
      },

      visible: {
        on: {
          HIDE:      'concealing',
          SET_LABEL: {
            target:  'transitioning',
            actions: assign({
              nextLabel: ({ event }) => event.label,
            }),
          },
        },
      },

      /** Cross-fade between two labels without fully hiding. */
      transitioning: {
        after: {
          ANIM_DURATION: {
            target:  'visible',
            actions: assign({
              currentLabel: ({ context }) => context.nextLabel,
              nextLabel:    '',
            }),
          },
        },
      },

      concealing: {
        after: {
          ANIM_DURATION: 'hidden',
        },
        on: {
          SHOW:           'revealing',
          TRANSITION_DONE:'hidden',
        },
      },
    },
  })

/** Pre-built instance for the graph canvas reveal */
export const graphCanvasAnimMachine   = createAnimationMachine('crossFade', 320)
/** Pre-built instance for the detail panel slide-in */
export const detailPanelAnimMachine   = createAnimationMachine('slideRight', 280)
/** Pre-built instance for modal overlays */
export const modalOverlayAnimMachine  = createAnimationMachine('fade', 200)
/** Pre-built instance for the loading stage overlay */
export const loadingOverlayAnimMachine = createAnimationMachine('fade', 240)
