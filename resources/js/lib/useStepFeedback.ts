import { gsap } from 'gsap'
import { create } from 'zustand'

/**
 * Shared UX step-feedback contract (see mymind-showcase/docs/ux-step-contract.md).
 * Every mutating action runs through: idle → queued → working → settling → done
 * (or → error). GSAP eases the progress bar between steps so the feel is identical
 * across the Nuxt / Next.js / Laravel variants.
 *
 * This is a module-level Zustand singleton: one global `<StepBadge>` reflects
 * every action in the app, mirroring the Nuxt `useState` shared instance.
 */

export type StepState = 'idle' | 'queued' | 'working' | 'settling' | 'done' | 'error'

export interface StepSubStep {
  key: string
  label: string
}

export interface RunOptions {
  /** Ordered sub-steps surfaced during `working` (e.g. enrichment stages). */
  subSteps?: StepSubStep[]
  /** Called synchronously before the async work — apply optimistic UI here. */
  optimistic?: () => void
  /** Roll back optimistic UI on error. */
  rollback?: () => void
}

const DONE_HOLD_MS = 1200
const SETTLE_MS = 350

interface StepStore {
  state: StepState
  progress: number
  subSteps: StepSubStep[]
  activeSubStep: string | null
  errorMessage: string | null
}

const useStepStore = create<StepStore>(() => ({
  state: 'idle',
  progress: 0,
  subSteps: [],
  activeSubStep: null,
  errorMessage: null,
}))

let doneTimer: ReturnType<typeof setTimeout> | null = null
// A small object GSAP can tween; onUpdate pushes the eased value into the store
// so the progress bar advances as a discrete/eased step function, not a CSS loop.
const progressProxy = { value: 0 }
let progressTween: gsap.core.Tween | null = null

function setProgress(value: number) {
  useStepStore.setState({ progress: value })
}

function tweenProgress(target: number, duration: number, ease: string) {
  progressTween?.kill()
  progressProxy.value = useStepStore.getState().progress
  progressTween = gsap.to(progressProxy, {
    value: target,
    duration,
    ease,
    onUpdate: () => setProgress(progressProxy.value),
  })
}

export function reset() {
  if (doneTimer) {
    clearTimeout(doneTimer)
    doneTimer = null
  }
  progressTween?.kill()
  progressProxy.value = 0
  useStepStore.setState({
    state: 'idle',
    progress: 0,
    subSteps: [],
    activeSubStep: null,
    errorMessage: null,
  })
}

/** Advance to a named sub-step (discrete GSAP step, not a smooth indeterminate bar). */
export function advanceSubStep(key: string) {
  const { subSteps } = useStepStore.getState()
  useStepStore.setState({ activeSubStep: key })
  const idx = subSteps.findIndex((s) => s.key === key)
  if (idx >= 0 && subSteps.length > 0) {
    tweenProgress((idx + 1) / subSteps.length, 0.3, 'power2.out')
  }
}

export async function run<T>(
  asyncFn: () => Promise<T>,
  opts: RunOptions = {},
): Promise<T | null> {
  if (doneTimer) {
    clearTimeout(doneTimer)
    doneTimer = null
  }
  progressTween?.kill()
  progressProxy.value = 0

  // queued (≤100ms perceptual) — apply optimistic UI synchronously.
  useStepStore.setState({
    state: 'queued',
    progress: 0,
    errorMessage: null,
    subSteps: opts.subSteps ?? [],
    activeSubStep: opts.subSteps?.[0]?.key ?? null,
  })
  opts.optimistic?.()
  // Let the queued frame paint before flipping to working.
  await new Promise((r) => requestAnimationFrame(() => r(null)))

  // working — real backend call in flight.
  useStepStore.setState({ state: 'working' })
  try {
    const result = await asyncFn()

    // settling — GSAP ease-out toward success.
    useStepStore.setState({ state: 'settling' })
    tweenProgress(1, SETTLE_MS / 1000, 'power3.out')
    await new Promise((r) => setTimeout(r, SETTLE_MS))

    // done → auto idle after hold.
    useStepStore.setState({ state: 'done' })
    doneTimer = setTimeout(reset, DONE_HOLD_MS)
    return result
  } catch (e: unknown) {
    opts.rollback?.()
    useStepStore.setState({
      state: 'error',
      errorMessage: e instanceof Error ? e.message : 'Something went wrong',
    })
    return null
  }
}

/**
 * React hook — subscribes to the shared step machine and exposes the same
 * `run(asyncFn, opts)` signature as the other variants.
 */
export function useStepFeedback() {
  const state = useStepStore((s) => s.state)
  const progress = useStepStore((s) => s.progress)
  const subSteps = useStepStore((s) => s.subSteps)
  const activeSubStep = useStepStore((s) => s.activeSubStep)
  const errorMessage = useStepStore((s) => s.errorMessage)

  return {
    state,
    progress,
    subSteps,
    activeSubStep,
    errorMessage,
    run,
    advanceSubStep,
    reset,
  }
}
