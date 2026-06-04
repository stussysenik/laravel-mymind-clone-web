/**
 * MyMind Clone - Instagram Card Component
 */

import { Globe } from 'lucide-react';
import { useState } from 'react';
import type { Card } from '@/lib/types';
import { TagDisplay, TagShimmerPlaceholder } from '@/Components/TagDisplay';
import { AuthorDisplay } from '@/Components/AuthorDisplay';
import { CardProcessingBadge, isCardProcessing } from './CardProcessingBadge';
import { PRIORITY_CARD_COUNT } from '@/lib/image-config';
import { CardActions, ExternalLinkButton } from './CardActions';

interface InstagramCardProps {
        card: Card;
        index?: number;
        onDelete?: () => void;
        onArchive?: () => void;
        onRestore?: () => void;
        onClick?: () => void;
}

export function InstagramCard({ card, index, onDelete, onArchive, onRestore, onClick }: InstagramCardProps) {
        const [isHovered, setIsHovered] = useState(false);
        const [imageError, setImageError] = useState(false);
        const isPriority = (index ?? Infinity) < PRIORITY_CARD_COUNT;

        const authorName = card.metadata.authorName || card.metadata.author || '';
        const authorHandle = card.metadata.authorHandle || '';
        const authorAvatar = card.metadata.authorAvatar || '';

        return (
                <article
                        className={`relative flex flex-col overflow-hidden rounded-[var(--radius-md)] bg-[var(--surface-card)] card-shadow border-l-[3px] border-pink-500 ${onClick ? 'cursor-pointer' : ''}`}
                        onClick={onClick}
                        onMouseEnter={() => setIsHovered(true)}
                        onMouseLeave={() => setIsHovered(false)}
                >
                        <div className="relative aspect-square w-full overflow-hidden bg-gray-100" style={{ backgroundColor: card.metadata?.colors?.[0] || undefined }}>
                                {card.imageUrl && !imageError ? (
                                        <img
                                                src={card.imageUrl}
                                                alt={card.title || 'Instagram post'}
                                                className="object-cover w-full h-full"
                                                loading={isPriority ? "eager" : "lazy"}
                                                onError={() => setImageError(true)}
                                        />
                                ) : (
                                        <div className="flex h-full w-full items-center justify-center">
                                                <Globe className="h-12 w-12 text-pink-500/20" />
                                        </div>
                                )}

                                <CardProcessingBadge
                                        cardId={card.id}
                                        metadata={card.metadata}
                                        createdAt={card.createdAt}
                                        accentColor="#E1306C"
                                        variant="dark"
                                />

                                {card.url && (
                                        <ExternalLinkButton url={card.url} variant="dark" position="bottom-right" />
                                )}

                                <CardActions
                                        isHovered={isHovered}
                                        onArchive={onArchive}
                                        onDelete={onDelete}
                                        onRestore={onRestore}
                                        variant="dark"
                                />
                        </div>

                        <div className="p-3">
                                <div className="mb-2">
                                        <AuthorDisplay
                                                name={authorName || authorHandle}
                                                handle={authorHandle}
                                                avatarUrl={authorAvatar}
                                                platform="instagram"
                                                size="sm"
                                        />
                                </div>

                                {card.title && (
                                        <h3 className="text-sm font-medium text-[var(--foreground)] line-clamp-2 leading-snug mb-1">
                                                {card.title}
                                        </h3>
                                )}

                                {card.content && !card.title && (
                                        <p className="text-sm text-[var(--foreground-muted)] line-clamp-3">
                                                {card.content}
                                        </p>
                                )}

                                <div className="mt-2 text-xs text-[var(--foreground-muted)]">
                                        Added {new Date(card.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                </div>

                                {card.tags && card.tags.length > 0 ? (
                                        <TagDisplay tags={card.tags} className="mt-2 pt-2 border-t border-[var(--border-default)]" />
                                ) : isCardProcessing(card.metadata) ? (
                                        <TagShimmerPlaceholder className="mt-2 pt-2 border-t border-[var(--border-default)]" />
                                ) : null}
                        </div>
                </article>
        );
}

export default InstagramCard;
