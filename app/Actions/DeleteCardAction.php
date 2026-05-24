<?php

namespace App\Actions;

use App\Models\Card;

class DeleteCardAction
{
    public function softDelete(string $id): ?Card
    {
        $card = Card::find($id);
        if (! $card) {
            return null;
        }

        $card->delete();

        return $card;
    }

    public function forceDelete(string $id): bool
    {
        $card = Card::withTrashed()->find($id);
        if (! $card) {
            return false;
        }

        return (bool) $card->forceDelete();
    }
}
