import { Link } from '@inertiajs/react'
import { LayoutGrid, Network } from 'lucide-react'
import UserMenu from '@/Components/UserMenu'

interface HeaderProps {
  user: { email?: string; name?: string }
}

export default function Header({ user }: HeaderProps) {
  const isActive = (path: string) => window.location.pathname === path

  return (
    <header
      className="sticky top-0 z-50 flex items-center justify-between px-4 sm:px-6"
      style={{
        height: 'var(--header-height)',
        backgroundColor: 'var(--header-backdrop)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid var(--border-default)',
      }}
    >
      <Link href={route('feed')}>
        <h1
          className="text-lg font-bold cursor-pointer"
          style={{ fontFamily: 'var(--font-serif)', color: 'var(--accent-primary)' }}
        >
          mymind
        </h1>
      </Link>

      <div
        className="hidden sm:flex items-center rounded-full"
        style={{
          border: '1px solid var(--border-default)',
          backgroundColor: 'var(--surface-hover)',
          padding: '2px',
        }}
      >
        <Link
          href={route('feed')}
          className="flex items-center justify-center rounded-full transition-colors"
          style={{
            width: '28px', height: '28px',
            backgroundColor: isActive('/feed') ? 'var(--accent-primary)' : 'transparent',
            color: isActive('/feed') ? 'white' : 'var(--foreground-muted)',
          }}
          title="Grid view"
          aria-label="Grid view"
        >
          <LayoutGrid size={14} />
        </Link>
        <Link
          href={route('graph')}
          className="flex items-center justify-center rounded-full transition-colors"
          style={{
            width: '28px', height: '28px',
            backgroundColor: isActive('/graph') ? 'var(--accent-primary)' : 'transparent',
            color: isActive('/graph') ? 'white' : 'var(--foreground-muted)',
          }}
          title="Graph view"
          aria-label="Graph view"
        >
          <Network size={14} />
        </Link>
      </div>

      <UserMenu user={user} />
    </header>
  )
}
