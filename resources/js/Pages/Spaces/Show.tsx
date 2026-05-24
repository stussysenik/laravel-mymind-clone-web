import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head } from '@inertiajs/react';

interface Space {
    id: string;
    name: string;
    query: string | null;
}

interface Card {
    id: string;
    title: string | null;
    url: string | null;
    tags: string[];
}

interface Props {
    space: Space;
    cards: { data: Card[] };
}

export default function SpacesShow({ space, cards }: Props) {
    return (
        <AuthenticatedLayout>
            <Head title={space.name} />
            <div className="px-4 sm:px-6 pt-4" style={{ maxWidth: 1200, margin: '0 auto' }}>
                <h1 className="text-lg font-semibold mb-1">{space.name}</h1>
                {space.query && (
                    <p className="text-xs mb-4" style={{ color: 'var(--foreground-muted)' }}>
                        Tag filter: <span className="font-medium">{space.query}</span>
                    </p>
                )}
                {cards.data.length === 0 ? (
                    <p style={{ color: 'var(--foreground-muted)' }}>No cards match this space.</p>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {cards.data.map((card) => (
                            <div key={card.id} className="p-3 rounded-lg" style={{ backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-default)' }}>
                                <p className="text-sm font-medium line-clamp-2">{card.title || 'Untitled'}</p>
                                {card.tags.length > 0 && (
                                    <div className="flex flex-wrap gap-1 mt-2">
                                        {card.tags.map((tag) => (
                                            <span key={tag} className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: 'var(--surface-accent)', color: 'var(--accent-primary)' }}>
                                                {tag}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}
