<?php

namespace App\Actions;

use App\Models\Card;

class ArchiveCardAction
{
    public function archive(string $id): ?Card
    {
        $card = Card::find($id);
        if (! $card) {
            return null;
        }

        $card->update(['archived_at' => now()]);

        return $card;
    }

    public function unarchive(string $id): ?Card
    {
        $card = Card::find($id);
        if (! $card) {
            return null;
        }

        $card->update(['archived_at' => null]);

        return $card;
    }
}
