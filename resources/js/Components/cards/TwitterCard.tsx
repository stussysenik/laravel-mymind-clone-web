/**
 * MyMind Clone - Twitter/X Card Component
 */

import { Globe } from 'lucide-react';
import { StackIcon } from '@radix-ui/react-icons';
import { useState } from 'react';
import type { Card } from '@/lib/types';
import { TagDisplay, TagShimmerPlaceholder } from '@/Components/TagDisplay';
import { decodeHtmlEntities } from '@/lib/text-utils';
import { CardProcessingBadge, isCardProcessing } from './CardProcessingBadge';
import { PRIORITY_CARD_COUNT } from '@/lib/image-config';
import { CardActions, ExternalLinkButton } from './CardActions';

interface TwitterCardProps {
        card: Card;
        index?: number;
        onDelete?: () => void;
        onArchive?: () => void;
        onRestore?: () => void;
        onClick?: () => void;
}

export function TwitterCard({ card, index, onDelete, onArchive, onRestore, onClick }: TwitterCardProps) {
        const [isHovered, setIsHovered] = useState(false);
        const [imageError, setImageError] = useState(false);
        const isPriority = (index ?? Infinity) < PRIORITY_CARD_COUNT;
        
        const authorName = card.metadata.authorName || card.metadata.author || '';
        const authorHandle = card.metadata.authorHandle || '';
        const authorAvatar = card.metadata.authorAvatar || '';
        const tweetText = decodeHtmlEntities(card.content || card.title || '');
        const tweetImages = card.metadata.images as string[] | undefined;
        const imageCount = tweetImages?.length ?? (card.imageUrl ? 1 : 0);
        const hasImage = card.imageUrl && !imageError;

        return (
                <article
                        className={`relative flex flex-col overflow-hidden rounded-[var(--radius-md)] bg-[var(--surface-card)] card-shadow border-l-[3px] border-black ${onClick ? 'cursor-pointer' : ''}`}
                        onClick={onClick}
                        onMouseEnter={() => setIsHovered(true)}
                        onMouseLeave={() => setIsHovered(false)}
                >
                        <div className="flex items-start justify-between gap-3 p-3 pb-2">
                                {card.url && (
                                        <div className="flex-shrink-0 flex items-center gap-1.5 rounded-md bg-black/80 px-2 py-1">
                                                <Globe className="w-3 h-3 text-white/80 flex-shrink-0" />
                                                <span className="text-xs font-medium text-white">
                                                        {new URL(card.url).hostname.replace('www.', '')}
                                                </span>
                                        </div>
                                )}
                                <div className="flex items-center gap-2 min-w-0">
                                        <div className="flex flex-col items-end min-w-0">
                                                <span className="text-sm font-medium text-[var(--foreground)] truncate max-w-[140px]">
                                                        {authorName || authorHandle || 'Unknown'}
                                                </span>
                                                {authorHandle && (
                                                        <span className="text-xs text-[var(--foreground-muted)] truncate max-w-[140px]">
                                                                @{authorHandle}
                                                        </span>
                                                )}
                                        </div>
                                        {authorAvatar ? (
                                                <img
                                                        src={authorAvatar}
                                                        alt={authorName || 'Author'}
                                                        width={36}
                                                        height={36}
                                                        className="rounded-full object-cover flex-shrink-0"
                                                />
                                        ) : (
                                                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-black flex-shrink-0">
                                                        <svg className="h-4 w-4 text-white" viewBox="0 0 24 24" fill="currentColor">
                                                                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                                                        </svg>
                                                </div>
                                        )}
                                </div>
                        </div>

                        <div className="px-3 pb-2">
                                <p className="text-sm text-[var(--foreground)] leading-relaxed whitespace-pre-wrap">
                                        {tweetText}
                                </p>
                        </div>

                        {hasImage && (
                                <div
                                        className="relative aspect-video w-full overflow-hidden border-t border-[var(--border-default)]"
                                        style={{ backgroundColor: card.metadata?.colors?.[0] || 'rgb(243, 244, 246)' }}
                                >
                                        <img
                                                src={card.imageUrl!}
                                                alt="Tweet media"
                                                className="object-cover w-full h-full"
                                                loading={isPriority ? "eager" : "lazy"}
                                                onError={() => setImageError(true)}
                                        />
                                        {imageCount > 1 && (
                                                <div className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 backdrop-blur-sm">
                                                        <StackIcon className="h-3 w-3 text-white" />
                                                        <span className="text-[10px] font-medium text-white">{imageCount}</span>
                                                </div>
                                        )}
                                </div>
                        )}

                        <div className="flex flex-col gap-1 p-3">
                                <div className="text-xs text-[var(--foreground-muted)]">
                                        Added {new Date(card.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                </div>

                                {card.tags && card.tags.length > 0 ? (
                                        <TagDisplay tags={card.tags} className="mt-2 pt-2 border-t border-[var(--border-default)]" />
                                ) : isCardProcessing(card.metadata) ? (
                                        <TagShimmerPlaceholder className="mt-2 pt-2 border-t border-[var(--border-default)]" />
                                ) : null}
                        </div>

                        <CardProcessingBadge
                                cardId={card.id}
                                metadata={card.metadata}
                                createdAt={card.createdAt}
                                accentColor="#000000"
                        />

                        {card.url && (
                                <ExternalLinkButton url={card.url} variant="light" position="bottom-right" />
                        )}

                        <CardActions
                                isHovered={isHovered}
                                onArchive={onArchive}
                                onDelete={onDelete}
                                onRestore={onRestore}
                        />
                </article>
        );
}

export default TwitterCard;
