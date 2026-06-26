import { useRef } from 'react'
import { Check, X } from 'lucide-react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { useStepFeedback, reset, type StepState } from '@/lib/useStepFeedback'

// Mirrors the Nuxt <StepBadge> visuals: a fixed badge with a step-function
// progress bar, a GSAP spinner while busy, a back.out pulse on done, and an
// elastic shake on error. Driven entirely by the shared step machine singleton.

const LABELS: Record<StepState, string> = {
  idle: '',
  queued: 'Queued…',
  working: 'Working…',
  settling: 'Finishing…',
  done: 'Done',
  error: 'Failed',
}

function shellClass(state: StepState): string {
  switch (state) {
    case 'done':
      return 'bg-emerald-500 text-white border-emerald-400'
    case 'error':
      return 'bg-red-500 text-white border-red-400'
    case 'settling':
      return 'bg-neutral-900 text-emerald-300 border-neutral-700 dark:bg-white dark:text-emerald-600'
    default:
      return 'bg-neutral-900 text-white border-neutral-700 dark:bg-white dark:text-neutral-900 dark:border-neutral-200'
  }
}

export default function StepBadge() {
  const { state, progress, activeSubStep, errorMessage } = useStepFeedback()

  const badgeRef = useRef<HTMLDivElement | null>(null)
  const spinnerRef = useRef<HTMLSpanElement | null>(null)

  const subStepLabel =
    activeSubStep && (state === 'working' || state === 'settling') ? activeSubStep : null
  const label = subStepLabel ?? (state === 'error' && errorMessage ? errorMessage : LABELS[state])

  // GSAP reactions keyed on `state` — spinner loop while busy, pulse on done,
  // shake on error. useGSAP scopes + auto-reverts tweens to the badge element.
  useGSAP(
    () => {
      if ((state === 'queued' || state === 'working') && spinnerRef.current) {
        gsap.to(spinnerRef.current, {
          rotation: 360,
          duration: 0.9,
          ease: 'none',
          repeat: -1,
        })
      }
      if (state === 'done' && badgeRef.current) {
        gsap.fromTo(
          badgeRef.current,
          { scale: 0.9 },
          { scale: 1, duration: 0.25, ease: 'back.out(2)' },
        )
      }
      if (state === 'error' && badgeRef.current) {
        gsap.fromTo(
          badgeRef.current,
          { x: 0 },
          {
            x: 0,
            duration: 0.4,
            ease: 'elastic.out(1,0.4)',
            keyframes: { x: [0, -6, 6, -4, 4, 0] },
          },
        )
      }
    },
    { dependencies: [state], scope: badgeRef },
  )

  if (state === 'idle') return null

  return (
    <div
      ref={badgeRef}
      role="status"
      aria-live="polite"
      className={`fixed bottom-24 left-1/2 z-[60] flex -translate-x-1/2 select-none items-center gap-2.5 rounded-2xl border px-4 py-2.5 text-sm font-medium shadow-xl ${shellClass(
        state,
      )}`}
    >
      {/* Step glyph */}
      <span className="relative flex h-4 w-4 items-center justify-center">
        {state === 'done' ? (
          <Check className="h-4 w-4" />
        ) : state === 'error' ? (
          <X className="h-4 w-4" />
        ) : (
          <span
            ref={spinnerRef}
            className="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent"
          />
        )}
      </span>

      {/* Label */}
      <span>{label}</span>

      {/* Step-function progress bar */}
      {(state === 'working' || state === 'settling') && (
        <div className="relative h-1 w-24 overflow-hidden rounded-full bg-current/15">
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-current"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      )}

      {state === 'error' && (
        <button
          type="button"
          className="ml-1 opacity-70 hover:opacity-100"
          onClick={reset}
          aria-label="Dismiss"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}
