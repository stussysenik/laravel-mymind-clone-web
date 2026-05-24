<?php

namespace App\Actions;

use App\Jobs\EnrichCardJob;
use App\Models\Card;

class SaveCardAction
{
    public function execute(array $data): Card
    {
        $metadata = array_merge($data['metadata'] ?? [], [
            'embedding_stored' => false,
            'processing' => true,
            'enrichment_stage' => 'pending',
        ]);

        $card = Card::create([
            'user_id' => auth()->id() ?? 'demo-user',
            'type' => $data['type'] ?? 'link',
            'title' => $data['title'] ?? '',
            'content' => $data['content'] ?? '',
            'url' => $data['url'] ?? null,
            'image_url' => $data['image_url'] ?? null,
            'metadata' => $metadata,
            'tags' => $data['tags'] ?? [],
        ]);

        dispatch(new EnrichCardJob($card->id))->onQueue('enrichment');

        return $card;
    }
}
