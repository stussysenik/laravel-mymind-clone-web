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
            // The screenshot is the card's image now. Recompute completeness from
            // the single source of truth: a card that was only 'incomplete' because
            // it lacked an image graduates to 'complete' here. Without this, the
            // image lands but status never advances, so the card is stuck out of
            // the feed forever (enrichment computed status before this async job ran).
            $status = Card::determineStatus([
                'type' => $card->type,
                'title' => $card->title,
                'content' => $card->content,
                'image_url' => $screenshot,
            ]);

            $metadata = array_merge($card->metadata ?? [], [
                'screenshot' => $screenshot,
                'auto_archived' => false,
                'processing' => false,
            ]);

            $update = ['metadata' => $metadata, 'image_url' => $screenshot, 'status' => $status];

            if ($card->archived_at && ($card->metadata['auto_archived'] ?? false)) {
                $update['archived_at'] = null;
            }

            $card->update($update);
        }
    }

    public function tags(): array
    {
        return ['screenshot', 'card:'.$this->cardId];
    }
}
