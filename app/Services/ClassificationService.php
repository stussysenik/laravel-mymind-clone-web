<?php

namespace App\Services;

use App\Models\Card;

class ClassificationService
{
    public function classify(Card $card): ?array
    {
        $text = $this->buildClassificationText($card);

        $result = $this->callGLM($text);

        if (! $result) {
            return $this->fallback($card);
        }

        $tags = app(TagService::class)->merge($card->tags ?? [], $result['tags'] ?? []);

        return [
            'type' => $result['type'] ?? 'link',
            'title' => $result['title'] ?? $card->title,
            'tags' => $tags,
            'title_confidence' => $result['title_confidence'] ?? null,
            'description_confidence' => $result['summary_confidence'] ?? null,
            'tag_confidence' => $result['tag_confidence'] ?? null,
            'metadata' => array_merge($card->metadata ?? [], [
                'summary' => $result['summary'] ?? null,
            ]),
        ];
    }

    private function buildClassificationText(Card $card): string
    {
        $parts = array_filter([
            'Title: '.$card->title,
            $card->url ? 'URL: '.$card->url : null,
            $card->content ? 'Content: '.mb_substr($card->content, 0, 2000) : null,
        ]);

        return implode("\n", $parts);
    }

    private function callGLM(string $text): ?array
    {
        $apiKey = env('ZHIPU_API_KEY');
        $apiBase = env('ZHIPU_API_BASE', 'https://open.bigmodel.cn/api/paas/v4');

        if (! $apiKey) {
            return null;
        }

        $payload = [
            'model' => 'glm-4-0520',
            'messages' => [
                ['role' => 'system', 'content' => 'You classify content into types and generate relevant tags. Return JSON with: type, title, summary, tags (array of 3-5 strings), confidence scores (0-1).'],
                ['role' => 'user', 'content' => $text],
            ],
            'temperature' => 0.1,
            'max_tokens' => 500,
            'response_format' => ['type' => 'json_object'],
        ];

        $response = $this->postJson($apiBase.'/chat/completions', $payload, $apiKey);

        if (! $response || ! isset($response['choices'][0]['message']['content'])) {
            return null;
        }

        $parsed = json_decode($response['choices'][0]['message']['content'], true);

        return $parsed ?: null;
    }

    private function fallback(Card $card): array
    {
        return [
            'type' => $card->type ?? 'link',
            'title' => $card->title,
            'tags' => $this->extractFallbackTags($card),
            'title_confidence' => 0.1,
            'description_confidence' => null,
            'tag_confidence' => 0.2,
            'summary' => null,
        ];
    }

    private function extractFallbackTags(Card $card): array
    {
        $tags = [];

        $domain = $card->url ? parse_url($card->url, PHP_URL_HOST) : null;
        if ($domain) {
            $parts = explode('.', $domain);
            if (count($parts) >= 2) {
                $tags[] = $parts[count($parts) - 2];
            }
        }

        if ($card->title) {
            $words = array_slice(str_word_count($card->title, 1), 0, 3);
            $tags = array_merge($tags, $words);
        }

        return app(TagService::class)->normalizeList($tags);
    }

    private function postJson(string $url, array $data, string $apiKey): ?array
    {
        $json = json_encode($data);

        $ctx = stream_context_create([
            'http' => [
                'method' => 'POST',
                'timeout' => 30,
                'header' => implode("\r\n", [
                    'Content-Type: application/json',
                    'Authorization: Bearer '.$apiKey,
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
