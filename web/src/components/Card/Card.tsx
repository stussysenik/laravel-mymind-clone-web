/**
 * MyMind Clone - Refactored Card Component (CVA + GSAP + Tachyons)
 */

import { useState, useRef, useEffect, memo, lazy, Suspense } from 'react';
import { Globe, Play, FileText, ShoppingBag, BookOpen, Trash2, RotateCcw, Archive, Film, Users, Volume2, StickyNote } from 'lucide-react';
import { cardStyles, badgeStyles } from '@byoa/ui';
import { useEntranceAnimation } from 'src/lib/motion/gsap';
import gsap from 'gsap';

import { AnalyzingIndicator } from 'src/components/AnalyzingIndicator';
import { TagDisplay, TagShimmerPlaceholder } from 'src/components/TagDisplay';
import type { Card as CardType } from 'src/lib/types';
import { detectPlatform, getPlatformInfo, extractDomain } from 'src/lib/platforms';
import { useWebGPU } from 'src/lib/webgpu/context';
import { decodeHtmlEntities } from 'src/lib/text-utils';
import { getProcessingState } from 'src/lib/enrichment-timing';
import { isCardProcessing } from 'src/components/cards/CardProcessingBadge';
import { PRIORITY_CARD_COUNT } from 'src/lib/image-config';

// Platform-specific cards — lazy-loaded
const TwitterCard = lazy(() => import('src/components/cards/TwitterCard').then(m => ({ default: m.TwitterCard })));
const InstagramCard = lazy(() => import('src/components/cards/InstagramCard').then(m => ({ default: m.InstagramCard })));
const YouTubeCard = lazy(() => import('src/components/cards/YouTubeCard').then(m => ({ default: m.YouTubeCard })));
const MovieCard = lazy(() => import('src/components/cards/MovieCard').then(m => ({ default: m.MovieCard })));
const RedditCard = lazy(() => import('src/components/cards/RedditCard').then(m => ({ default: m.RedditCard })));
const LetterboxdCard = lazy(() => import('src/components/cards/LetterboxdCard').then(m => ({ default: m.LetterboxdCard })));
const GoodreadsCard = lazy(() => import('src/components/cards/GoodreadsCard').then(m => ({ default: m.GoodreadsCard })));
const AmazonCard = lazy(() => import('src/components/cards/AmazonCard').then(m => ({ default: m.AmazonCard })));
const StoryGraphCard = lazy(() => import('src/components/cards/StoryGraphCard').then(m => ({ default: m.StoryGraphCard })));

interface CardProps {
	card: CardType;
	index?: number;
	onDelete?: () => void;
	onArchive?: () => void;
	onRestore?: () => void;
	onClick?: () => void;
}

const TYPE_ICONS = {
	article: FileText,
	image: Globe,
	note: StickyNote,
	product: ShoppingBag,
	book: BookOpen,
	video: Play,
	audio: Volume2,
	social: Users,
	movie: Film,
	website: Globe,
} as const;

export const Card = memo(function Card({ card, index, onDelete, onArchive, onRestore, onClick }: CardProps) {
	const platform = detectPlatform(card.url);
	const sharedProps = { card, index, onDelete, onArchive, onRestore, onClick };

	const platformCard = (() => {
		switch (platform) {
			case 'twitter': return <TwitterCard {...sharedProps} />;
			case 'instagram': return <InstagramCard {...sharedProps} />;
			case 'youtube': return <YouTubeCard {...sharedProps} />;
			case 'reddit': return <RedditCard {...sharedProps} />;
			case 'letterboxd': return <LetterboxdCard {...sharedProps} />;
			case 'imdb': return <MovieCard {...sharedProps} />;
			case 'goodreads': return <GoodreadsCard {...sharedProps} />;
			case 'amazon': return <AmazonCard {...sharedProps} />;
			case 'storygraph': return <StoryGraphCard {...sharedProps} />;
			default: return <GenericCard {...sharedProps} />;
		}
	})();

	if (platform === 'unknown' || !platform) {
		return <GenericCard {...sharedProps} />;
	}

	return <Suspense fallback={<div className="bg-light-gray br2 h-48" />}>{platformCard}</Suspense>;
}, (prev, next) => {
	return prev.card.id === next.card.id
		&& prev.card.imageUrl === next.card.imageUrl
		&& prev.card.title === next.card.title
		&& prev.card.metadata?.enrichedAt === next.card.metadata?.enrichedAt
		&& prev.card.tags === next.card.tags
		&& prev.index === next.index;
});

