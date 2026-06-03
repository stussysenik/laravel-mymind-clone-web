import { useCallback, useState, useEffect, useRef } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import Card from '@/Components/Card';
import type { Card as CardType } from '@/lib/types';
import CardDetailModal from '@/Components/CardDetailModal';
import axios from 'axios';
import { LayoutGrid, List } from 'lucide-react';
import { cn } from '@/lib/cn';

interface Props {
    cards: { 
        data: any[];
        current_page: number;
        per_page: number;
        total: number;
        next_page_url: string | null;
        last_page: number;
    };
    query?: string;
}

export default function FeedIndex({ cards: serverCards, query: initialQuery }: Props) {
    const [searchQuery, setSearchQuery] = useState(initialQuery ?? '');
    const [displayCards, setDisplayCards] = useState(serverCards.data);
    const [currentPage, setCurrentPage] = useState(serverCards.current_page);
    const [hasMore, setHasMore] = useState(!!serverCards.next_page_url);
    const [loadingMore, setLoadingMore] = useState(false);
    const [activeCardId, setActiveCardId] = useState<string | null>(null);
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const debounceRef = useRef<ReturnType<typeof setTimeout>>();

    // Sync with server data changes (like pagination/initial load)
    useEffect(() => {
        setDisplayCards(serverCards.data);
        setCurrentPage(serverCards.current_page);
        setHasMore(!!serverCards.next_page_url);
    }, [serverCards]);

    // Handle initial query and URL highlight
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const q = params.get('q');
        if (q !== null && q !== searchQuery) {
            setSearchQuery(q);
        }

        const highlightId = params.get('highlight');
        if (highlightId) {
            setActiveCardId(highlightId);
        }
    }, []);

    const performSearch = useCallback((value: string) => {
        router.get('/feed', { q: value || undefined }, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            only: ['cards', 'query'],
        });
    }, []);

    const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setSearchQuery(value);

        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
            performSearch(value);
        }, 400); // Slightly longer debounce for better UX
    }, [performSearch]);

    const handleSelect = useCallback((card: CardType) => {
        setActiveCardId(card.id);
    }, []);

    const handleCloseModal = useCallback(() => {
        setActiveCardId(null);
    }, []);

    const handleArchive = useCallback(async (id: string) => {
        try {
            await axios.post(`/api/cards/${id}/archive`, {}, {
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            });
            setDisplayCards(prev => prev.filter(c => c.id !== id));
            handleCloseModal();
        } catch (err) {
            console.error('[Feed] Archive failed:', err);
        }
    }, [handleCloseModal]);

    const handleDelete = useCallback(async (id: string) => {
        try {
            await axios.delete(`/api/cards/${id}`, {
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            });
            setDisplayCards(prev => prev.filter(c => c.id !== id));
            handleCloseModal();
        } catch (err) {
            console.error('[Feed] Delete failed:', err);
        }
    }, [handleCloseModal]);

    const handleRestore = useCallback(async (id: string) => {
        try {
            await axios.post(`/api/cards/${id}/restore`, {}, {
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            });
            window.dispatchEvent(new Event('card-saved'));
            handleCloseModal();
        } catch (err) {
            console.error('[Feed] Restore failed:', err);
        }
    }, [handleCloseModal]);

    const handleLoadMore = useCallback(async () => {
        if (loadingMore || !hasMore) return;
        setLoadingMore(true);
        try {
            const nextPage = currentPage + 1;
            const response = await axios.get('/api/cards', {
                params: { page: nextPage, per_page: serverCards.per_page, q: searchQuery || undefined },
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            });
            const newCards = response.data.data;
            setDisplayCards(prev => [...prev, ...newCards]);
            setCurrentPage(nextPage);
            setHasMore(response.data.meta ? (response.data.meta.current_page < response.data.meta.last_page) : (nextPage < serverCards.last_page));
        } catch (err) {
            console.error('[Feed] Load more failed:', err);
        } finally {
            setLoadingMore(false);
        }
    }, [loadingMore, hasMore, currentPage, serverCards.per_page, searchQuery, serverCards.last_page]);

    const activeCard = activeCardId 
        ? displayCards.find(c => c.id === activeCardId) ?? null
        : null;

    return (
        <AuthenticatedLayout>
            <Head title="Feed" />

            <div className="px-4 sm:px-6 pt-6 pb-20" style={{ maxWidth: 1200, margin: '0 auto' }}>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                    <div className="flex-1">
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
                    <div className="flex items-center gap-2">
                         <div
                            className="flex items-center rounded-full p-1"
                            style={{
                                border: '1px solid var(--border-default)',
                                backgroundColor: 'var(--surface-hover)',
                            }}
                        >
                            <button
                                onClick={() => setViewMode('grid')}
                                className={cn(
                                    "p-1.5 rounded-full transition-colors",
                                    viewMode === 'grid' ? "bg-orange-500 text-white" : "text-gray-500 hover:text-gray-700"
                                )}
                                title="Grid View"
                            >
                                <LayoutGrid size={18} />
                            </button>
                            <button
                                onClick={() => setViewMode('list')}
                                className={cn(
                                    "p-1.5 rounded-full transition-colors",
                                    viewMode === 'list' ? "bg-orange-500 text-white" : "text-gray-500 hover:text-gray-700"
                                )}
                                title="List View"
                            >
                                <List size={18} />
                            </button>
                        </div>
                    </div>
                </div>

                {displayCards.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-32 text-center">
                        <p className="font-serif text-2xl italic mb-2" style={{ color: 'var(--foreground-muted)' }}>
                            Your mind is quiet.
                        </p>
                        <p className="text-sm opacity-50">Save anything — articles, images, notes, tweets.</p>
                    </div>
                ) : (
                    viewMode === 'grid' ? (
                        <div className="masonry-grid">
                            {displayCards.map((card: any) => (
                                <div key={card.id} className="masonry-item mb-4">
                                    <Card
                                        card={card as CardType}
                                        onSelect={handleSelect}
                                        onArchive={handleArchive}
                                        onDelete={handleDelete}
                                        isSelected={activeCardId === card.id}
                                    />
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col gap-2">
                            {displayCards.map((card: any) => (
                                <div 
                                    key={card.id} 
                                    className="flex items-center gap-4 p-4 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-900/50 cursor-pointer transition-colors border border-transparent hover:border-gray-100 dark:hover:border-gray-800"
                                    onClick={() => handleSelect(card)}
                                >
                                    {card.imageUrl ? (
                                        <img src={card.imageUrl} className="w-16 h-16 rounded-lg object-cover flex-shrink-0" alt="" />
                                    ) : (
                                        <div className="w-16 h-16 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center flex-shrink-0">
                                            <span className="text-xs text-gray-400 capitalize">{card.type}</span>
                                        </div>
                                    )}
                                    <div className="flex-1 min-w-0">
                                        <h3 className="font-medium truncate text-lg">{card.title || 'Untitled'}</h3>
                                        <p className="text-sm text-gray-500 truncate">{card.url || card.content || 'No description'}</p>
                                        <div className="flex gap-1 mt-1">
                                            {card.tags?.slice(0, 3).map((tag: string) => (
                                                <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500">#{tag}</span>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="text-xs text-gray-400 whitespace-nowrap">
                                        {new Date(card.createdAt).toLocaleDateString()}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )
                )}
                
                {hasMore && (
                    <div className="mt-12 flex justify-center">
                        <button 
                            className="pa3 br-pill fw6 text-sm ba b--black-10 hover:bg-black-5 transition-colors disabled:opacity-40"
                            onClick={handleLoadMore}
                            disabled={loadingMore}
                        >
                            {loadingMore ? 'Loading...' : `Load more (${serverCards.total - displayCards.length} remaining)`}
                        </button>
                    </div>
                )}
            </div>

            <CardDetailModal
                card={activeCard as CardType | null}
                isOpen={!!activeCard}
                onClose={handleCloseModal}
                onArchive={handleArchive}
                onDelete={handleDelete}
                onRestore={handleRestore}
            />
        </AuthenticatedLayout>
    );
}
