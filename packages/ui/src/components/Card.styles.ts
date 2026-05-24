import { cva } from 'class-variance-authority'

export const cardStyles = cva(
  'relative flex flex-col overflow-hidden bg-card-bg rounded-lg shadow-md transition-transform',
  {
    variants: {
      platform: {
        twitter: 'border-l-4 border-tag-blue',
        instagram: 'border-l-4 border-tag-pink',
        youtube: 'border-l-4 border-tag-red',
        reddit: 'border-l-4 border-tag-orange',
        letterboxd: 'border-l-4 border-tag-green',
        imdb: 'border-l-4 border-tag-amber',
        goodreads: 'border-l-4 border-tag-purple',
        amazon: 'border-l-4 border-tag-orange',
        storygraph: 'border-l-4 border-tag-blue',
        generic: 'border-l-4 border-foreground-muted',
      },
      interactive: {
        true: 'cursor-pointer',
        false: '',
      }
    },
    defaultVariants: {
      platform: 'generic',
      interactive: true,
    }
  }
)

export const badgeStyles = cva(
  'absolute top-1 left-1 flex items-center gap-1 px-2 py-1 rounded-full backdrop-blur-sm',
  {
    variants: {
      theme: {
        dark: 'bg-background/60 text-foreground',
        light: 'bg-white/80 text-black',
      }
    },
    defaultVariants: {
      theme: 'dark'
    }
  }
)
