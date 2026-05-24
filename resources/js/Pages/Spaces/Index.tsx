import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link } from '@inertiajs/react';

interface Space {
    id: string;
    name: string;
    query: string | null;
    is_smart: boolean;
    cardCount: number;
}

interface Props {
    spaces: Space[];
}

export default function SpacesIndex({ spaces }: Props) {
    return (
        <AuthenticatedLayout>
            <Head title="Spaces" />
            <div className="px-4 sm:px-6 pt-4" style={{ maxWidth: 1200, margin: '0 auto' }}>
                <h1 className="text-lg font-semibold mb-4">Spaces</h1>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {spaces.map((space) => (
                        <Link
                            key={space.id}
                            href={route('spaces.show', space.id)}
                            className="block p-4 rounded-lg transition-colors"
                            style={{ backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-default)' }}
                        >
                            <h2 className="text-sm font-medium">{space.name}</h2>
                            <p className="text-xs mt-1" style={{ color: 'var(--foreground-muted)' }}>
                                {space.cardCount} card{space.cardCount !== 1 ? 's' : ''}
                                {space.query && <> &middot; tagged &ldquo;{space.query}&rdquo;</>}
                            </p>
                        </Link>
                    ))}
                </div>
                {spaces.length === 0 && (
                    <p style={{ color: 'var(--foreground-muted)' }}>No spaces yet.</p>
                )}
            </div>
        </AuthenticatedLayout>
    );
}
