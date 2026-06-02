import { Loader2, Brain, Wand2, Sparkles } from 'lucide-react';
import {
        ENRICHMENT_PROGRESS_STAGES,
        type EnrichmentProgressStage,
        toProgressEnrichmentStage,
} from '@/lib/semantic';

interface AnalyzingIndicatorProps {
        variant?: 'dark' | 'light' | 'glass';
        accentColor?: string;
        size?: 'sm' | 'md' | 'lg';
        label?: string;
        showStage?: boolean;
        progress?: number;
        serverStage?: string;
}

const STAGES = ENRICHMENT_PROGRESS_STAGES;

const STAGE_ICONS: Record<EnrichmentProgressStage, typeof Loader2> = {
        queued: Loader2,
        scraping: Loader2,
        analyzing: Brain,
        extracting: Wand2,
        finalizing: Sparkles,
};

export function AnalyzingIndicator({
        variant = 'dark',
        accentColor,
        size = 'sm',
        label,
        showStage = false,
        progress,
        serverStage,
}: AnalyzingIndicatorProps) {
        const effectiveShowStage = showStage || !!serverStage;
        const normalizedStage = toProgressEnrichmentStage(serverStage);

        const stageIndex = normalizedStage
                ? Math.max(0, STAGES.findIndex(s => s.name === normalizedStage))
                : progress !== undefined
                        ? Math.min(Math.floor(progress / (100 / STAGES.length)), STAGES.length - 1)
                        : 0;
        const currentStage = STAGES[stageIndex];
        const StageIcon = STAGE_ICONS[currentStage?.name || 'analyzing'] || Brain;

        const effectiveLabel = label || (effectiveShowStage ? currentStage?.label : 'Analyzing');

        const sizeClasses = {
                sm: 'px-2.5 py-1.5 gap-1.5 text-[10px]',
                md: 'px-3 py-2 gap-2 text-xs',
                lg: 'px-4 py-2.5 gap-2.5 text-sm',
        };

        const iconSizes = {
                sm: 'h-3 w-3',
                md: 'h-3.5 w-3.5',
                lg: 'h-4 w-4',
        };

        const variantClasses = {
                dark: 'bg-black/70 text-white border border-white/10',
                light: 'bg-white/90 text-gray-700 border border-gray-200/50 shadow-sm',
                glass: 'bg-white/20 text-white border border-white/20',
        };

        return (
                <div
                        className={`
                                inline-flex items-center rounded-full backdrop-blur-md font-medium
                                ${sizeClasses[size]}
                                ${variantClasses[variant]}
                                analyzing-indicator
                        `}
                        style={{
                                boxShadow: accentColor
                                        ? `0 0 12px ${accentColor}40, inset 0 1px 0 rgba(255,255,255,0.1)`
                                        : undefined,
                        }}
                >
                        <div className="relative">
                                <div
                                        className={`
                                                absolute inset-0 rounded-full animate-ping opacity-30
                                                ${variant === 'light' ? 'bg-gray-500' : 'bg-white'}
                                        `}
                                        style={{ animationDuration: '1.5s' }}
                                />
                                {effectiveShowStage ? (
                                        <StageIcon
                                                className={`${iconSizes[size]} animate-pulse`}
                                                style={{ animationDuration: '1s' }}
                                        />
                                ) : (
                                        <Loader2
                                                className={`${iconSizes[size]} animate-spin`}
                                                style={{ animationDuration: '1s' }}
                                        />
                                )}
                        </div>

                        <span className="relative overflow-hidden">
                                <span className="relative z-10">
                                        {effectiveLabel}
                                </span>
                                <span
                                        className="absolute inset-0 -translate-x-full animate-shimmer-fast bg-gradient-to-r from-transparent via-white/30 to-transparent"
                                        style={{
                                                animationDuration: '2s',
                                                animationIterationCount: 'infinite',
                                        }}
                                />
                        </span>

                        {effectiveShowStage && (
                                <div className="flex gap-0.5 ml-1">
                                        {STAGES.map((_, i) => (
                                                <div
                                                        key={i}
                                                        className={`
                                                                w-1 h-1 rounded-full transition-all duration-300
                                                                ${i <= stageIndex
                                                                        ? variant === 'light' ? 'bg-gray-700' : 'bg-white'
                                                                        : variant === 'light' ? 'bg-gray-300' : 'bg-white/30'
                                                                }
                                                                ${i === stageIndex ? 'scale-125' : ''}
                                                        `}
                                                />
                                        ))}
                                </div>
                        )}
                </div>
        );
}

export default AnalyzingIndicator;
