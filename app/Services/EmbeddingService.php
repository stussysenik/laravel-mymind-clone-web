<?php

namespace App\Services;

use App\Models\Card;
use App\Services\AI\ProviderRouter;
use Illuminate\Support\Facades\DB;

class EmbeddingService
{
    public function generateAndStore(Card $card): bool
    {
        $text = $this->buildEmbeddingText($card);
        $vector = app(ProviderRouter::class)->embed($text);

        if (! $vector) {
            return false;
        }

        $this->storeEmbedding($card->id, $vector);

        $card->update([
            'metadata' => array_merge($card->metadata ?? [], [
                'embedding_stored' => true,
                'embedding_provenance' => 'nim',
            ]),
        ]);

        return true;
    }

    private function buildEmbeddingText(Card $card): string
    {
        return implode(' ', array_filter([
            $card->title,
            strip_tags($card->content ?? ''),
            implode(' ', $card->tags ?? []),
            $card->metadata['summary'] ?? '',
            $card->metadata['author'] ?? '',
        ]));
    }

    private function storeEmbedding(string $cardId, array $vector): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $vectorJson = json_encode($vector);
            DB::update('UPDATE cards SET embedding = ?::vector WHERE id = ?', [$vectorJson, $cardId]);
        }
    }
}
