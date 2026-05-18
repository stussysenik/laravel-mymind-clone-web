/**
 * GraphDimensionToggle — Design-system enforcement tests
 *
 * Touch-target spec: every interactive element must be ≥ 44 × 44 px (WCAG 2.5.5
 * and Apple HIG). This file verifies that inline styles encode the correct
 * minWidth / minHeight values so the constraint can never silently regress.
 */

import userEvent from '@testing-library/user-event'

import { render, screen } from '@redwoodjs/testing/web'

import { GraphDimensionToggle } from './GraphDimensionToggle'

const noop = jest.fn()

describe('GraphDimensionToggle — touch-target enforcement (≥ 44 px)', () => {
  it('every radio button has minWidth ≥ 44 and minHeight ≥ 44', () => {
    render(<GraphDimensionToggle value="2d" onChange={noop} />)
    const buttons = screen.getAllByRole('radio')
    expect(buttons).toHaveLength(2)

    buttons.forEach((btn) => {
      const el = btn as HTMLButtonElement
      // Inline styles are the source of truth here — Tailwind purge can't
      // remove inline style values, so they are a reliable regression guard.
      expect(Number(el.style.minWidth)).toBeGreaterThanOrEqual(44)
      expect(Number(el.style.minHeight)).toBeGreaterThanOrEqual(44)
    })
  })

  it('3D button has minWidth ≥ 44 and minHeight ≥ 44', () => {
    render(<GraphDimensionToggle value="3d" onChange={noop} />)
    const buttons = screen.getAllByRole('radio')
    buttons.forEach((btn) => {
      const el = btn as HTMLButtonElement
      expect(Number(el.style.minWidth)).toBeGreaterThanOrEqual(44)
      expect(Number(el.style.minHeight)).toBeGreaterThanOrEqual(44)
    })
  })
})

describe('GraphDimensionToggle — colour tokens', () => {
  it('uses CSS variables for active colour, not hardcoded hex', () => {
    render(<GraphDimensionToggle value="2d" onChange={noop} />)
    const [btn2d] = screen.getAllByRole('radio')
    const el = btn2d as HTMLButtonElement
    expect(el.style.color).toBe('var(--foreground)')
    expect(el.style.color).not.toMatch(/^#/)
  })

  it('inactive button uses var(--foreground-muted)', () => {
    render(<GraphDimensionToggle value="2d" onChange={noop} />)
    const [, btn3d] = screen.getAllByRole('radio')
    const el = btn3d as HTMLButtonElement
    expect(el.style.color).toBe('var(--foreground-muted)')
  })

  it('container uses var(--surface-floating) background', () => {
    const { container } = render(<GraphDimensionToggle value="2d" onChange={noop} />)
    const group = container.firstChild as HTMLElement
    expect(group.style.backgroundColor).toBe('var(--surface-floating)')
  })
})

describe('GraphDimensionToggle — ARIA semantics', () => {
  it('wraps buttons in a radiogroup with a descriptive label', () => {
    render(<GraphDimensionToggle value="2d" onChange={noop} />)
    expect(screen.getByRole('radiogroup', { name: /graph dimensionality/i })).toBeInTheDocument()
  })

  it('marks the active option as aria-checked=true, inactive as false', () => {
    render(<GraphDimensionToggle value="3d" onChange={noop} />)
    const [btn2d, btn3d] = screen.getAllByRole('radio')
    expect(btn2d).toHaveAttribute('aria-checked', 'false')
    expect(btn3d).toHaveAttribute('aria-checked', 'true')
  })
})

describe('GraphDimensionToggle — interaction', () => {
  // The component sets a 200 ms timeout after each click to prevent
  // double-mount flicker. Use fake timers so tests don't hang.
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('calls onChange with the other dimension when clicked', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
    const onChange = jest.fn()
    render(<GraphDimensionToggle value="2d" onChange={onChange} />)
    await user.click(screen.getByRole('radio', { name: '3D' }))
    expect(onChange).toHaveBeenCalledWith('3d')
  })

  it('does not call onChange when the active option is clicked again', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
    const onChange = jest.fn()
    render(<GraphDimensionToggle value="2d" onChange={onChange} />)
    await user.click(screen.getByRole('radio', { name: '2D' }))
    expect(onChange).not.toHaveBeenCalled()
  })

  it('does not call onChange when disabled', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
    const onChange = jest.fn()
    render(<GraphDimensionToggle value="2d" onChange={onChange} disabled />)
    await user.click(screen.getByRole('radio', { name: '3D' }))
    expect(onChange).not.toHaveBeenCalled()
  })
})
