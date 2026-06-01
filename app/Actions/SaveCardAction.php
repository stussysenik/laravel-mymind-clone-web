<?php

namespace App\Actions;

use App\Jobs\EnrichCardJob;
use App\Models\Card;

class SaveCardAction
{
    public function execute(string $userId, string $url, string $type = 'link', ?string $title = null, ?string $content = null, array $tags = [], ?string $imageUrl = null): Card
    {
        $hasPreview = $imageUrl !== null || $type === 'note';

        $metadata = [
            'embedding_stored' => false,
            'processing' => true,
            'enrichment_stage' => 'pending',
            'auto_archived' => $hasPreview ? false : true,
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
            'archived_at' => $hasPreview ? null : now(),
        ]);

        dispatch(new EnrichCardJob($card->id))->onQueue('enrichment');

        return $card;
    }
}
