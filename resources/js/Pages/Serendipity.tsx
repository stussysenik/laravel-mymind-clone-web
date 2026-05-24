import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head } from '@inertiajs/react';

interface Card {
    id: string;
    title: string | null;
    content: string | null;
}

interface Props {
    cards: Card[];
}

export default function Serendipity({ cards }: Props) {
    return (
        <AuthenticatedLayout>
            <Head title="Serendipity" />
            <div className="px-4 sm:px-6 pt-4" style={{ maxWidth: 1200, margin: '0 auto' }}>
                <h1 className="text-lg font-semibold mb-4">Rediscover</h1>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {cards.map((card) => (
                        <div key={card.id} className="p-4 rounded-lg" style={{ backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-default)' }}>
                            <h3 className="text-sm font-medium">{card.title || 'Untitled'}</h3>
                            {card.content && <p className="text-xs mt-1" style={{ color: 'var(--foreground-muted)' }}>{card.content}</p>}
                        </div>
                    ))}
                </div>
                {cards.length === 0 && (
                    <p style={{ color: 'var(--foreground-muted)' }}>No cards to rediscover yet.</p>
                )}
            </div>
        </AuthenticatedLayout>
    );
}
