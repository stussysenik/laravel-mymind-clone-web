import { User } from 'lucide-react';
import { useState } from 'react';

interface AuthorDisplayProps {
        name?: string;
        handle?: string;
        avatarUrl?: string;
        size?: 'sm' | 'md' | 'lg';
        platform?: 'twitter' | 'instagram' | 'youtube' | 'reddit' | 'tiktok' | 'default';
        className?: string;
        showAtSymbol?: boolean;
        handlePrefix?: string;
}

const sizeConfig = {
        sm: {
                avatar: 'h-6 w-6',
                avatarImg: 24,
                name: 'text-sm',
                handle: 'text-xs',
                icon: 'h-3 w-3',
                gap: 'gap-2',
        },
        md: {
                avatar: 'h-8 w-8',
                avatarImg: 32,
                name: 'text-sm',
                handle: 'text-xs',
                icon: 'h-4 w-4',
                gap: 'gap-2',
        },
        lg: {
                avatar: 'h-10 w-10',
                avatarImg: 40,
                name: 'text-base',
                handle: 'text-sm',
                icon: 'h-5 w-5',
                gap: 'gap-3',
        },
};

const platformColors = {
        twitter: 'bg-black text-white',
        instagram: 'bg-gradient-to-br from-purple-500 via-pink-500 to-orange-400 text-white',
        youtube: 'bg-red-600 text-white',
        reddit: 'bg-[#FF4500] text-white',
        tiktok: 'bg-black text-white',
        default: 'bg-gray-200 text-gray-600',
};

export function AuthorDisplay({
        name,
        handle,
        avatarUrl,
        size = 'md',
        platform = 'default',
        className = '',
        showAtSymbol = true,
        handlePrefix = '',
}: AuthorDisplayProps) {
        const [imageError, setImageError] = useState(false);
        const config = sizeConfig[size];

        const displayName = name || handle || 'Unknown';
        const displayHandle = handle ? `${handlePrefix}${showAtSymbol ? '@' : ''}${handle}` : '';

        const showHandle = displayHandle && displayName.toLowerCase() !== handle?.toLowerCase();

        return (
                <div className={`flex items-center ${config.gap} ${className}`}>
                        <div className={`relative ${config.avatar} flex-shrink-0 overflow-hidden rounded-full`}>
                                {avatarUrl && !imageError ? (
                                        <img
                                                src={avatarUrl}
                                                alt={`${displayName}'s avatar`}
                                                width={config.avatarImg}
                                                height={config.avatarImg}
                                                className="object-cover rounded-full"
                                                onError={() => setImageError(true)}
                                        />
                                ) : (
                                        <div className={`flex h-full w-full items-center justify-center rounded-full ${platformColors[platform]}`}>
                                                <User className={config.icon} />
                                        </div>
                                )}
                        </div>

                        <div className="flex flex-col min-w-0">
                                <span className={`font-medium text-[var(--foreground)] truncate ${config.name}`}>
                                        {displayName}
                                </span>
                                {showHandle && (
                                        <span className={`text-[var(--foreground-muted)] truncate ${config.handle}`}>
                                                {displayHandle}
                                        </span>
                                )}
                        </div>
                </div>
        );
}

export default AuthorDisplay;
