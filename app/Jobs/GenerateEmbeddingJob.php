<?php

namespace App\Jobs;

use App\Models\Card;
use App\Services\EmbeddingService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class GenerateEmbeddingJob implements ShouldQueue
{
    use Queueable;

    public string $cardId;

    public function __construct(string $cardId)
    {
        $this->cardId = $cardId;
    }

    public function handle(EmbeddingService $embeddings): void
    {
        $card = Card::find($this->cardId);
        if (! $card) {
            return;
        }

        $embeddings->generateAndStore($card);
    }

    public function tags(): array
    {
        return ['embeddings', 'card:'.$this->cardId];
    }
}
