<?php

namespace App\Services;

use App\Jobs\CaptureScreenshotJob;
use App\Jobs\GenerateEmbeddingJob;
use App\Models\Card;

class EnrichmentService
{
    public function process(Card $card): void
    {
        // Own the card's lifecycle for the duration of enrichment: mark it
        // 'processing' up front so the feed/sweep know it's in flight, and
        // graduate (or settle) its status at the end.
        $card->update(['status' => 'processing']);

        $meta = $card->metadata ?? [];
        $alreadyScraped = ($meta['preview_source'] ?? null) === 'scraper';

        $scraped = null;
        if ($card->url && ! $alreadyScraped) {
            $card->update([
                'metadata' => array_merge($card->metadata ?? [], [
                    'enrichment_stage' => 'scraping',
                ]),
            ]);

            try {
                $scraped = app(ScraperService::class)->scrape($card->url);
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::warning('[Enrichment] Scrape failed: ' . $e->getMessage());
            }

            if ($scraped && empty($card->title) && isset($scraped['title'])) {
                $card->update(['title' => $scraped['title']]);
            }
            if ($scraped && empty($card->image_url) && isset($scraped['image_url'])) {
                $card->update(['image_url' => $scraped['image_url']]);
            }
            if ($scraped && empty($card->content) && isset($scraped['description'])) {
                $card->update(['content' => $scraped['description']]);
            }
        }

        $hasImage = ! empty($card->image_url);

        $card->update([
            'metadata' => array_merge($card->metadata ?? [], [
                'enrichment_stage' => 'analyzing',
            ]),
        ]);

        $result = app(ClassificationService::class)->classify($card);

        if ($result) {
            $updateData = [];

            if (isset($result['type'])) {
                $updateData['type'] = $result['type'];
            }

            if (isset($result['title']) && $this->shouldUpdateTitle($card)) {
                $updateData['title'] = $result['title'];
                $updateData['title_confidence'] = $result['title_confidence'] ?? null;
            }

            if (isset($result['tags'])) {
                $existing = $card->tags ?? [];
                $updateData['tags'] = app(TagService::class)->merge($existing, $result['tags']);
                $updateData['tag_confidence'] = $result['tag_confidence'] ?? null;
            }

            if (isset($result['summary'])) {
                $metadata = $card->metadata ?? [];
                $metadata['summary'] = $result['summary'];
                $updateData['metadata'] = $metadata;
            }

            if (! empty($updateData)) {
                $card->update($updateData);
            }
        }

        $card->update([
            'metadata' => array_merge($card->metadata ?? [], [
                'enrichment_stage' => 'embedding',
            ]),
        ]);

        try {
            dispatch(new GenerateEmbeddingJob($card->id))->onQueue('embeddings');
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning('[Enrichment] Embedding job dispatch failed: ' . $e->getMessage());
        }

        if ($card->url && ! $hasImage) {
            try {
                dispatch(new CaptureScreenshotJob($card->id, $card->url))->onQueue('screenshots');
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::warning('[Enrichment] Screenshot job dispatch failed: ' . $e->getMessage());
            }
        }

        // Graduate to 'complete' if enrichment filled the required metadata,
        // otherwise settle as 'incomplete' so the autocomplete sweep can retry.
        $card->refresh();
        $finalStatus = Card::determineStatus([
            'type' => $card->type,
            'title' => $card->title,
            'content' => $card->content,
            'image_url' => $card->image_url,
        ]);

        $card->update([
            'status' => $finalStatus,
            'metadata' => array_merge($card->metadata ?? [], [
                'processing' => false,
                'enrichment_stage' => 'complete',
            ]),
        ]);
    }

    private function shouldUpdateTitle(Card $card): bool
    {
        if (! $card->title) {
            return true;
        }

        $weakTitles = ['untitled', 'home', 'new tab', 'page', 'link', 'no title'];
        if (in_array(mb_strtolower(trim($card->title)), $weakTitles, true)) {
            return true;
        }

        if (mb_strlen($card->title) < 5) {
            return true;
        }

        return false;
    }
}
