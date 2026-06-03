<?php

namespace App\Services;

use App\Models\Card;
use App\Services\AI\ProviderRouter;

class ClassificationService
{
    public function classify(Card $card): ?array
    {
        $result = app(ProviderRouter::class)->classify([
            'title' => $card->title,
            'url' => $card->url,
            'content' => $card->content,
        ]);

        $tags = app(TagService::class)->merge($card->tags ?? [], $result['tags'] ?? []);

        return [
            'type' => $result['type'] ?? 'link',
            'title' => $result['title'] ?? $card->title,
            'tags' => $tags,
            'title_confidence' => $result['title_confidence'] ?? null,
            'description_confidence' => $result['description_confidence'] ?? null,
            'tag_confidence' => $result['tag_confidence'] ?? null,
            'metadata' => array_merge($card->metadata ?? [], [
                'summary' => $result['summary'] ?? null,
            ]),
        ];
    }
}
