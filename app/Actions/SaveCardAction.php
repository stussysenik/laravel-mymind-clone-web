<?php

namespace App\Actions;

use App\Jobs\EnrichCardJob;
use App\Models\Card;

class SaveCardAction
{
    public function execute(string $userId, string $url, string $type = 'link', ?string $title = null, ?string $content = null, array $tags = [], ?string $imageUrl = null): Card
    {
        $metadata = [
            'embedding_stored' => false,
            'processing' => true,
            'enrichment_stage' => 'pending',
        ];

        $card = Card::create([
            'user_id' => $userId,
            'type' => $type,
            'title' => $title ?? '',
            'content' => $content ?? '',
            'url' => $url,
            'image_url' => $imageUrl,
            'metadata' => $metadata,
            'tags' => $tags,
        ]);

        dispatch(new EnrichCardJob($card->id))->onQueue('enrichment');

        return $card;
    }
}
