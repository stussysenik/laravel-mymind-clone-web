import type { CardMetadata } from '@/lib/types';
import { getProcessingState } from '@/lib/semantic';
import { AnalyzingIndicator } from '@/Components/AnalyzingIndicator';

interface CardProcessingBadgeProps {
        cardId: string;
        metadata?: CardMetadata;
        createdAt: string;
        accentColor: string;
        variant?: 'dark' | 'light' | 'glass';
        size?: 'sm' | 'md' | 'lg';
        className?: string;
}

export function CardProcessingBadge({
        metadata,
        accentColor,
        variant = 'dark',
        size = 'sm',
        className = 'absolute left-2 top-2 z-20',
}: CardProcessingBadgeProps) {
        const processingState = getProcessingState(metadata);

        if (processingState === 'idle') return null;

        return (
                <div className={className}>
                        <AnalyzingIndicator
                                variant={variant}
                                accentColor={accentColor}
                                size={size}
                                showStage
                                serverStage={metadata?.enrichmentStage as string}
                        />
                </div>
        );
}

export function isCardProcessing(metadata?: CardMetadata): boolean {
        return getProcessingState(metadata) !== 'idle';
}

export default CardProcessingBadge;
