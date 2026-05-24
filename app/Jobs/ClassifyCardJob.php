<?php

namespace App\Jobs;

use App\Models\Card;
use App\Services\ClassificationService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class ClassifyCardJob implements ShouldQueue
{
    use Queueable;

    public string $cardId;

    public function __construct(string $cardId)
    {
        $this->cardId = $cardId;
    }

    public function handle(ClassificationService $classifier): void
    {
        $card = Card::find($this->cardId);
        if (! $card) {
            return;
        }

        $result = $classifier->classify($card);
        if ($result) {
            $card->update($result);
        }
    }

    public function tags(): array
    {
        return ['classification', 'card:'.$this->cardId];
    }
}
