<?php

namespace App\Jobs;

use App\Models\Card;
use App\Services\EnrichmentService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class EnrichCardJob implements ShouldQueue
{
    use Queueable;

    /** Retry transient enrichment failures (network, rate limits) with backoff. */
    public int $tries = 3;

    /** @var array<int,int> Seconds to wait between retries. */
    public array $backoff = [10, 30, 60];

    /** Hard cap so a wedged scrape can't hold a worker thread indefinitely. */
    public int $timeout = 60;

    public string $cardId;

    public function __construct(string $cardId)
    {
        $this->cardId = $cardId;
    }

    public function handle(EnrichmentService $enrichment): void
    {
        $card = Card::find($this->cardId);
        if (! $card) {
            return;
        }

        $enrichment->process($card);
    }

    /**
     * Clean up after a permanently-failed job: never leave a card wedged in
     * 'processing'. Settle it at its true completeness so the autocomplete
     * sweep can pick it up again later.
     */
    public function failed(\Throwable $e): void
    {
        $card = Card::find($this->cardId);
        if (! $card) {
            return;
        }

        $card->update([
            'status' => Card::determineStatus([
                'type' => $card->type,
                'title' => $card->title,
                'content' => $card->content,
                'image_url' => $card->image_url,
            ]),
            'metadata' => array_merge($card->metadata ?? [], [
                'processing' => false,
                'enrichment_error' => $e->getMessage(),
            ]),
        ]);
    }

    public function tags(): array
    {
        return ['enrichment', 'card:'.$this->cardId];
    }
}
