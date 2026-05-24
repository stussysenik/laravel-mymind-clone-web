import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head } from '@inertiajs/react';

interface Card {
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
    cards: { data: Card[] };
    query?: string;
}

export default function FeedIndex({ cards }: Props) {
    return (
        <AuthenticatedLayout>
            <Head title="Feed" />

            <div className="px-4 sm:px-6 pt-4 pb-2" style={{ maxWidth: 1200, margin: '0 auto' }}>
                <div className="pb-4">
                    <input
                        type="text"
                        placeholder="Search cards..."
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
                        {cards.data.map((card) => (
                            <div
                                key={card.id}
                                className="rounded-lg overflow-hidden transition-shadow"
                                style={{
                                    backgroundColor: 'var(--card-bg)',
                                    border: '1px solid var(--border-default)',
                                }}
                            >
                                {card.image_url && (
                                    <img
                                        src={card.image_url}
                                        alt=""
                                        className="w-full h-40 object-cover"
                                        loading="lazy"
                                    />
                                )}
                                <div className="p-3">
                                    <h3 className="text-sm font-medium leading-snug line-clamp-2">
                                        {card.title || 'Untitled'}
                                    </h3>
                                    {card.content && (
                                        <p className="text-xs mt-1 line-clamp-2" style={{ color: 'var(--foreground-muted)' }}>
                                            {card.content}
                                        </p>
                                    )}
                                    {card.tags.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mt-2">
                                            {card.tags.map((tag) => (
                                                <span
                                                    key={tag}
                                                    className="text-xs px-2 py-0.5 rounded-full"
                                                    style={{
                                                        backgroundColor: 'var(--surface-accent)',
                                                        color: 'var(--accent-primary)',
                                                    }}
                                                >
                                                    {tag}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}
