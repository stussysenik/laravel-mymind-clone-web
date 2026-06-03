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

        // A card the user explicitly added is NEVER silently archived. Instead we
        // record completeness as a first-class status: a fully-previewed card is
        // 'complete' immediately; anything missing metadata enters 'processing'
        // while enrichment runs (and the self-healing sweep retries) until it
        // either graduates to 'complete' or settles as 'incomplete'.
        $completeness = Card::determineStatus([
            'type' => $platformType,
            'title' => $resolvedTitle,
            'content' => $resolvedContent,
            'image_url' => $resolvedImageUrl,
        ]);
        $willEnrich = $platformType !== 'note' && $url;
        $status = $completeness === 'complete'
            ? 'complete'
            : ($willEnrich ? 'processing' : 'incomplete');

        $metadata = [
            'embedding_stored' => false,
            'processing' => $status === 'processing',
            'enrichment_stage' => $scraped ? 'scraped' : 'pending',
            'platform' => $platform['id'] ?? 'unknown',
            'preview_source' => $scraped ? 'scraper' : 'none',
        ];

        $card = Card::create([
            'user_id' => $userId,
            'type' => $platformType,
            'status' => $status,
            'title' => $resolvedTitle ?? '',
            'content' => $resolvedContent,
            'url' => $url,
            'image_url' => $resolvedImageUrl,
            'metadata' => $metadata,
            'tags' => $tags,
        ]);

        if (! $willEnrich) {
            return $card;
        }

        try {
            dispatch(new EnrichCardJob($card->id))->onQueue('enrichment');
        } catch (\Throwable $e) {
            Log::warning('[SaveCard] Failed to dispatch enrichment job: ' . $e->getMessage());
            // Enrichment won't run, so settle the card at its true completeness
            // rather than leaving it stuck in 'processing'. The autocomplete
            // sweep will retry it later.
            $card->update([
                'status' => $completeness,
                'metadata' => array_merge($card->metadata ?? [], [
                    'processing' => false,
                    'enrichment_error' => 'Queue dispatch failed: ' . $e->getMessage(),
                ]),
            ]);
        }

        return $card;
    }
}
