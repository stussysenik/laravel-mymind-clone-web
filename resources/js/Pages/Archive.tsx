import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head } from '@inertiajs/react';

interface Card {
    id: string;
    title: string | null;
    url: string | null;
    archived_at: string;
}

interface Props {
    cards: { data: Card[] };
}

export default function Archive({ cards }: Props) {
    return (
        <AuthenticatedLayout>
            <Head title="Archive" />
            <div className="px-4 sm:px-6 pt-4" style={{ maxWidth: 1200, margin: '0 auto' }}>
                <h1 className="text-lg font-semibold mb-4">Archive</h1>
                {cards.data.length === 0 ? (
                    <p style={{ color: 'var(--foreground-muted)' }}>No archived cards.</p>
                ) : (
                    <div className="space-y-2">
                        {cards.data.map((card) => (
                            <div key={card.id} className="p-3 rounded-lg text-sm" style={{ backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-default)' }}>
                                {card.title || 'Untitled'}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}
