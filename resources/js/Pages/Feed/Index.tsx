import { useCallback, useState, useEffect, useRef } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import Card from '@/Components/Card';
import type { Card as CardType } from '@/lib/types';
import { useFeedMachine } from '@/hooks/useFeedMachine';
import CardDetailModal from '@/Components/CardDetailModal';

interface Props {
    cards: { 
        data: any[];
        current_page: number;
        per_page: number;
        total: number;
        next_page_url: string | null;
    };
    query?: string;
}

export default function FeedIndex({ cards, query: initialQuery }: Props) {
    const [searchQuery, setSearchQuery] = useState(initialQuery ?? '');
    const [state, send] = useFeedMachine(cards.data, cards);
    const debounceRef = useRef<ReturnType<typeof setTimeout>>();

    // Initial fetch if idle
    useEffect(() => {
        if (state.matches('idle')) {
            send({ type: 'FETCH_CARDS' });
        }
    }, [send, state]);

    // Sync query param and handle highlight
    useEffect(() => {
        setSearchQuery(initialQuery ?? '');
        
        const params = new URLSearchParams(window.location.search);
        const highlightId = params.get('highlight');
        if (highlightId && !state.context.activeCardId) {
            send({ type: 'OPEN_CARD', cardId: highlightId });
        }
    }, [initialQuery, send, state.context.activeCardId]);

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
        send({ type: 'OPEN_CARD', cardId: card.id });
    }, [send]);

    const handleCloseModal = useCallback(() => {
        send({ type: 'CLOSE_CARD' });
    }, [send]);

    const activeCard = state.context.activeCardId 
        ? state.context.cards.find(c => c.id === state.context.activeCardId) 
        : null;

    return (
        <AuthenticatedLayout>
            <Head title="Feed" />

            <div className="px-4 sm:px-6 pt-6 pb-20" style={{ maxWidth: 1200, margin: '0 auto' }}>
                {/* Search Bar — Mymind style */}
                <div className="pb-8">
                    <input
                        type="text"
                        placeholder="Search my mind..."
                        value={searchQuery}
                        onChange={handleSearchChange}
                        className="w-full bg-transparent border-0 border-b border-transparent focus:border-orange-500/30 px-0 py-4 text-3xl md:text-4xl outline-none transition-all placeholder:text-gray-300 dark:placeholder:text-gray-700"
                        style={{
                            fontFamily: 'var(--font-serif)',
                            fontStyle: 'italic',
                            color: 'var(--foreground)',
                        }}
                    />
                </div>

                {state.context.cards.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-32 text-center">
                        <p className="font-serif text-2xl italic mb-2" style={{ color: 'var(--foreground-muted)' }}>
                            Your mind is quiet.
                        </p>
                        <p className="text-sm opacity-50">Save anything — articles, images, notes, tweets.</p>
                    </div>
                ) : (
                    <div className="masonry-grid">
                        {state.context.cards.map((card: any) => (
                            <div key={card.id} className="masonry-item mb-4">
                                <Card
                                    card={card as CardType}
                                    onSelect={handleSelect}
                                    isSelected={state.context.activeCardId === card.id}
                                />
                            </div>
                        ))}
                    </div>
                )}
                
                {/* Pagination placeholder */}
                {cards.next_page_url && (
                    <div className="mt-12 flex justify-center">
                        <button 
                            className="pa3 br-pill fw6 text-sm ba b--black-10 hover:bg-black-5 transition-colors"
                            onClick={() => send({ type: 'NEXT_PAGE' })}
                        >
                            Load more
                        </button>
                    </div>
                )}
            </div>

            {activeCard && (
                <CardDetailModal
                    card={activeCard as CardType}
                    isOpen={!!activeCard}
                    onClose={handleCloseModal}
                />
            )}
        </AuthenticatedLayout>
    );
}
