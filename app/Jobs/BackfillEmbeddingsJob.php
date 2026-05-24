<?php

namespace App\Jobs;

use App\Models\Card;
use App\Services\EmbeddingService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Queue\InteractsWithQueue;

class BackfillEmbeddingsJob implements ShouldQueue
{
    use Queueable;

    public int $limit;

    public function __construct(int $limit = 50)
    {
        $this->limit = $limit;
    }

    public function handle(EmbeddingService $embeddings): void
    {
        $cards = Card::query()
            ->where(function ($q) {
                $q->whereNull('metadata->embedding_stored')
                  ->orWhere('metadata->embedding_stored', false);
            })
            ->limit($this->limit)
            ->get();

        foreach ($cards as $card) {
            dispatch(new GenerateEmbeddingJob($card->id))->onQueue('embeddings');
        }
    }

    public function tags(): array
    {
        return ['embeddings', 'backfill'];
    }
}
