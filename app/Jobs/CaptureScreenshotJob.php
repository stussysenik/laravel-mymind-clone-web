<?php

namespace App\Jobs;

use App\Models\Card;
use App\Services\ScreenshotService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class CaptureScreenshotJob implements ShouldQueue
{
    use Queueable;

    public string $cardId;
    public string $url;

    public function __construct(string $cardId, string $url)
    {
        $this->cardId = $cardId;
        $this->url = $url;
    }

    public function handle(ScreenshotService $screenshots): void
    {
        $card = Card::find($this->cardId);
        if (! $card) {
            return;
        }

        $screenshot = $screenshots->capture($this->url, $this->cardId);
        if ($screenshot) {
            $metadata = array_merge($card->metadata ?? [], ['screenshot' => $screenshot]);
            $card->update(['metadata' => $metadata]);
        }
    }

    public function tags(): array
    {
        return ['screenshot', 'card:'.$this->cardId];
    }
}
