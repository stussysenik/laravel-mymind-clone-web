<?php

namespace App\Services\AI\Providers;

use App\Contracts\AIProvider;

class GeminiProvider implements AIProvider
{
    private string $apiKey;
    private string $embedModel;
    private int $timeout;

    public function __construct()
    {
        $config = config('ai.providers.gemini');
        $this->apiKey = $config['api_key'] ?? '';
        $this->embedModel = $config['embed_model'];
        $this->timeout = $config['timeout'];
    }

    public function isAvailable(): bool
    {
        return ! empty($this->apiKey);
    }

    public function name(): string
    {
        return 'gemini';
    }

    public function classify(array $input): array
    {
        return [
            'type' => 'link',
            'title' => null,
            'summary' => null,
            'tags' => [],
            'title_confidence' => 0.1,
            'description_confidence' => null,
            'tag_confidence' => 0.2,
        ];
    }

    public function embed(string $text): ?array
    {
        $payload = [
            'model' => "models/{$this->embedModel}",
            'content' => ['parts' => [['text' => $text]]],
        ];

        $response = $this->postJson(
            "https://generativelanguage.googleapis.com/v1beta/models/{$this->embedModel}:embedContent?key={$this->apiKey}",
            $payload
        );

        if ($response && isset($response['embedding']['values'])) {
            return $response['embedding']['values'];
        }

        return $this->fallbackEmbedding($text);
    }

    private function fallbackEmbedding(string $text): ?array
    {
        $dim = config('ai.embedding.dimension', 1536);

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
                'timeout' => $this->timeout,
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
