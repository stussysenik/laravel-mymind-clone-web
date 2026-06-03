import { useState, useRef, useEffect } from 'react'
import { Link, router } from '@inertiajs/react'
import { Archive, FolderOpen, Settings, LogOut, Trash2, Shuffle } from 'lucide-react'
import { Transition } from '@headlessui/react'

interface UserMenuProps {
  user: { email?: string; name?: string }
}

export default function UserMenu({ user }: UserMenuProps) {
  const [open, setOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const avatarRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const handleClick = (e: MouseEvent) => {
      if (
        dropdownRef.current && !dropdownRef.current.contains(e.target as Node) &&
        avatarRef.current && !avatarRef.current.contains(e.target as Node)
      ) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  const initial = user?.email ? user.email.charAt(0).toUpperCase() : 'U'

  return (
    <div className="relative">
      <button
        ref={avatarRef}
        className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium transition-opacity hover:opacity-80"
        style={{ backgroundColor: 'var(--surface-accent)', color: 'var(--accent-primary)' }}
        onClick={() => setOpen((p) => !p)}
        aria-label="User menu"
        aria-expanded={open}
      >
        {initial}
      </button>

      <Transition
        show={open}
        enter="transition ease-out duration-150"
        enterFrom="opacity-0 scale-95"
        enterTo="opacity-100 scale-100"
        leave="transition ease-in duration-100"
        leaveFrom="opacity-100 scale-100"
        leaveTo="opacity-0 scale-95"
      >
        <div
          ref={dropdownRef}
          className="absolute right-0 w-48 rounded-lg overflow-hidden shadow-lg"
          style={{
            top: 'calc(100% + 8px)',
            backgroundColor: 'var(--surface-card)',
            border: '1px solid var(--border-default)',
            boxShadow: 'var(--shadow-lg)',
            zIndex: 100,
          }}
        >
          <Link
            href={route('feed')}
            className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors"
            style={{ color: 'var(--foreground)' }}
            onClick={() => setOpen(false)}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--surface-hover)'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
          >
            <FolderOpen size={16} style={{ color: 'var(--foreground-muted)' }} />
            Feed
          </Link>
          <Link
            href={route('spaces')}
            className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors"
            style={{ color: 'var(--foreground)' }}
            onClick={() => setOpen(false)}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--surface-hover)'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
          >
            <FolderOpen size={16} style={{ color: 'var(--foreground-muted)' }} />
            Spaces
          </Link>
          <Link
            href={route('serendipity')}
            className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors"
            style={{ color: 'var(--foreground)' }}
            onClick={() => setOpen(false)}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--surface-hover)'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
          >
            <Shuffle size={16} style={{ color: 'var(--foreground-muted)' }} />
            Serendipity
          </Link>
          <div style={{ height: '1px', backgroundColor: 'var(--border-default)', margin: '4px 0' }} />
          <Link
            href={route('archive')}
            className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors"
            style={{ color: 'var(--foreground)' }}
            onClick={() => setOpen(false)}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--surface-hover)'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
          >
            <Archive size={16} style={{ color: 'var(--foreground-muted)' }} />
            Archive
          </Link>
          <Link
            href={route('trash')}
            className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors"
            style={{ color: 'var(--foreground)' }}
            onClick={() => setOpen(false)}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--surface-hover)'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
          >
            <Trash2 size={16} style={{ color: 'var(--foreground-muted)' }} />
            Trash
          </Link>
          <div style={{ height: '1px', backgroundColor: 'var(--border-default)', margin: '4px 0' }} />
          <Link
            href={route('settings')}
            className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors"
            style={{ color: 'var(--foreground)' }}
            onClick={() => setOpen(false)}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--surface-hover)'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
          >
            <Settings size={16} style={{ color: 'var(--foreground-muted)' }} />
            Settings
          </Link>
          <div style={{ height: '1px', backgroundColor: 'var(--border-default)', margin: '4px 0' }} />
          <button
            onClick={() => { setOpen(false); router.post(route('logout')) }}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors"
            style={{ color: 'var(--foreground-muted)' }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--surface-hover)'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
          >
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </Transition>
    </div>
  )
}
