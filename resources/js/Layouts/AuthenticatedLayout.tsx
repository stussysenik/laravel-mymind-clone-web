import { Link, usePage } from '@inertiajs/react';
import { LayoutGrid, Network, FolderOpen, Settings, Plus } from 'lucide-react';
import { PropsWithChildren } from 'react';
import Header from '@/Components/Header';
import ToastContainer from '@/Components/ToastContainer';
import AddCardModal from '@/Components/AddCardModal';
import StepBadge from '@/Components/StepBadge';
import { useAppStore } from '@/lib/stores/appStore';

export default function AuthenticatedLayout({ children }: PropsWithChildren) {
    const user = usePage().props.auth.user;
    const setAddModalOpen = useAppStore((s) => s.setAddModalOpen);

    const isActive = (path: string) => window.location.pathname === path;

    return (
        <div
            className="min-h-screen"
            style={{ backgroundColor: 'var(--background)', color: 'var(--foreground)' }}
        >
            <Header user={user} />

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
                onClick={() => setAddModalOpen(true)}
                title="Add new card"
                aria-label="Add new card"
            >
                <Plus size={24} strokeWidth={2.5} />
            </button>

            <AddCardModal />

            <StepBadge />

            <ToastContainer />
        </div>
    );
}
