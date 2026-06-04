<?php

namespace App\Actions;

use App\Jobs\EnrichCardJob;
use App\Models\Card;
use App\Services\PlatformService;
use App\Support\UrlNormalizer;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Log;

class SaveCardAction
{
    public function execute(string $userId, string $url, string $type = 'link', ?string $title = null, ?string $content = null, array $tags = [], ?string $imageUrl = null): Card
    {
        // Idempotency: a save is a pure function of (user, normalized url). Repeat
        // submits, queue retries, and offline replays all converge to a single
        // card. Notes carry no URL identity, so they are never deduped.
        $idempotencyKey = ($type !== 'note' && $url)
            ? UrlNormalizer::key($userId, $url)
            : null;

        if ($idempotencyKey && $existing = $this->findByKey($userId, $idempotencyKey)) {
            return $existing;
        }

        // PlatformService::detect is local pattern-matching (no network).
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

        // The save endpoint is a fast, durable acknowledgment — it performs NO
        // blocking network I/O. Scraping, screenshotting, and classification all
        // run inside EnrichCardJob, so the request returns immediately and the
        // work survives the client disconnecting. A freshly added link therefore
        // starts with only what the caller passed (usually nothing) and enters
        // 'processing' until enrichment graduates it.
        $resolvedTitle = $title;
        $resolvedImageUrl = $imageUrl;
        $resolvedContent = $content ?? '';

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
            'enrichment_stage' => 'pending',
            'platform' => $platform['id'] ?? 'unknown',
            'preview_source' => 'none',
        ];

        try {
            $card = Card::create([
                'user_id' => $userId,
                'type' => $platformType,
                'status' => $status,
                'title' => $resolvedTitle ?? '',
                'content' => $resolvedContent,
                'url' => $url,
                'image_url' => $resolvedImageUrl,
                'idempotency_key' => $idempotencyKey,
                'metadata' => $metadata,
                'tags' => $tags,
            ]);
        } catch (QueryException $e) {
            // A concurrent duplicate won the unique-index race; return the winner.
            if ($idempotencyKey && $winner = $this->findByKey($userId, $idempotencyKey)) {
                return $winner;
            }
            throw $e;
        }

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

    private function findByKey(string $userId, string $idempotencyKey): ?Card
    {
        return Card::query()
            ->where('user_id', $userId)
            ->where('idempotency_key', $idempotencyKey)
            ->first();
    }
}
