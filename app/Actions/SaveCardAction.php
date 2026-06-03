<?php

namespace App\Actions;

use App\Jobs\EnrichCardJob;
use App\Models\Card;
use App\Services\PlatformService;
use App\Services\ScraperService;
use Illuminate\Support\Facades\Log;

class SaveCardAction
{
    public function execute(string $userId, string $url, string $type = 'link', ?string $title = null, ?string $content = null, array $tags = [], ?string $imageUrl = null): Card
    {
        $scraped = null;

        if ($type !== 'note' && $url) {
            try {
                $scraped = app(ScraperService::class)->scrape($url);
            } catch (\Throwable $e) {
                Log::warning('[SaveCard] Scrape failed for ' . $url . ': ' . $e->getMessage());
            }
        }

        $platform = $url ? app(PlatformService::class)->detect($url) : null;
        // Stored type must satisfy the cards_type_check DB constraint. Platform-specific
        // rendering (Twitter/Instagram cards) is resolved from the URL on the client via
        // detectPlatform(), so social platforms persist as the allowed 'social' type.
        $platformType = match ($platform['id'] ?? null) {
            'twitter', 'instagram' => 'social',
            'youtube' => 'video',
            'reddit' => 'social',
            'spotify' => 'audio',
            'imdb', 'letterboxd' => 'movie',
            'amazon' => 'product',
            'goodreads', 'storygraph' => 'book',
            'github' => 'article',
            default => $type !== 'note' ? 'website' : 'note',
        };

        $resolvedTitle = $title ?? $scraped['title'] ?? null;
        $resolvedImageUrl = $imageUrl ?? $scraped['image_url'] ?? null;
        $resolvedContent = $content ?? $scraped['description'] ?? '';
        $hasPreview = $resolvedImageUrl !== null || $resolvedTitle !== null || $type === 'note';

        $metadata = [
            'embedding_stored' => false,
            'processing' => false,
            'enrichment_stage' => $scraped ? 'scraped' : 'pending',
            'auto_archived' => $hasPreview ? false : true,
            'platform' => $platform['id'] ?? 'unknown',
            'preview_source' => $scraped ? 'scraper' : 'none',
        ];

        $card = Card::create([
            'user_id' => $userId,
            'type' => $platformType,
            'title' => $resolvedTitle ?? '',
            'content' => $resolvedContent,
            'url' => $url,
            'image_url' => $resolvedImageUrl,
            'metadata' => $metadata,
            'tags' => $tags,
            'archived_at' => $hasPreview ? null : now(),
        ]);

        try {
            dispatch(new EnrichCardJob($card->id))->onQueue('enrichment');
        } catch (\Throwable $e) {
            Log::warning('[SaveCard] Failed to dispatch enrichment job: ' . $e->getMessage());
            $card->update([
                'metadata' => array_merge($card->metadata ?? [], [
                    'enrichment_error' => 'Queue dispatch failed: ' . $e->getMessage(),
                ]),
            ]);
        }

        return $card;
    }
}
