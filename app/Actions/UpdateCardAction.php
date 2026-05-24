<?php

namespace App\Actions;

use App\Models\Card;

class UpdateCardAction
{
    public function execute(string $id, array $data): ?Card
    {
        $card = Card::find($id);
        if (! $card) {
            return null;
        }

        $allowed = ['title', 'content', 'type', 'tags', 'image_url', 'metadata'];
        $updates = array_intersect_key($data, array_flip($allowed));

        $card->update($updates);

        return $card;
    }
}
