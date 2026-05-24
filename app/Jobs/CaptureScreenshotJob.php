<?php

namespace App\Jobs;

use App\Models\Card;
use App\Services\ScraperService;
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

    public function handle(ScraperService $scraper): void
    {
        $card = Card::find($this->cardId);
        if (! $card) {
            return;
        }

        $screenshot = $scraper->captureScreenshot($this->url);
        if ($screenshot) {
            $card->update(['metadata->screenshot' => $screenshot]);
        }
    }

    public function tags(): array
    {
        return ['screenshot', 'card:'.$this->cardId];
    }
}
