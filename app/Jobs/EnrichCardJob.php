<?php

namespace App\Jobs;

use App\Models\Card;
use App\Services\EnrichmentService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class EnrichCardJob implements ShouldQueue
{
    use Queueable;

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

    public function tags(): array
    {
        return ['enrichment', 'card:'.$this->cardId];
    }
}
