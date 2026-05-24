import React, { useRef, useEffect } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import gsap from 'gsap'

const buttonVariants = cva(
  'inline-flex items-center justify-center border-none cursor-pointer transition-none',
  {
    variants: {
      intent: {
        primary: 'bg-blue white', // Tachyons classes
        secondary: 'bg-gray white',
        outline: 'ba b--blue blue bg-transparent',
      },
      size: {
        small: 'pa2 f6',
        medium: 'pa3 f5',
        large: 'pa4 f4',
      },
    },
    defaultVariants: {
      intent: 'primary',
      size: 'medium',
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, intent, size, ...props }, ref) => {
    const internalRef = useRef<HTMLButtonElement>(null)
    const buttonRef = (ref as any) || internalRef

    // GSAP interaction
    useEffect(() => {
      const el = buttonRef.current
      if (!el) return

      const onEnter = () => gsap.to(el, { scale: 1.05, duration: 0.2, ease: 'power2.out' })
      const onLeave = () => gsap.to(el, { scale: 1, duration: 0.2, ease: 'power2.out' })
      const onDown = () => gsap.to(el, { scale: 0.95, duration: 0.1, ease: 'power2.out' })
      const onUp = () => gsap.to(el, { scale: 1.05, duration: 0.1, ease: 'power2.out' })

      el.addEventListener('mouseenter', onEnter)
      el.addEventListener('mouseleave', onLeave)
      el.addEventListener('mousedown', onDown)
      el.addEventListener('mouseup', onUp)

      return () => {
        el.removeEventListener('mouseenter', onEnter)
        el.removeEventListener('mouseleave', onLeave)
        el.removeEventListener('mousedown', onDown)
        el.removeEventListener('mouseup', onUp)
      }
    }, [buttonRef])

    return (
      <button
        ref={buttonRef}
        className={buttonVariants({ intent, size, className })}
        {...props}
      />
    )
  }
)

Button.displayName = 'Button'
