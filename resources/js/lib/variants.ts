import { cva } from 'class-variance-authority'

export const toggleVariants = cva(
  'inline-flex items-center justify-center rounded-lg px-3 py-1.5 text-sm font-medium transition-colors duration-150',
  {
    variants: {
      active: {
        true: 'text-white',
        false: 'text-[var(--foreground-muted)] hover:text-[var(--foreground)]',
      },
      theme: {
        primary: 'bg-[var(--accent-primary)]',
        soft: 'bg-[var(--surface-soft)]',
        transparent: 'bg-transparent',
        active: 'bg-[var(--accent-primary)]',
        inactive: 'bg-transparent',
      },
    },
    defaultVariants: {
      active: false,
      theme: 'transparent',
    },
  }
)

export const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-[var(--surface-soft)] text-[var(--foreground-muted)]',
        primary: 'bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]',
        success: 'bg-emerald-500/10 text-emerald-600',
        warning: 'bg-amber-500/10 text-amber-600',
        danger: 'bg-red-500/10 text-red-600',
        ghost: 'bg-transparent text-[var(--foreground-muted)]',
      },
      interactive: {
        true: 'cursor-pointer hover:opacity-80',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      interactive: false,
    },
  }
)

export const cardVariants = cva(
  'relative overflow-hidden rounded-xl border transition-all duration-200',
  {
    variants: {
      platform: {
        twitter: 'border-l-4 border-l-[#1DA1F2]',
        instagram: 'border-l-4 border-l-[#E4405F]',
        youtube: 'border-l-4 border-l-[#FF0000]',
        reddit: 'border-l-4 border-l-[#FF4500]',
        github: 'border-l-4 border-l-[#333333]',
        wikipedia: 'border-l-4 border-l-[#636466]',
        imdb: 'border-l-4 border-l-[#F5C518]',
        letterboxd: 'border-l-4 border-l-[#00B020]',
        amazon: 'border-l-4 border-l-[#FF9900]',
        goodreads: 'border-l-4 border-l-[#372213]',
        default: 'border-l-4 border-l-[var(--border-subtle)]',
      },
      interactive: {
        true: 'cursor-pointer hover:shadow-lg hover:scale-[1.01]',
        false: '',
      },
    },
    defaultVariants: {
      platform: 'default',
      interactive: true,
    },
  }
)

export const surfaceChipVariants = cva(
  'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors duration-150',
  {
    variants: {
      variant: {
        default: 'bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--foreground)]',
        muted: 'bg-[var(--surface-soft)] hover:bg-[var(--surface-hover)] text-[var(--foreground-muted)]',
        ghost: 'bg-transparent hover:bg-[var(--surface-soft)] text-[var(--foreground-muted)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)
