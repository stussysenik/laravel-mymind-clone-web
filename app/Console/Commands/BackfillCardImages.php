<?php

namespace App\Console\Commands;

use App\Jobs\CaptureScreenshotJob;
use App\Models\Card;
use Illuminate\Console\Command;

class BackfillCardImages extends Command
{
    protected $signature = 'byoa:backfill-images {--batch=10 : Cards per batch} {--max=0 : Max cards to process (0 = all)}';
    protected $description = 'Dispatch screenshot capture for every card missing an image';

    public function handle(): int
    {
        $query = Card::query()
            ->whereNull('deleted_at')
            ->where(function ($q) {
                $q->whereNull('image_url')->orWhere('image_url', '');
            })
            ->whereNotNull('url');

        $total = $query->count();
        $this->info("Found {$total} cards without images.");

        $max = (int) $this->option('max');
        if ($max > 0) {
            $query->limit($max);
        }

        $batch = (int) $this->option('batch');
        $dispatched = 0;

        $query->chunkById($batch, function ($cards) use (&$dispatched) {
            foreach ($cards as $card) {
                dispatch(new CaptureScreenshotJob($card->id, $card->url))
                    ->onQueue('screenshots');
                $dispatched++;
            }

            $this->info("Dispatched {$dispatched} screenshot jobs so far...");
        });

        $this->info("Done. {$dispatched} screenshot jobs queued. Run `php artisan queue:work --queue=screenshots` to process.");
        return 0;
    }
}