const GenericCard = memo(function GenericCard({ card, index, onDelete, onArchive, onRestore, onClick }: CardProps) {
	const [imageError, setImageError] = useState(false);
	const [screenshotError, setScreenshotError] = useState(false);
	const articleRef = useRef<HTMLElement>(null);
	const { reportHover } = useWebGPU();
	const isPriority = (index ?? Infinity) < PRIORITY_CARD_COUNT;

	const platformInfo = getPlatformInfo(card.url);
	const domain = extractDomain(card.url);
	const TypeIcon = TYPE_ICONS[card.type as keyof typeof TYPE_ICONS] || Globe;

	// GSAP Animations
	useEntranceAnimation(articleRef, index);
	
	// Interaction
	useEffect(() => {
		const el = articleRef.current;
		if (!el) return;

		const onEnter = () => gsap.to(el, { scale: 1.02, y: -4, duration: 0.3, ease: 'power2.out', boxShadow: '0 10px 20px rgba(0,0,0,0.1)' });
		const onLeave = () => gsap.to(el, { scale: 1, y: 0, duration: 0.3, ease: 'power2.out', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' });
		
		el.addEventListener('mouseenter', onEnter);
		el.addEventListener('mouseleave', onLeave);
		return () => {
			el.removeEventListener('mouseenter', onEnter);
			el.removeEventListener('mouseleave', onLeave);
		};
	}, []);

	const renderVisual = () => {
		const hasValidUrl = card.url && !card.url.startsWith('file:') && !card.url.startsWith('local-');

		if (card.imageUrl && !imageError) {
			return (
				<div className="relative w-full overflow-hidden bg-background-secondary" style={{ aspectRatio: '5/3' }}>
				  <img src={card.imageUrl} alt={card.title || 'Card'} className="db w-full h-full object-cover" loading={isPriority ? "eager" : "lazy"} onError={() => setImageError(true)} />
				  {domain && (
				    <div className={badgeStyles({ theme: 'dark' })}>
				      <Globe className="w-3 h-3 text-foreground-muted" />
				      <span className="text-sm font-medium text-foreground truncate max-w-xs">{domain}</span>
				    </div>
				  )}
				</div>			);
		}

		if (hasValidUrl && !screenshotError) {
			const screenshotUrl = `https://api.microlink.io/?url=${encodeURIComponent(card.url!)}&screenshot=true&meta=false&embed=screenshot.url`;
			return (
				<div className="relative aspect-ratio--16x9 w-100 overflow-hidden bg-near-white">
					<img src={screenshotUrl} alt="Preview" className="db w-100 h-100 object-cover opacity-90 relative z-1" loading="lazy" onError={() => setScreenshotError(true)} />
					<div className={badgeStyles({ theme: 'dark' })}>
						<Globe className="w3 h3 white-80" />
						<span className="f7 fw5 white truncate mw4">{domain || 'Website'}</span>
					</div>
				</div>
			);
		}

		return (
			<div className="aspect-ratio--16x9 w-100 flex items-center justify-center bg-light-gray">
				<TypeIcon className="h3 w3 light-silver" />
			</div>
		);
	};

	return (
		<article
			ref={articleRef as any}
			onClick={onClick}
			className={cardStyles({ platform: (platformInfo.name.toLowerCase() as any) || 'generic' })}
			onPointerEnter={() => {
				if (articleRef.current) {
					const rect = articleRef.current.getBoundingClientRect();
					reportHover({ x: rect.x, y: rect.y, width: rect.width, height: rect.height });
				}
			}}
			onPointerLeave={() => reportHover(null)}
		>
			{renderVisual()}
			<div className="pa3 flex flex-col gap-2">
				{card.title && <h3 className="f6 fw6 dark-gray mb0 line-clamp-2">{decodeHtmlEntities(card.title)}</h3>}
				{card.metadata.summary && <p className="f7 gray line-clamp-2">{decodeHtmlEntities(card.metadata.summary)}</p>}
				<div className="mt-auto pt2 flex items-center justify-between bt b--light-gray">
					{domain && <span className="f7 blue truncate">{domain}</span>}
					<div className="flex gap-2">
						{onArchive && (
							<button 
								onClick={(e) => { e.stopPropagation(); onArchive(); }} 
								className="pa2 br2 bg-near-white hover-bg-light-yellow bn pointer transition-colors"
								aria-label="Archive"
							>
								<Archive size={14} className="orange" />
							</button>
						)}
						{onDelete && (
							<button 
								onClick={(e) => { e.stopPropagation(); onDelete(); }} 
								className="pa2 br2 bg-near-white hover-bg-light-red bn pointer transition-colors"
								aria-label="Delete"
							>
								<Trash2 size={14} className="red" />
							</button>
						)}
						{onRestore && (
							<button 
								onClick={(e) => { e.stopPropagation(); onRestore(); }} 
								className="pa2 br2 bg-near-white hover-bg-light-green bn pointer transition-colors"
								aria-label="Restore"
							>
								<RotateCcw size={14} className="green" />
							</button>
						)}
					</div>
				</div>
			</div>
			
			{/* Processing Indicator */}
			{(() => {
				const processingState = getProcessingState(card.metadata);
				if (processingState === 'idle') return null;
				return (
					<div className="absolute top-1 left-1 z-10">
						<AnalyzingIndicator variant="dark" accentColor={platformInfo.color} size="sm" showStage serverStage={card.metadata?.enrichmentStage} />
					</div>
				);
			})()}
		</article>
	);
});

export default Card;
