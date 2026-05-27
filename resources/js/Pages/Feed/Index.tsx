import { useCallback, useState, useEffect, useRef } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import Card from '@/Components/Card';
import type { Card as CardType } from '@/lib/types';

interface CardRow {
    id: string;
    type: string;
    title: string | null;
    content: string | null;
    url: string | null;
    image_url: string | null;
    tags: string[];
    created_at: string;
}

interface Props {
    cards: { data: CardRow[] };
    query?: string;
}

function rowToCard(row: CardRow): CardType {
    return {
        id: row.id,
        userId: '',
        type: row.type as CardType['type'],
        title: row.title,
        content: row.content,
        url: row.url,
        imageUrl: row.image_url,
        metadata: {},
        tags: row.tags || [],
        createdAt: row.created_at,
        updatedAt: '',
        deletedAt: null,
        archivedAt: null,
    };
}

export default function FeedIndex({ cards, query: initialQuery }: Props) {
    const [searchQuery, setSearchQuery] = useState(initialQuery ?? '');
    const debounceRef = useRef<ReturnType<typeof setTimeout>>();

    useEffect(() => {
        setSearchQuery(initialQuery ?? '');
    }, [initialQuery]);

    const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setSearchQuery(value);

        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
            router.get('/feed', { q: value || undefined }, {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            });
        }, 300);
    }, []);

    const handleSelect = useCallback((card: CardType) => {
        console.log('Card selected:', card.id);
    }, []);

    return (
        <AuthenticatedLayout>
            <Head title="Feed" />

            <div className="px-4 sm:px-6 pt-4 pb-2" style={{ maxWidth: 1200, margin: '0 auto' }}>
                <div className="pb-4">
                    <input
                        type="text"
                        placeholder="Search cards..."
                        value={searchQuery}
                        onChange={handleSearchChange}
                        className="w-full rounded-lg border-0 px-4 py-2.5 text-sm outline-none"
                        style={{
                            backgroundColor: 'var(--surface-hover)',
                            color: 'var(--foreground)',
                        }}
                    />
                </div>

                {cards.data.length === 0 ? (
                    <div className="text-center py-20" style={{ color: 'var(--foreground-muted)' }}>
                        No cards yet. Save your first URL!
                    </div>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {cards.data.map((row) => (
                            <Card
                                key={row.id}
                                card={rowToCard(row)}
                                onSelect={handleSelect}
                            />
                        ))}
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}
