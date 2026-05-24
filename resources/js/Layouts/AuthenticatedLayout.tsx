import { Link, usePage, router } from '@inertiajs/react';
import { LayoutGrid, Network, FolderOpen, Settings, LogOut, Plus } from 'lucide-react';
import { PropsWithChildren, useState, useEffect, useRef } from 'react';

export default function AuthenticatedLayout({ children }: PropsWithChildren) {
    const user = usePage().props.auth.user;
    const [showAvatarDropdown, setShowAvatarDropdown] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const avatarRef = useRef<HTMLButtonElement>(null);

    const isActive = (path: string) => window.location.pathname === path;

    useEffect(() => {
        if (!showAvatarDropdown) return;
        const handleClickOutside = (e: MouseEvent) => {
            if (
                dropdownRef.current && !dropdownRef.current.contains(e.target as Node) &&
                avatarRef.current && !avatarRef.current.contains(e.target as Node)
            ) {
                setShowAvatarDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [showAvatarDropdown]);

    const avatarInitial = user?.email ? user.email.charAt(0).toUpperCase() : 'U';

    const handleLogout = () => {
        router.post(route('logout'));
    };

    return (
        <div
            className="min-h-screen"
            style={{ backgroundColor: 'var(--background)', color: 'var(--foreground)' }}
        >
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

                <div className="relative flex items-center gap-2">
                    <button
                        ref={avatarRef}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium"
                        style={{
                            backgroundColor: 'var(--surface-accent)',
                            color: 'var(--accent-primary)',
                        }}
                        onClick={() => setShowAvatarDropdown((prev) => !prev)}
                        aria-label="User menu"
                    >
                        {avatarInitial}
                    </button>

                    {showAvatarDropdown && (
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
                                href={route('spaces')}
                                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors"
                                style={{ color: 'var(--foreground)' }}
                                onClick={() => setShowAvatarDropdown(false)}
                                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--surface-hover)'}
                                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                            >
                                <FolderOpen size={16} style={{ color: 'var(--foreground-muted)' }} />
                                Spaces
                            </Link>
                            <Link
                                href={route('settings')}
                                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors"
                                style={{ color: 'var(--foreground)' }}
                                onClick={() => setShowAvatarDropdown(false)}
                                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--surface-hover)'}
                                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                            >
                                <Settings size={16} style={{ color: 'var(--foreground-muted)' }} />
                                Settings
                            </Link>
                            <div style={{ height: '1px', backgroundColor: 'var(--border-default)', margin: '4px 0' }} />
                            <button
                                onClick={handleLogout}
                                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors"
                                style={{ color: 'var(--foreground-muted)' }}
                                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--surface-hover)'}
                                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                            >
                                <LogOut size={16} />
                                Sign Out
                            </button>
                        </div>
                    )}
                </div>
            </header>

            <nav
                className="sm:hidden fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around py-2"
                style={{
                    backgroundColor: 'var(--header-backdrop)',
                    backdropFilter: 'blur(12px)',
                    borderTop: '1px solid var(--border-default)',
                    minHeight: 'var(--touch-target-comfortable)',
                }}
            >
                <Link
                    href={route('feed')}
                    className="flex flex-col items-center gap-0.5 p-2"
                    style={{
                        color: isActive('/feed') ? 'var(--accent-primary)' : 'var(--foreground-muted)',
                        minWidth: 'var(--touch-target-min)',
                    }}
                >
                    <LayoutGrid size={20} />
                    <span className="text-[10px]">Home</span>
                </Link>
                <Link
                    href={route('spaces')}
                    className="flex flex-col items-center gap-0.5 p-2"
                    style={{
                        color: isActive('/spaces') ? 'var(--accent-primary)' : 'var(--foreground-muted)',
                        minWidth: 'var(--touch-target-min)',
                    }}
                >
                    <FolderOpen size={20} />
                    <span className="text-[10px]">Spaces</span>
                </Link>
                <Link
                    href={route('graph')}
                    className="flex flex-col items-center gap-0.5 p-2"
                    style={{
                        color: isActive('/graph') ? 'var(--accent-primary)' : 'var(--foreground-muted)',
                        minWidth: 'var(--touch-target-min)',
                    }}
                >
                    <Network size={20} />
                    <span className="text-[10px]">Graph</span>
                </Link>
                <Link
                    href={route('settings')}
                    className="flex flex-col items-center gap-0.5 p-2"
                    style={{
                        color: isActive('/settings') ? 'var(--accent-primary)' : 'var(--foreground-muted)',
                        minWidth: 'var(--touch-target-min)',
                    }}
                >
                    <Settings size={20} />
                    <span className="text-[10px]">Settings</span>
                </Link>
            </nav>

            <main className="pb-16 sm:pb-0">{children}</main>

            <button
                className="fixed z-40 flex items-center justify-center rounded-full shadow-lg"
                style={{
                    width: '56px', height: '56px',
                    bottom: 'calc(var(--touch-target-comfortable) + 24px)',
                    right: '16px',
                    backgroundColor: 'var(--accent-primary)',
                    color: 'white',
                    boxShadow: 'var(--shadow-lg)',
                }}
                onClick={() => {}}
                title="Add new card"
            >
                <Plus size={24} strokeWidth={2.5} />
            </button>
        </div>
    );
}
