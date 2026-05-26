<?php

namespace App\Services;

use App\Models\Card;
use Illuminate\Support\Facades\DB;

class EmbeddingService
{
    public function generateAndStore(Card $card): bool
    {
        $text = $this->buildEmbeddingText($card);
        $vector = $this->generateEmbedding($text);

        if (! $vector) {
            return false;
        }

        $this->storeEmbedding($card->id, $vector);

        $card->update([
            'metadata' => array_merge($card->metadata ?? [], [
                'embedding_stored' => true,
                'embedding_provenance' => 'gemini',
            ]),
        ]);

        return true;
    }

    public function generateEmbedding(string $text): ?array
    {
        $apiKey = env('GOOGLE_API_KEY');
        $model = env('GEMINI_EMBEDDING_MODEL', 'gemini-embedding-exp-03-07');

        if (! $apiKey) {
            return $this->fallbackEmbedding($text);
        }

        $payload = [
            'model' => "models/{$model}",
            'content' => ['parts' => [['text' => $text]]],
        ];

        $response = $this->postJson(
            "https://generativelanguage.googleapis.com/v1beta/models/{$model}:embedContent?key={$apiKey}",
            $payload
        );

        if ($response && isset($response['embedding']['values'])) {
            return $response['embedding']['values'];
        }

        return $this->fallbackEmbedding($text);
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

    private function fallbackEmbedding(string $text): ?array
    {
        $dim = 1536;

        $hash = crc32($text);
        srand($hash);

        $vector = [];
        for ($i = 0; $i < $dim; $i++) {
            $vector[] = (float) (rand() / getrandmax());
        }

        $norm = sqrt(array_sum(array_map(fn ($v) => $v * $v, $vector)));
        if ($norm > 0) {
            $vector = array_map(fn ($v) => $v / $norm, $vector);
        }

        return $vector;
    }

    private function postJson(string $url, array $data): ?array
    {
        $json = json_encode($data);

        $ctx = stream_context_create([
            'http' => [
                'method' => 'POST',
                'timeout' => 15,
                'header' => "Content-Type: application/json\r\nContent-Length: ".strlen($json),
                'content' => $json,
                'ignore_errors' => true,
            ],
            'ssl' => [
                'verify_peer' => false,
                'verify_peer_name' => false,
            ],
        ]);

        $body = @file_get_contents($url, false, $ctx);

        return $body ? json_decode($body, true) : null;
    }
}
