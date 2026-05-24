<?php

namespace App\Actions;

use App\Models\Card;

class RestoreCardAction
{
    public function execute(string $id): ?Card
    {
        $card = Card::withTrashed()->find($id);
        if (! $card) {
            return null;
        }

        $card->restore();

        return $card;
    }
}
