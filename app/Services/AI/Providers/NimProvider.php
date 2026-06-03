<?php

namespace App\Services\AI\Providers;

use App\Contracts\AIProvider;

class NimProvider implements AIProvider
{
    private string $apiKey;
    private string $baseUrl;
    private string $classifyModel;
    private string $embedModel;
    private int $timeout;

    public function __construct()
    {
        $config = config('ai.providers.nim');
        $this->apiKey = $config['api_key'] ?? '';
        $this->baseUrl = $config['base_url'];
        $this->classifyModel = $config['classify_model'];
        $this->embedModel = $config['embed_model'];
        $this->timeout = $config['timeout'];
    }

    public function isAvailable(): bool
    {
        return ! empty($this->apiKey);
    }

    public function name(): string
    {
        return 'nim';
    }

    public function classify(array $input): array
    {
        $prompt = sprintf(
            "Title: %s\nURL: %s\nContent: %s",
            $input['title'] ?? '',
            $input['url'] ?? '',
            mb_substr($input['content'] ?? '', 0, 2000)
        );

        $payload = [
            'model' => $this->classifyModel,
            'messages' => [
                ['role' => 'system', 'content' => config('ai.classification.system_prompt')],
                ['role' => 'user', 'content' => $prompt],
            ],
            'temperature' => config('ai.classification.temperature', 0.1),
            'max_tokens' => config('ai.classification.max_tokens', 500),
            'response_format' => ['type' => 'json_object'],
        ];

        $response = $this->postJson($this->baseUrl.'/chat/completions', $payload);

        return $this->parseClassificationResponse($response);
    }

    public function embed(string $text): ?array
    {
        $payload = [
            'input' => $text,
            'model' => $this->embedModel,
            'input_type' => 'query',
            'encoding_format' => 'float',
        ];

        $response = $this->postJson($this->baseUrl.'/embeddings', $payload);

        if ($response && isset($response['data'][0]['embedding'])) {
            return $response['data'][0]['embedding'];
        }

        return null;
    }

    private function parseClassificationResponse(?array $response): array
    {
        if (! $response || ! isset($response['choices'][0]['message']['content'])) {
            return $this->fallback();
        }

        $parsed = json_decode($response['choices'][0]['message']['content'], true);

        if (! $parsed) {
            return $this->fallback();
        }

        return [
            'type' => $parsed['type'] ?? 'link',
            'title' => $parsed['title'] ?? null,
            'summary' => $parsed['summary'] ?? null,
            'tags' => $parsed['tags'] ?? [],
            'title_confidence' => $parsed['title_confidence'] ?? null,
            'description_confidence' => $parsed['summary_confidence'] ?? null,
            'tag_confidence' => $parsed['tag_confidence'] ?? null,
        ];
    }

    private function fallback(): array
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

    private function postJson(string $url, array $data): ?array
    {
        $json = json_encode($data);

        $ctx = stream_context_create([
            'http' => [
                'method' => 'POST',
                'timeout' => $this->timeout,
                'header' => implode("\r\n", [
                    'Content-Type: application/json',
                    'Authorization: Bearer '.$this->apiKey,
                    'Content-Length: '.strlen($json),
                ]),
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
