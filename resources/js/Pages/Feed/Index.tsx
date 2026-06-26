import { useCallback, useState, useEffect, useRef } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router, usePage } from '@inertiajs/react';
import Card from '@/Components/Card';
import type { Card as CardType } from '@/lib/types';
import CardDetailModal from '@/Components/CardDetailModal';
import axios from 'axios';
import { LayoutGrid, List, Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useGraphStore } from '@/lib/stores/graphStore';
import {
    ENRICHMENT_PROGRESS_STAGES,
    toProgressEnrichmentStage,
} from '@/lib/semantic';
import { resolveFeedLayoutMode } from '@/lib/feedLayout';
import { run as runStep } from '@/lib/useStepFeedback';

const JSON_HEADERS = { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' };

const TERMINAL_STAGES = new Set(['complete', 'incomplete', 'failed']);
const PROGRESS_ORDER = ENRICHMENT_PROGRESS_STAGES.map((s) => s.name);

// Rank a stage within the progress vocabulary so advancement stays monotonic —
// an out-of-order or duplicate SSE event must never regress the displayed stage.
function stageRank(stage?: string | null): number {
    const progress = toProgressEnrichmentStage(stage);
    return progress ? PROGRESS_ORDER.indexOf(progress) : -1;
}

function StatusPill({ status }: { status?: string }) {
    if (!status || status === 'complete') return null;
    const label = status === 'processing' ? 'Enriching…' : 'Incomplete';
    return (
        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 whitespace-nowrap">
            {label}
        </span>
    );
}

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
    const [showIncomplete, setShowIncomplete] = useState(false);
    const debounceRef = useRef<ReturnType<typeof setTimeout>>();
    const addToast = useGraphStore((s) => s.addToast);
    const { auth, feedLayoutMode } = usePage().props as {
        auth?: { user?: { id?: string } };
        feedLayoutMode?: string;
    };
    const userId = auth?.user?.id;
    // The active layout-mode arrangement (gallery | masonry | editorial),
    // resolved from the shared user preference. Drives the grid container +
    // per-item classes below; legacy/unknown values fall back to gallery.
    const layout = resolveFeedLayoutMode(feedLayoutMode);
    // Cards already migrated group → wall, so the SSE stream and the poll
    // fallback never double-apply or double-toast for the same graduation.
    const graduatedRef = useRef<Set<string>>(new Set());
    // True once the SSE EventSource has connected/delivered. The poll fallback
    // only does real work while this is false (stream unavailable).
    const sseConnectedRef = useRef(false);

    // Fetch the enriched card once it has left 'processing' and swap it into
    // the wall, toasting on success. Idempotent across the realtime and poll
    // paths via graduatedRef — whichever arrives first wins; the other no-ops.
    const applyGraduation = useCallback(async (cardId: string) => {
        if (graduatedRef.current.has(cardId)) return;
        try {
            const res = await axios.get(`/api/cards/${cardId}`, { headers: JSON_HEADERS });
            const fresh = res.data.data ?? res.data;
            if (!fresh || fresh.status === 'processing') return; // not graduated yet
            graduatedRef.current.add(cardId);
            setDisplayCards((prev) => prev.map((c) => (c.id === fresh.id ? fresh : c)));
            if (fresh.status === 'complete') {
                addToast({
                    id: crypto.randomUUID(),
                    message: `“${fresh.title || 'Your card'}” is ready`,
                    variant: 'success',
                });
            }
        } catch {
            /* transient — the poll fallback will retry */
        }
    }, [addToast]);

    // Advance a card's displayed enrichment stage from a live stream event.
    // Monotonic: a late/duplicate event never regresses the stage. Terminal
    // stages route through applyGraduation (fetches the enriched card + toasts).
    const applyStage = useCallback((cardId: string, stage: string) => {
        if (TERMINAL_STAGES.has(stage)) {
            applyGraduation(cardId);
            return;
        }
        setDisplayCards((prev) =>
            prev.map((c) => {
                if (c.id !== cardId) return c;
                const current = (c.metadata as { enrichmentStage?: string } | undefined)?.enrichmentStage;
                if (stageRank(stage) < stageRank(current)) return c;
                return {
                    ...c,
                    status: 'processing',
                    metadata: { ...(c.metadata ?? {}), enrichmentStage: stage, processing: true },
                };
            }),
        );
    }, [applyGraduation]);

    // Primary path: Server-Sent Events. An ordinary authenticated GET holds a
    // text/event-stream and pushes a `card.progress` event at every stage
    // transition — supersedes the Reverb websocket (immune to the cookie 413).
    // The browser's EventSource auto-reconnects; on reconnect the server replays
    // the current authoritative state, so a dropped connection self-heals.
    useEffect(() => {
        if (!userId || typeof EventSource === 'undefined') return;

        let es: EventSource;
        try {
            es = new EventSource('/cards/stream', { withCredentials: true });
        } catch {
            return; // no stream → the poll fallback below carries graduation
        }

        const onProgress = (ev: MessageEvent) => {
            sseConnectedRef.current = true;
            try {
                const { cardId, stage } = JSON.parse(ev.data) as { cardId?: string; stage?: string };
                if (cardId && stage) applyStage(cardId, stage);
            } catch {
                /* ignore malformed frame */
            }
        };

        es.addEventListener('open', () => { sseConnectedRef.current = true; });
        es.addEventListener('card.progress', onProgress as EventListener);
        es.addEventListener('error', () => {
            // CLOSED means it won't auto-retry — let the poll fallback take over.
            if (es.readyState === EventSource.CLOSED) sseConnectedRef.current = false;
        });

        return () => {
            sseConnectedRef.current = false;
            es.close();
        };
    }, [userId, applyStage]);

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

    // A just-saved card appears instantly at the top of the feed (optimistic).
    // Graduation normally arrives over the SSE stream above; this poll is the
    // deep fallback for when EventSource can't connect at all. It defers to the
    // stream whenever that is live, and otherwise keeps retrying until the card
    // settles — no premature give-up (the old 10-try / ~35s cap let slow
    // enrichment outrun the poll). Bounded by a generous wall-clock and the
    // graduatedRef guard so the stream and poll never double-apply.
    // All timers are tracked and cleared on unmount (own the thread, clean up).
    useEffect(() => {
        const timers: ReturnType<typeof setTimeout>[] = [];

        const handleCardSaved = (e: Event) => {
            const detail = (e as CustomEvent).detail as CardType | undefined;
            if (!detail?.id) return;

            setDisplayCards((prev) =>
                prev.some((c) => c.id === detail.id) ? prev : [detail, ...prev]
            );

            if (detail.status && detail.status !== 'complete') {
                const deadline = Date.now() + 10 * 60 * 1000; // hard stop ~10 min
                const poll = async () => {
                    if (graduatedRef.current.has(detail.id)) return; // stream won
                    if (Date.now() > deadline) return; // give up only after a long wait
                    if (sseConnectedRef.current) {
                        // Stream is delivering; just re-arm as a safety net.
                        timers.push(setTimeout(poll, 8000));
                        return;
                    }
                    await applyGraduation(detail.id);
                    if (graduatedRef.current.has(detail.id)) return; // just resolved
                    timers.push(setTimeout(poll, 3000));
                };
                // Give the stream a head start before the fallback kicks in.
                timers.push(setTimeout(poll, 5000));
            }
        };

        window.addEventListener('card-saved', handleCardSaved);
        return () => {
            window.removeEventListener('card-saved', handleCardSaved);
            timers.forEach(clearTimeout);
        };
    }, [applyGraduation]);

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
        // Optimistic remove with rollback, driven through the shared step machine.
        let snapshot: any[] = [];
        await runStep(
            () => axios.post(`/api/cards/${id}/archive`, {}, {
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            }),
            {
                optimistic: () => {
                    setDisplayCards(prev => {
                        snapshot = prev;
                        return prev.filter(c => c.id !== id);
                    });
                    handleCloseModal();
                },
                rollback: () => setDisplayCards(snapshot),
            },
        );
    }, [handleCloseModal]);

    const handleDelete = useCallback(async (id: string) => {
        let snapshot: any[] = [];
        await runStep(
            () => axios.delete(`/api/cards/${id}`, {
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            }),
            {
                optimistic: () => {
                    setDisplayCards(prev => {
                        snapshot = prev;
                        return prev.filter(c => c.id !== id);
                    });
                    handleCloseModal();
                },
                rollback: () => setDisplayCards(snapshot),
            },
        );
    }, [handleCloseModal]);

    const handleRestore = useCallback(async (id: string) => {
        const result = await runStep(
            () => axios.post(`/api/cards/${id}/restore`, {}, {
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            }),
            { optimistic: () => handleCloseModal() },
        );
        if (result) {
            window.dispatchEvent(new Event('card-saved'));
        }
    }, [handleCloseModal]);

    // Binary "show incomplete" toggle: reveals the full ledger (incomplete +
    // complete) or restores the protected feed (complete only).
    const handleToggleIncomplete = useCallback(async () => {
        const next = !showIncomplete;
        setShowIncomplete(next);
        try {
            const response = await axios.get('/api/cards', {
                params: {
                    per_page: serverCards.per_page,
                    q: searchQuery || undefined,
                    include_incomplete: next ? 1 : undefined,
                },
                headers: JSON_HEADERS,
            });
            setDisplayCards(response.data.data);
            setCurrentPage(1);
            setHasMore(response.data.meta ? (response.data.meta.current_page < response.data.meta.last_page) : false);
        } catch (err) {
            console.error('[Feed] Toggle incomplete failed:', err);
        }
    }, [showIncomplete, serverCards.per_page, searchQuery]);

    const handleLoadMore = useCallback(async () => {
        if (loadingMore || !hasMore) return;
        setLoadingMore(true);
        try {
            const nextPage = currentPage + 1;
            const response = await axios.get('/api/cards', {
                params: { page: nextPage, per_page: serverCards.per_page, q: searchQuery || undefined, include_incomplete: showIncomplete ? 1 : undefined },
                headers: JSON_HEADERS,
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
    }, [loadingMore, hasMore, currentPage, serverCards.per_page, searchQuery, serverCards.last_page, showIncomplete]);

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
                        <button
                            onClick={handleToggleIncomplete}
                            className={cn(
                                "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors border",
                                showIncomplete
                                    ? "bg-orange-500 text-white border-orange-500"
                                    : "text-gray-500 hover:text-gray-700 border-[var(--border-default)]"
                            )}
                            style={!showIncomplete ? { backgroundColor: 'var(--surface-hover)' } : undefined}
                            title={showIncomplete ? 'Hide incomplete posts' : 'Show incomplete posts'}
                        >
                            {showIncomplete ? <Eye size={14} /> : <EyeOff size={14} />}
                            {showIncomplete ? 'Showing all' : 'Complete only'}
                        </button>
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
                        <div className={layout.containerClass}>
                            {displayCards.map((card: any, index: number) => (
                                <div key={card.id} className={cn(layout.itemClass(index), 'relative')}>
                                    {card.status && card.status !== 'complete' && (
                                        <div className="absolute top-2 left-2 z-10">
                                            <StatusPill status={card.status} />
                                        </div>
                                    )}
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
                                        <div className="flex items-center gap-2">
                                            <h3 className="font-medium truncate text-lg">{card.title || 'Untitled'}</h3>
                                            <StatusPill status={card.status} />
                                        </div>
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
                
                {hasMore ? (
                    <div className="mt-12 flex justify-center">
                        <button
                            className={cn(
                                "inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-medium border",
                                "transition-colors hover:bg-orange-500 hover:text-white hover:border-orange-500",
                                "disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-current",
                            )}
                            style={{ borderColor: 'var(--border-default)', backgroundColor: 'var(--surface-hover)' }}
                            onClick={handleLoadMore}
                            disabled={loadingMore}
                        >
                            {loadingMore && (
                                <span className="inline-block h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden />
                            )}
                            {loadingMore
                                ? 'Loading…'
                                : `Load more — ${serverCards.total - displayCards.length} left`}
                        </button>
                    </div>
                ) : displayCards.length > 0 ? (
                    <div className="mt-12 flex flex-col items-center gap-1 text-center">
                        <span className="h-px w-12" style={{ backgroundColor: 'var(--border-default)' }} aria-hidden />
                        <p className="text-xs mt-3" style={{ color: 'var(--foreground-muted)' }}>
                            That’s everything — {serverCards.total} {serverCards.total === 1 ? 'card' : 'cards'}.
                        </p>
                    </div>
                ) : null}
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
